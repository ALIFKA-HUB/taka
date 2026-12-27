package handler

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/dto"
	"takarmargin/internal/middleware"
	"takarmargin/internal/service"
)

// AuthHandler serves authentication, session lifecycle, workspace settings, and health checks.
type AuthHandler struct {
	authSvc *service.AuthService
	sqlDB   *sql.DB
}

// NewAuthHandler creates an AuthHandler.
func NewAuthHandler(authSvc *service.AuthService, sqlDB *sql.DB) *AuthHandler {
	return &AuthHandler{authSvc: authSvc, sqlDB: sqlDB}
}

// Health pings PostgreSQL (useful for monitoring and live-demo Neon keep-warm).
func (h *AuthHandler) Health(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()
	if err := h.sqlDB.PingContext(ctx); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"data": gin.H{"status": "degraded", "db": "down"},
		})
		return
	}
	writeData(c, http.StatusOK, gin.H{"status": "ok", "db": "up"})
}

// Login verifies email/password and emits the HttpOnly SameSite=Lax session cookie.
func (h *AuthHandler) Login(c *gin.Context) {
	var req dto.LoginRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}

	oldToken, _ := c.Cookie(h.authSvc.CookieName())
	resp, rawToken, expiresAt, err := h.authSvc.Login(c.Request.Context(), req.Email, req.Password, oldToken)
	if err != nil {
		if errors.Is(err, service.ErrInvalidCredentials) {
			writeError(c, http.StatusUnauthorized, "INVALID_CREDENTIALS", err.Error())
			return
		}
		writeError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memproses autentikasi.")
		return
	}

	http.SetCookie(c.Writer, &http.Cookie{
		Name:     h.authSvc.CookieName(),
		Value:    rawToken,
		Path:     "/",
		MaxAge:   int(service.SessionAbsoluteTTL.Seconds()),
		Expires:  expiresAt,
		HttpOnly: true,
		Secure:   h.authSvc.IsProduction(),
		SameSite: http.SameSiteLaxMode,
	})
	writeData(c, http.StatusOK, resp)
}

// Logout revokes the PostgreSQL session row and expires the browser cookie cleanly.
func (h *AuthHandler) Logout(c *gin.Context) {
	if rawToken, err := c.Cookie(h.authSvc.CookieName()); err == nil && rawToken != "" {
		_ = h.authSvc.Logout(c.Request.Context(), rawToken)
	}
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     h.authSvc.CookieName(),
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		Expires:  time.Unix(0, 0).UTC(),
		HttpOnly: true,
		Secure:   h.authSvc.IsProduction(),
		SameSite: http.SameSiteLaxMode,
	})
	writeData(c, http.StatusOK, gin.H{"logged_out": true})
}

// Me returns the active user identity and workspace profile (fixed cost hidden for STAFF).
func (h *AuthHandler) Me(c *gin.Context) {
	u := middleware.MustUser(c)
	writeData(c, http.StatusOK, h.authSvc.BuildMeResponse(u))
}

// UpdateWorkspaceSettings updates workspace name and monthly fixed cost (OWNER only).
func (h *AuthHandler) UpdateWorkspaceSettings(c *gin.Context) {
	u := middleware.MustUser(c)
	var req dto.UpdateWorkspaceSettingsRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	ws, err := h.authSvc.UpdateWorkspaceSettings(c.Request.Context(), u.WorkspaceID, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, ws)
}
