package handler

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"golang.org/x/time/rate"

	"takarmargin/internal/middleware"
	"takarmargin/internal/model"
	"takarmargin/internal/repository"
)

type stubSessionAuth struct {
	users map[string]*model.SessionUser
}

func (s *stubSessionAuth) CookieName() string { return "takarmargin_sid" }

func (s *stubSessionAuth) LookupSession(_ context.Context, rawToken string) (*model.SessionUser, error) {
	u, ok := s.users[rawToken]
	if !ok {
		return nil, repository.ErrNotFound
	}
	return u, nil
}

// TestRouterRBACEnforcesOwnerOnlyIsolation verifies every single OWNER route returns
// 403 Forbidden for a valid STAFF session and 401 Unauthorized without a cookie.
func TestRouterRBACEnforcesOwnerOnlyIsolation(t *testing.T) {
	gin.SetMode(gin.TestMode)

	authStub := &stubSessionAuth{
		users: map[string]*model.SessionUser{
			"staff-token": {
				UserID:              2,
				WorkspaceID:         1,
				WorkspaceName:       "TEFA Kuliner",
				MonthlyFixedCostIDR: 4_500_000,
				Name:                "Dina Dapur",
				Email:               "staff@takarmargin.id",
				Role:                model.RoleStaff,
			},
		},
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	lim := middleware.NewIPRateLimiter(ctx, rate.Limit(100), 100, time.Minute, 100)

	r, err := NewRouter(RouterDeps{
		IsProd:         false,
		AllowedOrigins: []string{"http://localhost:5173"},
		LoginLimiter:   lim,
		AILimiter:      lim,
		AuthService:    authStub,
		AuthHandler:    NewAuthHandler(nil, nil),
		IngHandler:     NewIngredientHandler(nil),
		RecipeHandler:  NewRecipeHandler(nil),
		SimHandler:     NewSimulatorHandler(nil),
		CopilotHandler: NewCopilotHandler(nil),
	})
	if err != nil {
		t.Fatalf("NewRouter failed: %v", err)
	}

	ownerRoutes := []struct {
		method string
		path   string
	}{
		{http.MethodPatch, "/api/v1/workspace/settings"},
		{http.MethodGet, "/api/v1/workspace/staff"},
		{http.MethodPost, "/api/v1/workspace/staff"},
		{http.MethodDelete, "/api/v1/workspace/staff/2"},
		{http.MethodGet, "/api/v1/ingredients"},
		{http.MethodPost, "/api/v1/ingredients"},
		{http.MethodPatch, "/api/v1/ingredients/1"},
		{http.MethodDelete, "/api/v1/ingredients/1"},
		{http.MethodGet, "/api/v1/ingredients/1/price-logs"},
		{http.MethodGet, "/api/v1/price-logs"},
		{http.MethodGet, "/api/v1/recipes"},
		{http.MethodGet, "/api/v1/recipes/1"},
		{http.MethodPost, "/api/v1/recipes"},
		{http.MethodPut, "/api/v1/recipes/1"},
		{http.MethodPatch, "/api/v1/recipes/1/price"},
		{http.MethodDelete, "/api/v1/recipes/1"},
		{http.MethodPost, "/api/v1/simulations/price-shock"},
		{http.MethodGet, "/api/v1/analytics/sensitivity"},
		{http.MethodPost, "/api/v1/ai/estimate-yield"},
	}

	for _, rt := range ownerRoutes {
		// Unauthenticated -> 401
		reqUnauth := httptest.NewRequest(rt.method, rt.path, nil)
		wUnauth := httptest.NewRecorder()
		r.ServeHTTP(wUnauth, reqUnauth)
		if wUnauth.Code != http.StatusUnauthorized {
			t.Errorf("unauth %s %s = %d, want 401", rt.method, rt.path, wUnauth.Code)
		}

		// STAFF session -> 403 Forbidden (blocked before reaching any handler)
		reqStaff := httptest.NewRequest(rt.method, rt.path, nil)
		reqStaff.AddCookie(&http.Cookie{Name: "takarmargin_sid", Value: "staff-token"})
		wStaff := httptest.NewRecorder()
		r.ServeHTTP(wStaff, reqStaff)
		if wStaff.Code != http.StatusForbidden {
			t.Errorf("STAFF %s %s = %d, want 403 (body: %s)", rt.method, rt.path, wStaff.Code, wStaff.Body.String())
		}
	}

	// Verify /api/v1/staff/recipes is unauthenticated -> 401
	reqStaffUnauth := httptest.NewRequest(http.MethodGet, "/api/v1/staff/recipes", nil)
	wStaffUnauth := httptest.NewRecorder()
	r.ServeHTTP(wStaffUnauth, reqStaffUnauth)
	if wStaffUnauth.Code != http.StatusUnauthorized {
		t.Errorf("unauth GET /api/v1/staff/recipes = %d, want 401", wStaffUnauth.Code)
	}
}

func TestWriteServiceErrorSanitizesInternalAndPGErrors(t *testing.T) {
	gin.SetMode(gin.TestMode)

	cases := []struct {
		name       string
		err        error
		wantStatus int
		forbidText string
	}{
		{
			name:       "raw database error returns 500 without leaking internals",
			err:        errors.New(`dial tcp 10.0.0.5:5432: connect: connection refused`),
			wantStatus: http.StatusInternalServerError,
			forbidText: "10.0.0.5",
		},
		{
			name:       "unknown pg error returns 500 without leaking constraint or table",
			err:        &pgconn.PgError{Code: "42P01", Message: `relation "secret_table" does not exist`},
			wantStatus: http.StatusInternalServerError,
			forbidText: "secret_table",
		},
		{
			name:       "pg numeric overflow returns sanitized 400",
			err:        &pgconn.PgError{Code: "22003", Message: `numeric field overflow on ingredients.purchase_qty`},
			wantStatus: http.StatusBadRequest,
			forbidText: "ingredients.purchase_qty",
		},
		{
			name:       "unit in use error returns 409 with recipes",
			err:        &repository.IngredientUnitInUseError{RecipeNames: []string{"Nasi Ayam Geprek"}},
			wantStatus: http.StatusConflict,
			forbidText: "SQLSTATE",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			WriteServiceError(c, tc.err)
			if w.Code != tc.wantStatus {
				t.Errorf("status = %d, want %d (body: %s)", w.Code, tc.wantStatus, w.Body.String())
			}
			if tc.forbidText != "" && strings.Contains(w.Body.String(), tc.forbidText) {
				t.Errorf("SECURITY LEAK: response leaked %q: %s", tc.forbidText, w.Body.String())
			}
		})
	}
}

func TestDecodeStrictJSONRejectsFormContentTypeAndUnknownFields(t *testing.T) {
	gin.SetMode(gin.TestMode)

	type sample struct {
		Name string `json:"name"`
	}

	r := gin.New()
	r.POST("/test", func(c *gin.Context) {
		var dst sample
		if !DecodeStrictJSON(c, &dst) {
			return
		}
		c.JSON(http.StatusOK, gin.H{"data": dst})
	})

	// Reject text/plain (blocks simple HTML form CSRF)
	reqForm := httptest.NewRequest(http.MethodPost, "/test", strings.NewReader(`{"name":"ayam"}`))
	reqForm.Header.Set("Content-Type", "text/plain")
	wForm := httptest.NewRecorder()
	r.ServeHTTP(wForm, reqForm)
	if wForm.Code != http.StatusUnsupportedMediaType {
		t.Errorf("text/plain status = %d, want 415", wForm.Code)
	}

	// Reject mass-assignment unknown field
	reqMass := httptest.NewRequest(http.MethodPost, "/test", strings.NewReader(`{"name":"ayam","workspace_id":99}`))
	reqMass.Header.Set("Content-Type", "application/json")
	wMass := httptest.NewRecorder()
	r.ServeHTTP(wMass, reqMass)
	if wMass.Code != http.StatusBadRequest {
		t.Errorf("unknown field status = %d, want 400", wMass.Code)
	}
}
