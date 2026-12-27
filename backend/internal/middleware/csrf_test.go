package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestCSRFProtection(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(CSRFProtection([]string{"http://localhost:5173"}))
	r.POST("/mutate", func(c *gin.Context) { c.Status(http.StatusOK) })
	r.GET("/read", func(c *gin.Context) { c.Status(http.StatusOK) })

	tests := []struct {
		name     string
		method   string
		path     string
		headers  map[string]string
		wantCode int
	}{
		{
			name:     "GET is always safe",
			method:   http.MethodGet,
			path:     "/read",
			headers:  map[string]string{"Origin": "https://evil.example", "Sec-Fetch-Site": "cross-site"},
			wantCode: http.StatusOK,
		},
		{
			name:     "POST from trusted localhost:5173 allowed",
			method:   http.MethodPost,
			path:     "/mutate",
			headers:  map[string]string{"Origin": "http://localhost:5173", "Sec-Fetch-Site": "same-site"},
			wantCode: http.StatusOK,
		},
		{
			name:     "POST with Sec-Fetch-Site cross-site blocked",
			method:   http.MethodPost,
			path:     "/mutate",
			headers:  map[string]string{"Origin": "https://evil.example", "Sec-Fetch-Site": "cross-site"},
			wantCode: http.StatusForbidden,
		},
		{
			name:     "POST with Origin null blocked",
			method:   http.MethodPost,
			path:     "/mutate",
			headers:  map[string]string{"Origin": "null"},
			wantCode: http.StatusForbidden,
		},
		{
			name:     "POST from untrusted origin blocked",
			method:   http.MethodPost,
			path:     "/mutate",
			headers:  map[string]string{"Origin": "http://localhost:9999"},
			wantCode: http.StatusForbidden,
		},
		{
			name:     "CLI/curl without browser metadata headers allowed",
			method:   http.MethodPost,
			path:     "/mutate",
			headers:  map[string]string{},
			wantCode: http.StatusOK,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(tc.method, tc.path, nil)
			for k, v := range tc.headers {
				req.Header.Set(k, v)
			}
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			if w.Code != tc.wantCode {
				t.Errorf("got status %d, want %d (body: %s)", w.Code, tc.wantCode, w.Body.String())
			}
		})
	}
}
