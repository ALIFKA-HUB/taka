package middleware

import (
	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
)

// SecurityHeaders attaches hardened OWASP REST API headers to every response.
// X-XSS-Protection is explicitly set to 0 because legacy browser XSS auditors
// can introduce side-channel bugs; HSTS is enabled only in HTTPS production so
// local http://localhost development is never locked out.
func SecurityHeaders(isProd bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.Writer.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("X-XSS-Protection", "0")
		h.Set("Cache-Control", "no-store")
		if isProd {
			h.Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		c.Next()
	}
}

// Gzip returns fast response compression for JSON catalog and simulation payloads.
func Gzip() gin.HandlerFunc {
	return gzip.Gzip(gzip.BestSpeed)
}
