package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// RequireRole enforces server-side RBAC deny-by-default after RequireAuth.
// Hiding navigation links in React is purely UX; this middleware prevents
// STAFF accounts from calling OWNER financial endpoints directly via curl/Postman.
func RequireRole(allowed ...string) gin.HandlerFunc {
	roleSet := make(map[string]struct{}, len(allowed))
	for _, r := range allowed {
		roleSet[r] = struct{}{}
	}
	return func(c *gin.Context) {
		u := MustUser(c)
		if _, ok := roleSet[u.Role]; !ok {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "FORBIDDEN",
					"message": "Akses ditolak untuk peran akun ini.",
				},
			})
			return
		}
		c.Next()
	}
}
