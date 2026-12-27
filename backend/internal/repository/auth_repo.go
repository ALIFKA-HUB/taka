// Package repository centralizes PostgreSQL data access using GORM for routine
// CRUD and parameterized Raw SQL for analytical CTEs, window functions, and locking.
package repository

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"io"
	"strings"
	"time"

	"gorm.io/gorm"

	"takarmargin/internal/model"
)

// Domain sentinel errors translated cleanly by HTTP handlers.
var (
	ErrNotFound = errors.New("resource not found")
	ErrInUse    = errors.New("resource is referenced by active records")
)

// IngredientInUseError carries the list of recipe names blocking deletion (409 Conflict).
type IngredientInUseError struct {
	RecipeNames []string
}

func (e *IngredientInUseError) Error() string {
	return "bahan baku masih digunakan oleh resep aktif"
}

// withReadRetry absorbs transient Neon Serverless cold-start connection drops on
// idempotent read operations without masking real SQL or validation errors.
func withReadRetry(ctx context.Context, fn func() error) error {
	backoffs := []time.Duration{250 * time.Millisecond, 600 * time.Millisecond}
	var err error
	for attempt := 0; attempt <= len(backoffs); attempt++ {
		err = fn()
		if err == nil || !isTransientConnErr(err) || attempt == len(backoffs) {
			return err
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(backoffs[attempt]):
		}
	}
	return err
}

func isTransientConnErr(err error) bool {
	if errors.Is(err, io.EOF) || errors.Is(err, driver.ErrBadConn) {
		return true
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "unexpected eof") ||
		strings.Contains(msg, "connection reset") ||
		strings.Contains(msg, "broken pipe") ||
		strings.Contains(msg, "closed network connection")
}

// AuthRepository manages users, sessions, and workspace settings.
type AuthRepository struct {
	sqlDB  *sql.DB
	gormDB *gorm.DB
}

// NewAuthRepository constructs an AuthRepository over the shared database pool.
func NewAuthRepository(sqlDB *sql.DB, gormDB *gorm.DB) *AuthRepository {
	return &AuthRepository{sqlDB: sqlDB, gormDB: gormDB}
}

// FindUserByEmail looks up a user and their workspace metadata by normalized email.
func (r *AuthRepository) FindUserByEmail(ctx context.Context, email string) (*model.User, *model.Workspace, error) {
	var u model.User
	var w model.Workspace
	err := withReadRetry(ctx, func() error {
		return r.sqlDB.QueryRowContext(ctx, `
			SELECT u.id, u.workspace_id, u.name, u.email, u.password_hash, u.role, u.is_active, u.created_at,
			       w.id, w.name, w.monthly_fixed_cost_idr
			FROM users u
			INNER JOIN workspaces w ON w.id = u.workspace_id
			WHERE u.email = $1
		`, email).Scan(
			&u.ID, &u.WorkspaceID, &u.Name, &u.Email, &u.PasswordHash, &u.Role, &u.IsActive, &u.CreatedAt,
			&w.ID, &w.Name, &w.MonthlyFixedCostIDR,
		)
	})
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil, ErrNotFound
	}
	if err != nil {
		return nil, nil, err
	}
	return &u, &w, nil
}

// CreateSession stores a SHA-256 hashed session token with absolute expiry.
func (r *AuthRepository) CreateSession(ctx context.Context, userID, workspaceID int64, tokenHash string, expiresAt time.Time) error {
	_, err := r.sqlDB.ExecContext(ctx, `
		INSERT INTO sessions (user_id, workspace_id, token_hash, expires_at, last_seen_at, created_at)
		VALUES ($1, $2, $3, $4, NOW(), NOW())
	`, userID, workspaceID, tokenHash, expiresAt)
	return err
}

// DeleteSessionByHash removes a session row by its SHA-256 hash.
func (r *AuthRepository) DeleteSessionByHash(ctx context.Context, tokenHash string) error {
	_, err := r.sqlDB.ExecContext(ctx, `DELETE FROM sessions WHERE token_hash = $1`, tokenHash)
	return err
}

// LookupSession verifies token hash, absolute TTL, idle TTL, and active user status,
// then refreshes last_seen_at at most once per minute to keep write load low.
func (r *AuthRepository) LookupSession(ctx context.Context, tokenHash string, idleCutoff time.Time) (*model.SessionUser, error) {
	var su model.SessionUser
	err := withReadRetry(ctx, func() error {
		return r.sqlDB.QueryRowContext(ctx, `
			SELECT u.id, u.workspace_id, w.name, w.monthly_fixed_cost_idr,
			       u.name, u.email, u.role, s.token_hash
			FROM sessions s
			INNER JOIN users u ON u.id = s.user_id
			INNER JOIN workspaces w ON w.id = u.workspace_id
			WHERE s.token_hash = $1
			  AND s.expires_at > NOW()
			  AND s.last_seen_at > $2
			  AND u.is_active = TRUE
		`, tokenHash, idleCutoff).Scan(
			&su.UserID, &su.WorkspaceID, &su.WorkspaceName, &su.MonthlyFixedCostIDR,
			&su.Name, &su.Email, &su.Role, &su.TokenHash,
		)
	})
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	_, _ = r.sqlDB.ExecContext(ctx, `
		UPDATE sessions
		SET last_seen_at = NOW()
		WHERE token_hash = $1 AND last_seen_at < NOW() - INTERVAL '1 minute'
	`, tokenHash)
	return &su, nil
}

// PurgeExpiredSessions cleans up absolute-expired or idle-expired session rows.
func (r *AuthRepository) PurgeExpiredSessions(ctx context.Context, idleCutoff time.Time) error {
	_, err := r.sqlDB.ExecContext(ctx, `
		DELETE FROM sessions
		WHERE expires_at <= NOW() OR last_seen_at <= $1
	`, idleCutoff)
	return err
}

// UpdateWorkspaceSettings updates workspace metadata scoped strictly to workspaceID.
func (r *AuthRepository) UpdateWorkspaceSettings(ctx context.Context, workspaceID int64, name *string, fixedCostIDR *int64) (*model.Workspace, error) {
	var w model.Workspace
	err := r.sqlDB.QueryRowContext(ctx, `
		UPDATE workspaces
		SET name = COALESCE($2, name),
		    monthly_fixed_cost_idr = COALESCE($3, monthly_fixed_cost_idr),
		    updated_at = NOW()
		WHERE id = $1
		RETURNING id, name, monthly_fixed_cost_idr, created_at, updated_at
	`, workspaceID, name, fixedCostIDR).Scan(
		&w.ID, &w.Name, &w.MonthlyFixedCostIDR, &w.CreatedAt, &w.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &w, nil
}
