package handler

import (
	"fmt"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/middleware"
	"takarmargin/internal/model"
)

// RouterDeps bundles handlers and middleware configuration for Gin route registration.
type RouterDeps struct {
	IsProd         bool
	AllowedOrigins []string
	TrustedProxies []string
	LoginLimiter   *middleware.IPRateLimiter
	AILimiter      *middleware.IPRateLimiter
	AuthService    middleware.SessionAuthenticator
	AuthHandler    *AuthHandler
	IngHandler     *IngredientHandler
	RecipeHandler  *RecipeHandler
	SimHandler     *SimulatorHandler
	CopilotHandler *CopilotHandler
}

// NewRouter constructs the Gin engine with explicit middleware ordering:
// Recovery -> SecurityHeaders -> StrictCORS -> Gzip -> CSRFProtection -> API routes.
func NewRouter(d RouterDeps) (*gin.Engine, error) {
	if d.IsProd {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())

	// Lock trusted proxies (nil in local dev) so clients cannot spoof X-Forwarded-For.
	if err := r.SetTrustedProxies(d.TrustedProxies); err != nil {
		return nil, fmt.Errorf("set trusted proxies: %w", err)
	}

	corsMW, err := middleware.StrictCORS(d.AllowedOrigins)
	if err != nil {
		return nil, err
	}

	r.Use(middleware.SecurityHeaders(d.IsProd))
	r.Use(corsMW)
	r.Use(middleware.Gzip())
	r.Use(middleware.CSRFProtection(d.AllowedOrigins))

	v1 := r.Group("/api/v1")
	{
		// Public endpoints
		v1.GET("/health", d.AuthHandler.Health)
		v1.POST("/auth/login", d.LoginLimiter.Middleware(), d.AuthHandler.Login)
		v1.POST("/auth/register", d.LoginLimiter.Middleware(), d.AuthHandler.Register)

		// Authenticated endpoints (OWNER + STAFF)
		authed := v1.Group("")
		authed.Use(middleware.RequireAuth(d.AuthService))
		{
			authed.POST("/auth/logout", d.AuthHandler.Logout)
			authed.GET("/auth/me", d.AuthHandler.Me)
			authed.GET("/staff/recipes", middleware.RequireRole(model.RoleStaff, model.RoleOwner), d.RecipeHandler.ListStaff)
			if d.CopilotHandler != nil {
				if d.AILimiter != nil {
					authed.POST("/ai/copilot", d.AILimiter.MiddlewareWithMessage("Terlalu banyak permintaan ke Taka Copilot, coba lagi dalam beberapa detik."), d.CopilotHandler.Ask)
				} else {
					authed.POST("/ai/copilot", d.CopilotHandler.Ask)
				}
			}

			// OWNER-only financial & BOM management endpoints
			owner := authed.Group("")
			owner.Use(middleware.RequireRole(model.RoleOwner))
			{
				owner.PATCH("/workspace/settings", d.AuthHandler.UpdateWorkspaceSettings)
				owner.GET("/workspace/staff", d.AuthHandler.ListStaff)
				owner.POST("/workspace/staff", d.AuthHandler.CreateStaff)
				owner.DELETE("/workspace/staff/:id", d.AuthHandler.DeleteStaff)

				owner.GET("/ingredients", d.IngHandler.List)
				owner.POST("/ingredients", d.IngHandler.Create)
				owner.PATCH("/ingredients/:id", d.IngHandler.Update)
				owner.DELETE("/ingredients/:id", d.IngHandler.Delete)
				owner.GET("/ingredients/:id/price-logs", d.IngHandler.ListByIngredient)
				owner.GET("/price-logs", d.IngHandler.ListAllPriceLogs)

				owner.GET("/recipes", d.RecipeHandler.ListOwner)
				owner.GET("/recipes/:id", d.RecipeHandler.GetOwnerDetail)
				owner.POST("/recipes", d.RecipeHandler.Create)
				owner.PUT("/recipes/:id", d.RecipeHandler.Update)
				owner.PATCH("/recipes/:id/price", d.RecipeHandler.PatchPrice)
				owner.DELETE("/recipes/:id", d.RecipeHandler.Delete)

				owner.POST("/simulations/price-shock", d.SimHandler.SimulatePriceShock)
				owner.GET("/analytics/sensitivity", d.SimHandler.Sensitivity)
				if d.CopilotHandler != nil {
					if d.AILimiter != nil {
						owner.POST("/ai/estimate-yield", d.AILimiter.MiddlewareWithMessage("Terlalu banyak permintaan estimasi rendemen, coba lagi dalam beberapa detik."), d.CopilotHandler.EstimateYield)
					} else {
						owner.POST("/ai/estimate-yield", d.CopilotHandler.EstimateYield)
					}
				}
			}
		}
	}

	return r, nil
}
