// Package middleware implements HTTP security, authentication, RBAC, CORS,
// CSRF protection, rate limiting, and compression middleware for Gin.
package middleware

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/model"
)

// CtxUserKey stores the authenticated *model.SessionUser in gin.Context.
const CtxUserKey = "auth_user"

// SessionAuthenticator decouples RequireAuth from concrete auth service implementations.
type SessionAuthenticator interface {
	CookieName() string
	LookupSession(ctx context.Context, rawToken string) (*model.SessionUser, error)
}

// RequireAuth verifies the HttpOnly session cookie against PostgreSQL via SHA-256
// lookup and injects the verified user + workspace identity into gin.Context.
//
// HttpOnly hides the session token from document.cookie during XSS, while CSRF
// protection is enforced independently by CSRFProtection for all mutating methods.
func RequireAuth(authSvc SessionAuthenticator) gin.HandlerFunc {
	return func(c *gin.Context) {
		rawToken, err := c.Cookie(authSvc.CookieName())
		if err != nil || rawToken == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Autentikasi diperlukan. Silakan masuk terlebih dahulu.",
				},
			})
			return
		}

		user, err := authSvc.LookupSession(c.Request.Context(), rawToken)
		if err != nil || user == nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "SESSION_EXPIRED",
					"message": "Sesi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.",
				},
			})
			return
		}

		c.Set(CtxUserKey, user)
		c.Next()
	}
}

// MustUser extracts the verified *model.SessionUser injected by RequireAuth.
func MustUser(c *gin.Context) *model.SessionUser {
	val, ok := c.Get(CtxUserKey)
	if !ok {
		panic("middleware.RequireAuth must run before handler")
	}
	u, ok := val.(*model.SessionUser)
	if !ok || u == nil {
		panic("invalid session user type in gin.Context")
	}
	return u
}
