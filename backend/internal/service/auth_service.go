package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"strings"
	"time"

	"takarmargin/internal/dto"
	"takarmargin/internal/model"
	"takarmargin/internal/repository"
)

const (
	DefaultSessionCookie = "takarmargin_sid"
	SessionAbsoluteTTL   = 8 * time.Hour
	SessionIdleTTL       = 30 * time.Minute
)

// ErrInvalidCredentials is returned identically for unknown emails, wrong passwords,
// and inactive accounts to prevent user enumeration.
var ErrInvalidCredentials = errors.New("email atau password salah")

// AuthService coordinates password verification, 256-bit CSPRNG session lifecycle,
// and workspace settings management.
type AuthService struct {
	repo       *repository.AuthRepository
	hasher     *PasswordHasher
	cookieName string
	isProd     bool
}

// NewAuthService creates an AuthService configured for development or HTTPS production.
func NewAuthService(repo *repository.AuthRepository, hasher *PasswordHasher, isProd, useHostPrefix bool) *AuthService {
	name := DefaultSessionCookie
	if isProd && useHostPrefix {
		// __Host- prefix enforces Secure=true, Path=/, and host-only scope in browsers.
		name = "__Host-" + DefaultSessionCookie
	}
	return &AuthService{
		repo:       repo,
		hasher:     hasher,
		cookieName: name,
		isProd:     isProd,
	}
}

// CookieName returns the configured HttpOnly session cookie name.
func (s *AuthService) CookieName() string { return s.cookieName }

// IsProduction reports whether Secure cookie flags should be enabled.
func (s *AuthService) IsProduction() bool { return s.isProd }

// HashToken hashes a high-entropy CSPRNG session token with SHA-256 (64 hex chars).
func HashToken(rawToken string) string {
	sum := sha256.Sum256([]byte(rawToken))
	return hex.EncodeToString(sum[:])
}

func generateSessionToken() (rawToken, tokenHash string, err error) {
	buf := make([]byte, 32) // 256-bit CSPRNG entropy (4x OWASP 64-bit floor)
	if _, err := rand.Read(buf); err != nil {
		return "", "", err
	}
	rawToken = base64.RawURLEncoding.EncodeToString(buf)
	return rawToken, HashToken(rawToken), nil
}

// Login authenticates credentials with dummy-hash timing protection, invalidates
// any pre-existing session cookie (anti-session-fixation), and issues a new session.
func (s *AuthService) Login(
	ctx context.Context,
	email string,
	password string,
	oldCookieToken string,
) (*dto.AuthMeResponse, string, time.Time, error) {
	normEmail := NormalizeEmail(email)
	if normEmail == "" || password == "" {
		s.hasher.VerifyAndDummy("", "dummy")
		return nil, "", time.Time{}, ErrInvalidCredentials
	}

	user, ws, err := s.repo.FindUserByEmail(ctx, normEmail)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			// Run dummy bcrypt check so unknown email timing matches wrong-password timing.
			s.hasher.VerifyAndDummy("", password)
			return nil, "", time.Time{}, ErrInvalidCredentials
		}
		return nil, "", time.Time{}, err
	}

	// Verify password BEFORE evaluating is_active to prevent inactive-account timing leaks.
	if !s.hasher.VerifyAndDummy(user.PasswordHash, password) || !user.IsActive {
		return nil, "", time.Time{}, ErrInvalidCredentials
	}

	if oldCookieToken != "" {
		_ = s.repo.DeleteSessionByHash(ctx, HashToken(oldCookieToken))
	}

	rawToken, tokenHash, err := generateSessionToken()
	if err != nil {
		return nil, "", time.Time{}, err
	}

	expiresAt := time.Now().UTC().Add(SessionAbsoluteTTL)
	if err := s.repo.CreateSession(ctx, user.ID, user.WorkspaceID, tokenHash, expiresAt); err != nil {
		return nil, "", time.Time{}, err
	}

	resp := buildAuthMeResponse(user.ID, user.Name, user.Email, user.Role, ws.ID, ws.Name, ws.MonthlyFixedCostIDR)
	return resp, rawToken, expiresAt, nil
}

// LookupSession validates the session token against DB absolute and idle deadlines.
func (s *AuthService) LookupSession(ctx context.Context, rawToken string) (*model.SessionUser, error) {
	if rawToken == "" || len(rawToken) > 128 {
		return nil, repository.ErrNotFound
	}
	idleCutoff := time.Now().UTC().Add(-SessionIdleTTL)
	return s.repo.LookupSession(ctx, HashToken(rawToken), idleCutoff)
}

// Logout revokes the server-side session row from PostgreSQL.
func (s *AuthService) Logout(ctx context.Context, rawToken string) error {
	if rawToken == "" {
		return nil
	}
	return s.repo.DeleteSessionByHash(ctx, HashToken(rawToken))
}

// BuildMeResponse projects the active session identity, omitting fixed costs for STAFF.
func (s *AuthService) BuildMeResponse(u *model.SessionUser) *dto.AuthMeResponse {
	return buildAuthMeResponse(u.UserID, u.Name, u.Email, u.Role, u.WorkspaceID, u.WorkspaceName, u.MonthlyFixedCostIDR)
}

func buildAuthMeResponse(userID int64, name, email, role string, wsID int64, wsName string, fixedCost int64) *dto.AuthMeResponse {
	wsDTO := dto.WorkspaceDTO{
		ID:   wsID,
		Name: wsName,
	}
	if role == model.RoleOwner {
		fc := fixedCost
		wsDTO.MonthlyFixedCostIDR = &fc
	}
	return &dto.AuthMeResponse{
		User: dto.AuthUserDTO{
			ID:    userID,
			Name:  name,
			Email: email,
			Role:  role,
		},
		Workspace: wsDTO,
	}
}

// UpdateWorkspaceSettings validates and updates workspace name and monthly fixed cost.
func (s *AuthService) UpdateWorkspaceSettings(ctx context.Context, workspaceID int64, req dto.UpdateWorkspaceSettingsRequest) (*dto.WorkspaceDTO, error) {
	var cleanName *string
	if req.Name != nil {
		trimmed := strings.TrimSpace(*req.Name)
		if trimmed == "" || len(trimmed) > 120 {
			return nil, errors.New("nama usaha harus 1 hingga 120 karakter")
		}
		cleanName = &trimmed
	}
	if req.MonthlyFixedCostIDR != nil {
		if *req.MonthlyFixedCostIDR < 0 || *req.MonthlyFixedCostIDR > 1_000_000_000_000 {
			return nil, errors.New("biaya tetap bulanan harus di antara Rp0 hingga Rp1 triliun")
		}
	}
	if cleanName == nil && req.MonthlyFixedCostIDR == nil {
		return nil, errors.New("minimal satu field pengaturan harus dikirim")
	}

	ws, err := s.repo.UpdateWorkspaceSettings(ctx, workspaceID, cleanName, req.MonthlyFixedCostIDR)
	if err != nil {
		return nil, err
	}
	fc := ws.MonthlyFixedCostIDR
	return &dto.WorkspaceDTO{
		ID:                  ws.ID,
		Name:                ws.Name,
		MonthlyFixedCostIDR: &fc,
	}, nil
}

// StartSessionCleanup periodically deletes expired and idle-timed-out sessions.
func (s *AuthService) StartSessionCleanup(ctx context.Context, interval time.Duration) {
	if interval <= 0 {
		interval = 15 * time.Minute
	}
	ticker := time.NewTicker(interval)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				cleanCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
				_ = s.repo.PurgeExpiredSessions(cleanCtx, time.Now().UTC().Add(-SessionIdleTTL))
				cancel()
			}
		}
	}()
}
