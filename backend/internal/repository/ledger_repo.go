package repository

import (
	"context"
	"database/sql"
	"errors"

	"takarmargin/internal/dto"
)

// LedgerRepository queries immutable historical price audit trails.
type LedgerRepository struct {
	sqlDB *sql.DB
}

// NewLedgerRepository constructs a LedgerRepository over the shared DB pool.
func NewLedgerRepository(sqlDB *sql.DB) *LedgerRepository {
	return &LedgerRepository{sqlDB: sqlDB}
}

// ListPriceLogs retrieves workspace-scoped price logs optionally filtered by ingredientID,
// utilizing composite indexes (workspace_id, ingredient_id, changed_at DESC) and
// (workspace_id, changed_at DESC) to avoid filesorts.
func (r *LedgerRepository) ListPriceLogs(ctx context.Context, workspaceID int64, ingredientID *int64, limit int) ([]dto.PriceLogDTO, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}

	if ingredientID != nil {
		var exists int
		err := r.sqlDB.QueryRowContext(ctx, `
			SELECT 1 FROM ingredients WHERE id = $1 AND workspace_id = $2
		`, *ingredientID, workspaceID).Scan(&exists)
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		if err != nil {
			return nil, err
		}
	}

	var out []dto.PriceLogDTO
	err := withReadRetry(ctx, func() error {
		out = make([]dto.PriceLogDTO, 0)
		var filterIngID int64
		if ingredientID != nil {
			filterIngID = *ingredientID
		}
		rows, err := r.sqlDB.QueryContext(ctx, `
			SELECT
				l.id,
				l.ingredient_id,
				i.name AS ingredient_name,
				i.purchase_unit,
				COALESCE(u.name, 'Sistem') AS changed_by_name,
				l.old_price_idr,
				l.new_price_idr,
				CASE WHEN l.old_price_idr IS NOT NULL THEN (l.new_price_idr - l.old_price_idr) ELSE NULL END AS delta_idr,
				CASE WHEN l.old_price_idr IS NOT NULL AND l.old_price_idr > 0
				     THEN ROUND(((l.new_price_idr - l.old_price_idr)::numeric / l.old_price_idr::numeric) * 100.0, 2)::double precision
				     ELSE NULL END AS delta_pct,
				l.note,
				l.changed_at
			FROM ingredient_price_logs l
			INNER JOIN ingredients i ON i.id = l.ingredient_id AND i.workspace_id = l.workspace_id
			LEFT JOIN users u ON u.id = l.changed_by
			WHERE l.workspace_id = $1
			  AND ($2 = 0 OR l.ingredient_id = $2)
			ORDER BY l.changed_at DESC, l.id DESC
			LIMIT $3
		`, workspaceID, filterIngID, limit)
		if err != nil {
			return err
		}
		defer rows.Close()

		for rows.Next() {
			var item dto.PriceLogDTO
			var oldP, deltaP sql.NullInt64
			var deltaPct sql.NullFloat64
			if err := rows.Scan(
				&item.ID, &item.IngredientID, &item.IngredientName, &item.PurchaseUnit,
				&item.ChangedByName, &oldP, &item.NewPriceIDR, &deltaP, &deltaPct,
				&item.Note, &item.ChangedAt,
			); err != nil {
				return err
			}
			if oldP.Valid {
				v := oldP.Int64
				item.OldPriceIDR = &v
			}
			if deltaP.Valid {
				v := deltaP.Int64
				item.DeltaIDR = &v
			}
			if deltaPct.Valid {
				v := deltaPct.Float64
				item.DeltaPct = &v
			}
			out = append(out, item)
		}
		return rows.Err()
	})
	return out, err
}
