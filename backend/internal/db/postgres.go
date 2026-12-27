// Package db manages PostgreSQL connectivity (Neon Serverless and local Docker),
// embedded schema migrations, and idempotent demo seeding.
package db

import (
	"context"
	"database/sql"
	"fmt"
	"log/slog"
	"math/rand/v2"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Connections bundles a single shared *sql.DB pool for Raw SQL and GORM
// so the process never opens two competing pools against Neon Serverless limits.
type Connections struct {
	SQLDB *sql.DB
	GORM  *gorm.DB
}

// Close releases the underlying database pool cleanly on shutdown.
func (c *Connections) Close() error {
	if c == nil || c.SQLDB == nil {
		return nil
	}
	return c.SQLDB.Close()
}

func openSimplePGX(dsn string, maxOpen, maxIdle int) (*sql.DB, error) {
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("parse database url: %w", err)
	}
	// PreferSimpleProtocol disables implicit prepared statement state. Even though
	// Neon's PgBouncer 1.22+ supports protocol-level prepared statements, simple
	// protocol prevents SQLSTATE 42P05 errors across transaction poolers and
	// compute restarts, and allows multi-statement embedded SQL migrations.
	// Trade-off: skips binary protocol encoding and server-side plan cache, which
	// is negligible for TakarMargin's OLTP workload.
	cfg.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol

	sqlDB := sql.OpenDB(stdlib.GetConnector(*cfg))
	// Calibrated below Neon's 5-minute scale-to-zero window so idle connections
	// are recycled gracefully before the server drops them mid-demo.
	sqlDB.SetMaxOpenConns(maxOpen)
	sqlDB.SetMaxIdleConns(maxIdle)
	sqlDB.SetConnMaxIdleTime(2 * time.Minute)
	sqlDB.SetConnMaxLifetime(15 * time.Minute)
	return sqlDB, nil
}

// pingWithRetry absorbs Neon Serverless cold-start wakeups and Docker init delays.
func pingWithRetry(ctx context.Context, sqlDB *sql.DB, attempts int) error {
	var lastErr error
	for i := 1; i <= attempts; i++ {
		pCtx, cancel := context.WithTimeout(ctx, 8*time.Second)
		lastErr = sqlDB.PingContext(pCtx)
		cancel()
		if lastErr == nil {
			return nil
		}
		delay := time.Duration(300*i)*time.Millisecond + time.Duration(rand.IntN(250))*time.Millisecond
		slog.Warn("waiting for database readiness", "attempt", i, "max_attempts", attempts, "err", lastErr)
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(delay):
		}
	}
	return lastErr
}

// ConnectAndMigrate executes embedded DDL migrations (preferring DIRECT_DATABASE_URL
// when provided per Neon best practices) and returns the shared runtime pool.
func ConnectAndMigrate(ctx context.Context, pooledURL, directURL string) (*Connections, error) {
	migDSN := directURL
	if migDSN == "" {
		migDSN = pooledURL
	}
	migDB, err := openSimplePGX(migDSN, 2, 1)
	if err != nil {
		return nil, fmt.Errorf("open migration db: %w", err)
	}
	if err := pingWithRetry(ctx, migDB, 6); err != nil {
		_ = migDB.Close()
		return nil, fmt.Errorf("migration db unreachable: %w", err)
	}
	if err := RunMigrations(ctx, migDB); err != nil {
		_ = migDB.Close()
		return nil, err
	}
	_ = migDB.Close()

	sqlDB, err := openSimplePGX(pooledURL, 10, 2)
	if err != nil {
		return nil, fmt.Errorf("open runtime db: %w", err)
	}
	if err := pingWithRetry(ctx, sqlDB, 5); err != nil {
		_ = sqlDB.Close()
		return nil, fmt.Errorf("runtime db unreachable: %w", err)
	}

	// Reuse the bounded *sql.DB inside GORM with PrepareStmt and default CRUD
	// transactions disabled to avoid extra BEGIN/COMMIT round-trips and 42P05 errors.
	gormDB, err := gorm.Open(postgres.New(postgres.Config{
		Conn:                 sqlDB,
		PreferSimpleProtocol: true,
	}), &gorm.Config{
		PrepareStmt:            false,
		SkipDefaultTransaction: true,
		Logger:                 logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		_ = sqlDB.Close()
		return nil, fmt.Errorf("init gorm: %w", err)
	}

	return &Connections{SQLDB: sqlDB, GORM: gormDB}, nil
}

// ConnectPoolOnly opens a lightweight Neon-ready pool without running DDL migrations
// on every serverless cold start.
func ConnectPoolOnly(ctx context.Context, pooledURL string) (*Connections, error) {
	sqlDB, err := openSimplePGX(pooledURL, 5, 1)
	if err != nil {
		return nil, fmt.Errorf("open serverless db: %w", err)
	}
	if err := pingWithRetry(ctx, sqlDB, 4); err != nil {
		_ = sqlDB.Close()
		return nil, fmt.Errorf("serverless db unreachable: %w", err)
	}

	gormDB, err := gorm.Open(postgres.New(postgres.Config{
		Conn:                 sqlDB,
		PreferSimpleProtocol: true,
	}), &gorm.Config{
		PrepareStmt:            false,
		SkipDefaultTransaction: true,
		Logger:                 logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		_ = sqlDB.Close()
		return nil, fmt.Errorf("init gorm: %w", err)
	}

	return &Connections{SQLDB: sqlDB, GORM: gormDB}, nil
}
