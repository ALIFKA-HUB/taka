// Package app exports the wired HTTP handler so both the standalone binary
// (cmd/server) and serverless adapters (Vercel api/index.go) share one stack.
package app

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"golang.org/x/time/rate"

	"takarmargin/internal/config"
	"takarmargin/internal/db"
	"takarmargin/internal/handler"
	"takarmargin/internal/middleware"
	"takarmargin/internal/repository"
	"takarmargin/internal/service"
)

// NewServerlessHandler initializes Taka's full Gin API stack tuned for
// short-lived serverless functions connected to Neon PostgreSQL.
func NewServerlessHandler(ctx context.Context) (http.Handler, func(), error) {
	cfg, err := config.Load()
	if err != nil {
		return nil, nil, fmt.Errorf("load config: %w", err)
	}

	var conns *db.Connections
	if cfg.SkipMigrations {
		conns, err = db.ConnectPoolOnly(ctx, cfg.DatabaseURL)
	} else {
		conns, err = db.ConnectAndMigrate(ctx, cfg.DatabaseURL, cfg.DirectDatabaseURL)
	}
	if err != nil {
		return nil, nil, fmt.Errorf("init db: %w", err)
	}

	hasher, err := service.NewPasswordHasher(cfg.BcryptCost)
	if err != nil {
		_ = conns.Close()
		return nil, nil, fmt.Errorf("init hasher: %w", err)
	}

	if cfg.AutoSeed {
		if err := db.SeedDemoData(ctx, conns.SQLDB, hasher.Hash, cfg.DemoSeedPassword); err != nil {
			_ = conns.Close()
			return nil, nil, fmt.Errorf("seed demo data: %w", err)
		}
	}

	authRepo := repository.NewAuthRepository(conns.SQLDB, conns.GORM)
	ingRepo := repository.NewIngredientRepository(conns.SQLDB, conns.GORM)
	recipeRepo := repository.NewRecipeRepository(conns.SQLDB, conns.GORM)
	ledgerRepo := repository.NewLedgerRepository(conns.SQLDB)
	analyticsRepo := repository.NewAnalyticsRepository(conns.SQLDB)

	authSvc := service.NewAuthService(authRepo, hasher, cfg.IsProduction(), cfg.UseHostCookiePrefix)
	ingSvc := service.NewIngredientService(ingRepo, ledgerRepo)
	recipeSvc := service.NewRecipeService(recipeRepo)
	simSvc := service.NewSimulatorService(analyticsRepo)
	copilotSvc := service.NewCopilotService(recipeSvc, ingSvc, simSvc, cfg.GeminiAPIKey, cfg.GeminiModel)

	loginLimiter := middleware.NewIPRateLimiter(ctx, rate.Every(12*time.Second), 5, 10*time.Minute, 10_000)
	aiLimiter := middleware.NewIPRateLimiter(ctx, rate.Every(3*time.Second), 10, 10*time.Minute, 10_000)

	router, err := handler.NewRouter(handler.RouterDeps{
		IsProd:         cfg.IsProduction(),
		AllowedOrigins: cfg.AllowedOrigins,
		TrustedProxies: cfg.TrustedProxies,
		LoginLimiter:   loginLimiter,
		AILimiter:      aiLimiter,
		AuthService:    authSvc,
		AuthHandler:    handler.NewAuthHandler(authSvc, conns.SQLDB),
		IngHandler:     handler.NewIngredientHandler(ingSvc),
		RecipeHandler:  handler.NewRecipeHandler(recipeSvc),
		SimHandler:     handler.NewSimulatorHandler(simSvc),
		CopilotHandler: handler.NewCopilotHandler(copilotSvc),
	})
	if err != nil {
		_ = conns.Close()
		return nil, nil, fmt.Errorf("init router: %w", err)
	}

	cleanup := func() {
		_ = conns.Close()
	}
	return router, cleanup, nil
}
