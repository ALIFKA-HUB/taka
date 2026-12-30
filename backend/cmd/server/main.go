// Command server launches the TakarMargin REST API with automatic embedded
// PostgreSQL migrations, optional idempotent demo seeding, and graceful shutdown.
package main

import (
	"context"
	"errors"
	"flag"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"golang.org/x/time/rate"

	"takarmargin/internal/config"
	"takarmargin/internal/db"
	"takarmargin/internal/handler"
	"takarmargin/internal/middleware"
	"takarmargin/internal/repository"
	"takarmargin/internal/service"
)

func main() {
	seedFlag := flag.Bool("seed", false, "jalankan idempotent demo seeder saat startup")
	seedOnly := flag.Bool("seed-only", false, "jalankan migrasi + seeder lalu keluar")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		slog.Error("failed to load configuration", "err", err)
		os.Exit(1)
	}

	rootCtx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	var conns *db.Connections
	if cfg.SkipMigrations {
		conns, err = db.ConnectPoolOnly(rootCtx, cfg.DatabaseURL)
	} else {
		conns, err = db.ConnectAndMigrate(rootCtx, cfg.DatabaseURL, cfg.DirectDatabaseURL)
	}
	if err != nil {
		slog.Error("database initialization failed", "err", err)
		os.Exit(1)
	}
	defer func() { _ = conns.Close() }()

	hasher, err := service.NewPasswordHasher(cfg.BcryptCost)
	if err != nil {
		slog.Error("password hasher initialization failed", "err", err)
		os.Exit(1)
	}

	if cfg.AutoSeed || *seedFlag || *seedOnly {
		if err := db.SeedDemoData(rootCtx, conns.SQLDB, hasher.Hash, cfg.DemoSeedPassword); err != nil {
			slog.Error("demo seeding failed", "err", err)
			os.Exit(1)
		}
		slog.Info("idempotent demo data ensured")
		if *seedOnly {
			return
		}
	}

	// Dependency wiring: repository -> service -> handler (strictly unidirectional).
	authRepo := repository.NewAuthRepository(conns.SQLDB, conns.GORM)
	ingRepo := repository.NewIngredientRepository(conns.SQLDB, conns.GORM)
	recipeRepo := repository.NewRecipeRepository(conns.SQLDB, conns.GORM)
	ledgerRepo := repository.NewLedgerRepository(conns.SQLDB)
	analyticsRepo := repository.NewAnalyticsRepository(conns.SQLDB)

	authSvc := service.NewAuthService(authRepo, hasher, cfg.IsProduction(), cfg.UseHostCookiePrefix)
	authSvc.StartSessionCleanup(rootCtx, 15*time.Minute)

	ingSvc := service.NewIngredientService(ingRepo, ledgerRepo)
	recipeSvc := service.NewRecipeService(recipeRepo)
	simSvc := service.NewSimulatorService(analyticsRepo)
	copilotSvc := service.NewCopilotService(recipeSvc, ingSvc, simSvc, service.CopilotAIConfig{
		PrimaryProvider: cfg.AIPrimaryProvider,
		GeminiAPIKey:    cfg.GeminiAPIKey,
		GeminiModel:     cfg.GeminiModel,
		GroqAPIKey:      cfg.GroqAPIKey,
		GroqModel:       cfg.GroqModel,
		GroqBaseURL:     cfg.GroqBaseURL,
	})

	// 5 login bursts, 1 refill per 12s (5/min), idle IP eviction after 10 minutes.
	loginLimiter := middleware.NewIPRateLimiter(rootCtx, rate.Every(12*time.Second), 5, 10*time.Minute, 10_000)
	// AI endpoint limiter: 10 bursts, 1 refill per 3s (20/min) to prevent LLM/compute abuse.
	aiLimiter := middleware.NewIPRateLimiter(rootCtx, rate.Every(3*time.Second), 10, 10*time.Minute, 10_000)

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
		slog.Error("router setup failed", "err", err)
		os.Exit(1)
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		slog.Info("Taka API server listening", "addr", srv.Addr, "env", cfg.AppEnv, "copilot", copilotSvc.ProviderSummary())
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("http server error", "err", err)
			stop()
		}
	}()

	<-rootCtx.Done()
	slog.Info("shutting down TakarMargin API server...")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("graceful shutdown error", "err", err)
	}
}
