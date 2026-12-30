// Package config parses and validates runtime environment variables for TakarMargin.
package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

// Config holds all validated runtime settings for the backend server.
type Config struct {
	AppEnv              string
	Port                string
	DatabaseURL         string
	DirectDatabaseURL   string
	AllowedOrigins      []string
	TrustedProxies      []string
	UseHostCookiePrefix bool
	BcryptCost          int
	AutoSeed            bool
	DemoSeedPassword    string
	GeminiAPIKey        string
	GeminiModel         string
	GroqAPIKey          string
	GroqModel           string
	GroqBaseURL         string
	AIPrimaryProvider   string
	IsServerless        bool
	SkipMigrations      bool
}

// Load reads environment variables (with optional local .env fallback) and enforces
// safe defaults so misconfigured production deployments fail fast at startup.
func Load() (*Config, error) {
	// Ignore error when .env is absent so real OS/hosting env vars always take precedence.
	_ = godotenv.Load()

	isServerless := strings.EqualFold(os.Getenv("VERCEL"), "1") ||
		strings.EqualFold(os.Getenv("VERCEL"), "true")

	defaultEnv := "development"
	if isServerless && strings.EqualFold(os.Getenv("VERCEL_ENV"), "production") {
		defaultEnv = "production"
	}
	appEnv := strings.ToLower(strings.TrimSpace(getEnv("APP_ENV", defaultEnv)))
	if appEnv != "development" && appEnv != "production" {
		return nil, fmt.Errorf("invalid APP_ENV %q: must be development or production", appEnv)
	}

	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}

	directURL := strings.TrimSpace(os.Getenv("DIRECT_DATABASE_URL"))
	origins := parseCSV(os.Getenv("ALLOWED_ORIGINS"))
	// Auto-register Vercel preview and production origins when running on Vercel.
	for _, hostEnv := range []string{"VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL", "VERCEL_BRANCH_URL"} {
		if h := strings.TrimSpace(os.Getenv(hostEnv)); h != "" {
			h = strings.TrimPrefix(strings.TrimPrefix(h, "https://"), "http://")
			origins = appendUnique(origins, "https://"+strings.TrimRight(h, "/"))
		}
	}
	if len(origins) == 0 {
		origins = []string{"http://localhost:5173"}
	}

	bcryptCost, err := strconv.Atoi(getEnv("BCRYPT_COST", "10"))
	if err != nil || bcryptCost < 10 || bcryptCost > 14 {
		return nil, fmt.Errorf("BCRYPT_COST must be an integer between 10 and 14")
	}

	defaultAutoSeed := "true"
	if isServerless {
		defaultAutoSeed = "false"
	}
	autoSeed := strings.EqualFold(getEnv("AUTO_SEED", defaultAutoSeed), "true")
	skipMigrations := strings.EqualFold(getEnv("SKIP_MIGRATIONS", func() string {
		if isServerless {
			return "true"
		}
		return "false"
	}()), "true")
	demoPassword := getEnv("DEMO_SEED_PASSWORD", "TakarDemo2027!")
	if appEnv == "production" && autoSeed && demoPassword == "TakarDemo2027!" {
		return nil, fmt.Errorf("refusing to run AUTO_SEED with default DEMO_SEED_PASSWORD in production")
	}

	return &Config{
		AppEnv:              appEnv,
		Port:                getEnv("PORT", "8080"),
		DatabaseURL:         dbURL,
		DirectDatabaseURL:   directURL,
		AllowedOrigins:      origins,
		TrustedProxies:      parseCSV(os.Getenv("TRUSTED_PROXIES")),
		UseHostCookiePrefix: strings.EqualFold(getEnv("USE_HOST_COOKIE_PREFIX", "false"), "true"),
		BcryptCost:          bcryptCost,
		AutoSeed:            autoSeed,
		DemoSeedPassword:    demoPassword,
		GeminiAPIKey:        strings.TrimSpace(os.Getenv("GEMINI_API_KEY")),
		GeminiModel:         getEnv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
		GroqAPIKey:          strings.TrimSpace(os.Getenv("GROQ_API_KEY")),
		GroqModel:           getEnv("GROQ_MODEL", "openai/gpt-oss-120b"),
		GroqBaseURL:         getEnv("GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
		AIPrimaryProvider:   strings.ToLower(getEnv("AI_PRIMARY_PROVIDER", "gemini")),
		IsServerless:        isServerless,
		SkipMigrations:      skipMigrations,
	}, nil
}

// IsProduction reports whether the server is running in HTTPS production mode.
func (c *Config) IsProduction() bool {
	return c.AppEnv == "production"
}

func getEnv(key, fallback string) string {
	if val := strings.TrimSpace(os.Getenv(key)); val != "" {
		return val
	}
	return fallback
}

func parseCSV(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		trimmed := strings.TrimSpace(p)
		if trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func appendUnique(items []string, val string) []string {
	for _, existing := range items {
		if strings.EqualFold(existing, val) {
			return items
		}
	}
	return append(items, val)
}
