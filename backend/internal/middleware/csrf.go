package middleware

import (
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
)

func extractOrigin(raw string, allowPath bool) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || strings.EqualFold(trimmed, "null") {
		return "", false
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return "", false
	}
	scheme := strings.ToLower(u.Scheme)
	if (scheme != "http" && scheme != "https") || u.Host == "" {
		return "", false
	}
	if !allowPath && (u.Path != "" || u.RawQuery != "" || u.Fragment != "") {
		return "", false
	}
	return scheme + "://" + strings.ToLower(u.Host), true
}

// CSRFProtection guards mutating HTTP methods using browser Fetch Metadata
// (Sec-Fetch-Site) combined with an exact Origin/Referer allowlist.
//
// SameSite=Lax cookies alone are defense-in-depth (still sent across sibling
// subdomains on the same registrable domain). Because local dev runs React on
// localhost:5173 and Go on localhost:8080 (same-site, cross-origin), registering
// the frontend origin explicitly avoids false blocks while rejecting cross-site
// and sandboxed "Origin: null" attacks. Non-browser clients (curl, go test) that
// omit all three browser headers are permitted, matching Go 1.25 CrossOriginProtection.
func CSRFProtection(allowedOrigins []string) gin.HandlerFunc {
	allowSet := make(map[string]struct{}, len(allowedOrigins))
	for _, o := range allowedOrigins {
		if norm, ok := extractOrigin(o, false); ok {
			allowSet[norm] = struct{}{}
		}
	}

	return func(c *gin.Context) {
		c.Writer.Header().Add("Vary", "Sec-Fetch-Site")
		c.Writer.Header().Add("Vary", "Origin")

		switch c.Request.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions, http.MethodTrace:
			c.Next()
			return
		}

		site := strings.ToLower(strings.TrimSpace(c.GetHeader("Sec-Fetch-Site")))
		originRaw := strings.TrimSpace(c.GetHeader("Origin"))
		refererRaw := strings.TrimSpace(c.GetHeader("Referer"))

		if site == "cross-site" {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "CSRF_REJECTED",
					"message": "Permintaan lintas-situs ditolak (Sec-Fetch-Site).",
				},
			})
			return
		}

		sameHostScheme := "http"
		if c.Request.TLS != nil || strings.EqualFold(strings.TrimSpace(c.GetHeader("X-Forwarded-Proto")), "https") {
			sameHostScheme = "https"
		}
		sameHostOrigin := sameHostScheme + "://" + strings.ToLower(c.Request.Host)

		if originRaw != "" {
			originNorm, ok := extractOrigin(originRaw, false)
			if !ok {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": gin.H{
						"code":    "CSRF_INVALID_ORIGIN",
						"message": "Origin tidak valid atau bernilai null.",
					},
				})
				return
			}
			if _, trusted := allowSet[originNorm]; !trusted && originNorm != sameHostOrigin {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": gin.H{
						"code":    "CSRF_UNTRUSTED_ORIGIN",
						"message": "Origin tidak diizinkan untuk aksi perubahan data.",
					},
				})
				return
			}
			c.Next()
			return
		}

		if refererRaw != "" {
			refOrigin, ok := extractOrigin(refererRaw, true)
			if !ok {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": gin.H{
						"code":    "CSRF_INVALID_REFERER",
						"message": "Referer tidak valid.",
					},
				})
				return
			}
			if _, trusted := allowSet[refOrigin]; !trusted && refOrigin != sameHostOrigin {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": gin.H{
						"code":    "CSRF_UNTRUSTED_REFERER",
						"message": "Referer tidak diizinkan.",
					},
				})
				return
			}
			c.Next()
			return
		}

		if site != "" && site != "same-origin" && site != "none" {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "CSRF_UNVERIFIABLE",
					"message": "Sumber permintaan tidak dapat diverifikasi.",
				},
			})
			return
		}

		c.Next()
	}
}
