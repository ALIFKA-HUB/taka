package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"net/mail"
	"strings"
	"time"
	"unicode"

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

// ErrEmailAlreadyRegistered is returned on 409 Conflict when registering an existing email.
var ErrEmailAlreadyRegistered = errors.New("email sudah terdaftar, gunakan email lain atau masuk ke akun Anda")

// ErrValidation signals user-correctable input errors translated to HTTP 400.
var ErrValidation = errors.New("input tidak valid")

// ValidationError carries a safe user-facing Indonesian validation message while
// matching errors.Is(err, ErrValidation) so handlers never leak raw database errors.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string { return e.Message }
func (e *ValidationError) Unwrap() error { return ErrValidation }

func newValidationError(msg string) error {
	return &ValidationError{Message: msg}
}

func isValidEmailFormat(raw string) bool {
	if raw == "" || len(raw) > 160 || strings.Contains(raw, "..") || strings.ContainsAny(raw, " \t\r\n") {
		return false
	}
	addr, err := mail.ParseAddress(raw)
	if err != nil || addr.Address != raw {
		return false
	}
	parts := strings.Split(raw, "@")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return false
	}
	local, domain := parts[0], parts[1]
	if strings.HasPrefix(local, ".") || strings.HasSuffix(local, ".") {
		return false
	}
	lastDot := strings.LastIndex(domain, ".")
	if lastDot <= 0 || len(domain)-lastDot-1 < 2 {
		return false
	}
	return !strings.HasPrefix(domain, ".") && !strings.HasSuffix(domain, ".")
}

func validatePasswordStrength(password string) error {
	if len([]rune(password)) < 8 {
		return newValidationError("kata sandi minimal 8 karakter")
	}
	if len([]byte(password)) > 72 {
		return newValidationError("kata sandi maksimal 72 karakter")
	}
	if strings.ContainsAny(password, " \t\r\n") {
		return newValidationError("kata sandi tidak boleh mengandung spasi")
	}
	var hasLetter, hasDigit bool
	for _, r := range password {
		if unicode.IsLetter(r) {
			hasLetter = true
		} else if unicode.IsDigit(r) {
			hasDigit = true
		}
	}
	if !hasLetter || !hasDigit {
		return newValidationError("kata sandi wajib mengandung kombinasi huruf dan angka")
	}
	return nil
}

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

// Register creates a brand-new isolated empty workspace with an OWNER account
// (and optionally an initial kitchen STAFF account) and starts an authenticated session.
func (s *AuthService) Register(
	ctx context.Context,
	req dto.RegisterRequest,
	oldCookieToken string,
) (*dto.RegisterResponse, string, time.Time, error) {
	wsName := strings.TrimSpace(req.WorkspaceName)
	if len([]rune(wsName)) < 2 || len([]rune(wsName)) > 120 {
		return nil, "", time.Time{}, newValidationError("nama usaha wajib diisi (2 hingga 120 karakter)")
	}
	if req.MonthlyFixedCostIDR < 0 || req.MonthlyFixedCostIDR > 1_000_000_000_000 {
		return nil, "", time.Time{}, newValidationError("biaya tetap bulanan harus di antara Rp0 hingga Rp1 triliun")
	}

	ownerName := strings.TrimSpace(req.OwnerName)
	if len([]rune(ownerName)) < 2 || len([]rune(ownerName)) > 100 {
		return nil, "", time.Time{}, newValidationError("nama pemilik wajib diisi (2 hingga 100 karakter)")
	}
	ownerEmail := NormalizeEmail(req.Email)
	if !isValidEmailFormat(ownerEmail) {
		return nil, "", time.Time{}, newValidationError("format email pemilik tidak valid")
	}
	if err := validatePasswordStrength(req.Password); err != nil {
		return nil, "", time.Time{}, err
	}

	staffName := strings.TrimSpace(req.StaffName)
	staffEmail := NormalizeEmail(req.StaffEmail)
	staffPassword := req.StaffPassword
	hasAnyStaffInput := staffName != "" || staffEmail != "" || staffPassword != ""
	var staffHash string
	if hasAnyStaffInput {
		if len([]rune(staffName)) < 2 || len([]rune(staffName)) > 100 {
			return nil, "", time.Time{}, newValidationError("nama staf dapur wajib diisi (2 hingga 100 karakter)")
		}
		if !isValidEmailFormat(staffEmail) {
			return nil, "", time.Time{}, newValidationError("format email staf dapur tidak valid")
		}
		if staffEmail == ownerEmail {
			return nil, "", time.Time{}, newValidationError("email staf dapur harus berbeda dengan email pemilik")
		}
		if err := validatePasswordStrength(staffPassword); err != nil {
			return nil, "", time.Time{}, newValidationError("kata sandi staf dapur: " + err.Error())
		}
		var err error
		staffHash, err = s.hasher.Hash(staffPassword)
		if err != nil {
			return nil, "", time.Time{}, err
		}
	}

	ownerHash, err := s.hasher.Hash(req.Password)
	if err != nil {
		return nil, "", time.Time{}, err
	}

	rawToken, tokenHash, err := generateSessionToken()
	if err != nil {
		return nil, "", time.Time{}, err
	}
	expiresAt := time.Now().UTC().Add(SessionAbsoluteTTL)

	owner, ws, staffCreated, err := s.repo.CreateWorkspaceWithOwner(ctx, repository.CreateWorkspaceAccountParams{
		WorkspaceName:       wsName,
		MonthlyFixedCostIDR: req.MonthlyFixedCostIDR,
		OwnerName:           ownerName,
		OwnerEmail:          ownerEmail,
		OwnerPasswordHash:   ownerHash,
		StaffName:           staffName,
		StaffEmail:          staffEmail,
		StaffPasswordHash:   staffHash,
		SessionTokenHash:    tokenHash,
		SessionExpiresAt:    expiresAt,
	})
	if err != nil {
		if errors.Is(err, repository.ErrEmailTaken) {
			return nil, "", time.Time{}, ErrEmailAlreadyRegistered
		}
		return nil, "", time.Time{}, err
	}

	// Revoke any previous session only after the new workspace transaction commits.
	if oldCookieToken != "" {
		_ = s.repo.DeleteSessionByHash(ctx, HashToken(oldCookieToken))
	}

	me := buildAuthMeResponse(owner.ID, owner.Name, owner.Email, owner.Role, ws.ID, ws.Name, ws.MonthlyFixedCostIDR)
	return &dto.RegisterResponse{
		User:         me.User,
		Workspace:    me.Workspace,
		StaffCreated: staffCreated,
	}, rawToken, expiresAt, nil
}

// ListStaff returns all kitchen STAFF members in the owner's workspace.
func (s *AuthService) ListStaff(ctx context.Context, workspaceID int64) ([]dto.StaffMemberDTO, error) {
	users, err := s.repo.ListStaffByWorkspace(ctx, workspaceID)
	if err != nil {
		return nil, err
	}
	out := make([]dto.StaffMemberDTO, 0, len(users))
	for _, u := range users {
		out = append(out, dto.StaffMemberDTO{
			ID:        u.ID,
			Name:      u.Name,
			Email:     u.Email,
			Role:      u.Role,
			IsActive:  u.IsActive,
			CreatedAt: u.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	return out, nil
}

// CreateStaff validates and creates a new kitchen STAFF account inside workspaceID.
func (s *AuthService) CreateStaff(ctx context.Context, workspaceID int64, req dto.CreateStaffRequest) (*dto.StaffMemberDTO, error) {
	name := strings.TrimSpace(req.Name)
	if len([]rune(name)) < 2 || len([]rune(name)) > 100 {
		return nil, newValidationError("nama staf dapur wajib diisi (2 hingga 100 karakter)")
	}
	email := NormalizeEmail(req.Email)
	if !isValidEmailFormat(email) {
		return nil, newValidationError("format email staf dapur tidak valid")
	}
	if err := validatePasswordStrength(req.Password); err != nil {
		return nil, err
	}

	pwHash, err := s.hasher.Hash(req.Password)
	if err != nil {
		return nil, err
	}

	u, err := s.repo.CreateStaffUser(ctx, workspaceID, name, email, pwHash)
	if err != nil {
		if errors.Is(err, repository.ErrEmailTaken) {
			return nil, ErrEmailAlreadyRegistered
		}
		return nil, err
	}
	return &dto.StaffMemberDTO{
		ID:        u.ID,
		Name:      u.Name,
		Email:     u.Email,
		Role:      u.Role,
		IsActive:  u.IsActive,
		CreatedAt: u.CreatedAt.UTC().Format(time.RFC3339),
	}, nil
}

// DeleteStaff removes a kitchen STAFF account belonging to workspaceID.
func (s *AuthService) DeleteStaff(ctx context.Context, workspaceID, staffID int64) error {
	if staffID <= 0 {
		return newValidationError("ID staf tidak valid")
	}
	return s.repo.DeleteStaffUser(ctx, workspaceID, staffID)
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
		if trimmed == "" || len([]rune(trimmed)) > 120 {
			return nil, newValidationError("nama usaha harus 1 hingga 120 karakter")
		}
		cleanName = &trimmed
	}
	if req.MonthlyFixedCostIDR != nil {
		if *req.MonthlyFixedCostIDR < 0 || *req.MonthlyFixedCostIDR > 1_000_000_000_000 {
			return nil, newValidationError("biaya tetap bulanan harus di antara Rp0 hingga Rp1 triliun")
		}
	}
	if cleanName == nil && req.MonthlyFixedCostIDR == nil {
		return nil, newValidationError("minimal satu field pengaturan harus dikirim")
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
