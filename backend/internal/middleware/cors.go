package middleware

import (
	"fmt"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// StrictCORS configures exact-match origin allowlisting required whenever
// AllowCredentials is enabled (wildcard "*" and "null" are explicitly rejected).
func StrictCORS(allowedOrigins []string) (gin.HandlerFunc, error) {
	clean := make([]string, 0, len(allowedOrigins))
	for _, raw := range allowedOrigins {
		o := strings.TrimRight(strings.TrimSpace(raw), "/")
		if o == "" || o == "*" || strings.EqualFold(o, "null") {
			continue
		}
		if strings.HasPrefix(o, "http://") || strings.HasPrefix(o, "https://") {
			clean = append(clean, o)
		}
	}
	if len(clean) == 0 {
		return nil, fmt.Errorf("ALLOWED_ORIGINS must include at least one explicit http/https origin")
	}

	return cors.New(cors.Config{
		AllowOrigins:     clean,
		AllowAllOrigins:  false,
		AllowWildcard:    false,
		AllowCredentials: true,
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Content-Type", "Accept", "X-Requested-With"},
		ExposeHeaders:    []string{"Retry-After"},
		MaxAge:           12 * time.Hour,
	}), nil
}
