package db

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
)

//go:embed migrations/*.sql
var migrationFS embed.FS

// RunMigrations applies the idempotent embedded SQL schema inside a single
// transaction protected by pg_advisory_xact_lock.
func RunMigrations(ctx context.Context, sqlDB *sql.DB) error {
	script, err := migrationFS.ReadFile("migrations/001_init_schema.sql")
	if err != nil {
		return fmt.Errorf("read embedded migration: %w", err)
	}

	tx, err := sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin migration tx: %w", err)
	}
	if _, err := tx.ExecContext(ctx, string(script)); err != nil {
		_ = tx.Rollback()
		return fmt.Errorf("execute 001_init_schema.sql: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit migration tx: %w", err)
	}
	return nil
}
