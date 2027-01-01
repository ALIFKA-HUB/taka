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
	ErrNotFound   = errors.New("resource not found")
	ErrEmailTaken = errors.New("email sudah terdaftar")
)

// IngredientInUseError carries the list of recipe names blocking deletion (409 Conflict).
type IngredientInUseError struct {
	RecipeNames []string
}

func (e *IngredientInUseError) Error() string {
	return "bahan baku masih digunakan oleh resep aktif"
}

// IngredientUnitInUseError blocks purchase_unit changes when recipes already reference the ingredient.
type IngredientUnitInUseError struct {
	RecipeNames []string
}

func (e *IngredientUnitInUseError) Error() string {
	return "satuan beli bahan tidak dapat diubah karena masih digunakan oleh resep aktif"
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

// CreateWorkspaceAccountParams holds pre-validated inputs for atomic workspace onboarding.
type CreateWorkspaceAccountParams struct {
	WorkspaceName       string
	MonthlyFixedCostIDR int64
	OwnerName           string
	OwnerEmail          string
	OwnerPasswordHash   string
	StaffName           string
	StaffEmail          string
	StaffPasswordHash   string
	SessionTokenHash    string
	SessionExpiresAt    time.Time
}

// CreateWorkspaceWithOwner atomically inserts a new empty workspace, its OWNER user,
// an optional STAFF user, and the initial OWNER session inside one ACID transaction.
func (r *AuthRepository) CreateWorkspaceWithOwner(ctx context.Context, p CreateWorkspaceAccountParams) (*model.User, *model.Workspace, bool, error) {
	tx, err := r.sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return nil, nil, false, err
	}
	defer func() { _ = tx.Rollback() }()

	var ws model.Workspace
	if err := tx.QueryRowContext(ctx, `
		INSERT INTO workspaces (name, monthly_fixed_cost_idr, created_at, updated_at)
		VALUES ($1, $2, NOW(), NOW())
		RETURNING id, name, monthly_fixed_cost_idr, created_at, updated_at
	`, p.WorkspaceName, p.MonthlyFixedCostIDR).Scan(
		&ws.ID, &ws.Name, &ws.MonthlyFixedCostIDR, &ws.CreatedAt, &ws.UpdatedAt,
	); err != nil {
		return nil, nil, false, err
	}

	var owner model.User
	if err := tx.QueryRowContext(ctx, `
		INSERT INTO users (workspace_id, name, email, password_hash, role, is_active, created_at)
		VALUES ($1, $2, $3, $4, 'OWNER', TRUE, NOW())
		RETURNING id, workspace_id, name, email, password_hash, role, is_active, created_at
	`, ws.ID, p.OwnerName, p.OwnerEmail, p.OwnerPasswordHash).Scan(
		&owner.ID, &owner.WorkspaceID, &owner.Name, &owner.Email,
		&owner.PasswordHash, &owner.Role, &owner.IsActive, &owner.CreatedAt,
	); err != nil {
		if isUniqueViolation(err) {
			return nil, nil, false, ErrEmailTaken
		}
		return nil, nil, false, err
	}

	staffCreated := false
	if p.StaffEmail != "" {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO users (workspace_id, name, email, password_hash, role, is_active, created_at)
			VALUES ($1, $2, $3, $4, 'STAFF', TRUE, NOW())
		`, ws.ID, p.StaffName, p.StaffEmail, p.StaffPasswordHash); err != nil {
			if isUniqueViolation(err) {
				return nil, nil, false, ErrEmailTaken
			}
			return nil, nil, false, err
		}
		staffCreated = true
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO sessions (user_id, workspace_id, token_hash, expires_at, last_seen_at, created_at)
		VALUES ($1, $2, $3, $4, NOW(), NOW())
	`, owner.ID, ws.ID, p.SessionTokenHash, p.SessionExpiresAt); err != nil {
		return nil, nil, false, err
	}

	if err := tx.Commit(); err != nil {
		return nil, nil, false, err
	}
	return &owner, &ws, staffCreated, nil
}

// ListStaffByWorkspace returns all STAFF accounts strictly scoped to workspaceID.
func (r *AuthRepository) ListStaffByWorkspace(ctx context.Context, workspaceID int64) ([]model.User, error) {
	var out []model.User
	err := withReadRetry(ctx, func() error {
		rows, err := r.sqlDB.QueryContext(ctx, `
			SELECT id, workspace_id, name, email, role, is_active, created_at
			FROM users
			WHERE workspace_id = $1 AND role = 'STAFF'
			ORDER BY created_at DESC, id DESC
		`, workspaceID)
		if err != nil {
			return err
		}
		defer func() { _ = rows.Close() }()

		items := make([]model.User, 0)
		for rows.Next() {
			var u model.User
			if err := rows.Scan(&u.ID, &u.WorkspaceID, &u.Name, &u.Email, &u.Role, &u.IsActive, &u.CreatedAt); err != nil {
				return err
			}
			items = append(items, u)
		}
		if err := rows.Err(); err != nil {
			return err
		}
		out = items
		return nil
	})
	return out, err
}

// CreateStaffUser provisions a read-only kitchen STAFF account inside workspaceID.
func (r *AuthRepository) CreateStaffUser(ctx context.Context, workspaceID int64, name, email, passwordHash string) (*model.User, error) {
	var u model.User
	err := r.sqlDB.QueryRowContext(ctx, `
		INSERT INTO users (workspace_id, name, email, password_hash, role, is_active, created_at)
		VALUES ($1, $2, $3, $4, 'STAFF', TRUE, NOW())
		RETURNING id, workspace_id, name, email, role, is_active, created_at
	`, workspaceID, name, email, passwordHash).Scan(
		&u.ID, &u.WorkspaceID, &u.Name, &u.Email, &u.Role, &u.IsActive, &u.CreatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return nil, ErrEmailTaken
		}
		return nil, err
	}
	return &u, nil
}

// DeleteStaffUser removes a STAFF account strictly scoped to workspaceID (never deletes OWNER).
// Foreign key ON DELETE CASCADE on sessions automatically revokes any active staff sessions.
func (r *AuthRepository) DeleteStaffUser(ctx context.Context, workspaceID, staffID int64) error {
	res, err := r.sqlDB.ExecContext(ctx, `
		DELETE FROM users
		WHERE id = $1 AND workspace_id = $2 AND role = 'STAFF'
	`, staffID, workspaceID)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func isUniqueViolation(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "23505") || strings.Contains(msg, "duplicate key") || strings.Contains(msg, "uq_users_email")
}
