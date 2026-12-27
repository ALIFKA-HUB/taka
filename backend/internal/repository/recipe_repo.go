package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/shopspring/decimal"
	"gorm.io/gorm"

	"takarmargin/internal/dto"
)

// RecipeRepository manages BOM recipes, single-query CTE costing, and STAFF projections.
type RecipeRepository struct {
	sqlDB  *sql.DB
	gormDB *gorm.DB
}

// NewRecipeRepository constructs a RecipeRepository over the shared DB pool.
func NewRecipeRepository(sqlDB *sql.DB, gormDB *gorm.DB) *RecipeRepository {
	return &RecipeRepository{sqlDB: sqlDB, gormDB: gormDB}
}

// RecipeItemRaw carries exact decimal ingredients for detail calculation and recommendations.
type RecipeItemRaw struct {
	ID              int64
	IngredientID    int64
	IngredientName  string
	PurchaseUnit    string
	PurchaseQty     decimal.Decimal
	CurrentPriceIDR int64
	YieldPct        decimal.Decimal
	UsageQty        decimal.Decimal
	PrepNote        string
}

// RecipeDetailRaw bundles one recipe header, workspace fixed cost, and BOM items.
type RecipeDetailRaw struct {
	RecipeID            int64
	Name                string
	Category            string
	IsActive            bool
	SellingPriceIDR     int64
	PackagingCostIDR    int64
	OverheadCostIDR     int64
	TargetMarginPct     decimal.Decimal
	KitchenNotes        string
	MonthlyFixedCostIDR int64
	Items               []RecipeItemRaw
}

// ListOwnerSummaries executes Query (a): single-round-trip CTE + aggregation computing
// AP cost, EP yield-adjusted HPP, margin Rp/%, 4-tier status, and monthly BEP without N+1.
func (r *RecipeRepository) ListOwnerSummaries(ctx context.Context, workspaceID int64, statusFilter, search string) ([]dto.RecipeSummaryDTO, error) {
	var out []dto.RecipeSummaryDTO
	err := withReadRetry(ctx, func() error {
		out = make([]dto.RecipeSummaryDTO, 0)
		rows, err := r.sqlDB.QueryContext(ctx, `
			WITH recipe_costs AS (
				SELECT
					r.id AS recipe_id,
					r.name,
					r.category,
					r.selling_price_idr,
					r.packaging_cost_idr,
					r.overhead_cost_idr,
					r.target_margin_pct,
					r.kitchen_notes,
					r.is_active,
					w.monthly_fixed_cost_idr,
					COUNT(ri.id) AS item_count,
					COALESCE(
						SUM(
							ri.usage_qty * (
								i.current_price_idr::numeric / (
									i.purchase_qty
									* CASE i.purchase_unit
										WHEN 'kg' THEN 1000.0::numeric
										WHEN 'L'  THEN 1000.0::numeric
										ELSE 1.0::numeric
									  END
								)
							)
						),
						0::numeric
					) AS ingredient_cost_ap_exact,
					COALESCE(
						SUM(
							ri.usage_qty * (
								i.current_price_idr::numeric / (
									i.purchase_qty
									* CASE i.purchase_unit
										WHEN 'kg' THEN 1000.0::numeric
										WHEN 'L'  THEN 1000.0::numeric
										ELSE 1.0::numeric
									  END
									* (i.yield_pct / 100.0::numeric)
								)
							)
						),
						0::numeric
					) AS ingredient_cost_exact
				FROM recipes r
				INNER JOIN workspaces w ON w.id = r.workspace_id
				LEFT JOIN recipe_items ri ON ri.recipe_id = r.id
				LEFT JOIN ingredients i ON i.id = ri.ingredient_id AND i.workspace_id = r.workspace_id
				WHERE r.workspace_id = $1
				GROUP BY r.id, w.monthly_fixed_cost_idr
			),
			evaluated AS (
				SELECT
					recipe_id, name, category, selling_price_idr,
					packaging_cost_idr, overhead_cost_idr, target_margin_pct, kitchen_notes, is_active,
					monthly_fixed_cost_idr, item_count,
					ROUND(ingredient_cost_ap_exact)::bigint AS ingredient_cost_ap_idr,
					ROUND(ingredient_cost_exact)::bigint AS ingredient_cost_idr,
					(ROUND(ingredient_cost_exact)::bigint + packaging_cost_idr + overhead_cost_idr) AS hpp_total_idr
				FROM recipe_costs
			),
			metrics AS (
				SELECT
					*,
					(ingredient_cost_idr - ingredient_cost_ap_idr) AS yield_loss_penalty_idr,
					(selling_price_idr - hpp_total_idr) AS margin_idr,
					ROUND(((selling_price_idr - hpp_total_idr)::numeric / selling_price_idr::numeric) * 100.0, 2) AS margin_pct
				FROM evaluated
			),
			classified AS (
				SELECT
					recipe_id, name, category, is_active, item_count,
					selling_price_idr, ingredient_cost_ap_idr, ingredient_cost_idr, yield_loss_penalty_idr,
					packaging_cost_idr, overhead_cost_idr, hpp_total_idr, margin_idr, margin_pct,
					target_margin_pct, kitchen_notes,
					CASE
						WHEN margin_pct <= 0.00  THEN 'RUGI'
						WHEN margin_pct < 15.00  THEN 'KRITIS'
						WHEN margin_pct < 30.00  THEN 'WASPADA'
						ELSE 'SEHAT'
					END AS margin_status,
					CASE
						WHEN margin_idr > 0 THEN CEIL(monthly_fixed_cost_idr::numeric / margin_idr::numeric)::bigint
						ELSE NULL
					END AS bep_monthly_units
				FROM metrics
			)
			SELECT
				recipe_id, name, category, is_active, item_count,
				selling_price_idr, ingredient_cost_ap_idr, ingredient_cost_idr, yield_loss_penalty_idr,
				packaging_cost_idr, overhead_cost_idr, hpp_total_idr, margin_idr,
				margin_pct::double precision, target_margin_pct::double precision,
				margin_status, bep_monthly_units, kitchen_notes
			FROM classified
			WHERE ($2 = '' OR margin_status = $2)
			  AND ($3 = '' OR name ILIKE '%' || $3 || '%' OR category ILIKE '%' || $3 || '%')
			ORDER BY margin_pct ASC, recipe_id ASC
		`, workspaceID, strings.ToUpper(strings.TrimSpace(statusFilter)), strings.TrimSpace(search))
		if err != nil {
			return err
		}
		defer rows.Close()

		for rows.Next() {
			var item dto.RecipeSummaryDTO
			var bep sql.NullInt64
			if err := rows.Scan(
				&item.RecipeID, &item.Name, &item.Category, &item.IsActive, &item.ItemCount,
				&item.SellingPriceIDR, &item.IngredientCostAPIDR, &item.IngredientCostIDR, &item.YieldLossPenaltyIDR,
				&item.PackagingCostIDR, &item.OverheadCostIDR, &item.HPPTotalIDR, &item.MarginIDR,
				&item.MarginPct, &item.TargetMarginPct,
				&item.MarginStatus, &bep, &item.KitchenNotes,
			); err != nil {
				return err
			}
			if bep.Valid {
				val := bep.Int64
				item.BEPMonthlyUnits = &val
				item.BEPInfinite = false
			} else {
				item.BEPInfinite = true
			}
			out = append(out, item)
		}
		return rows.Err()
	})
	return out, err
}

// GetDetailRaw fetches one recipe and its BOM items scoped strictly to workspaceID.
func (r *RecipeRepository) GetDetailRaw(ctx context.Context, workspaceID, recipeID int64) (*RecipeDetailRaw, error) {
	var detail RecipeDetailRaw
	err := withReadRetry(ctx, func() error {
		detail = RecipeDetailRaw{}
		err := r.sqlDB.QueryRowContext(ctx, `
			SELECT r.id, r.name, r.category, r.is_active, r.selling_price_idr,
			       r.packaging_cost_idr, r.overhead_cost_idr, r.target_margin_pct,
			       r.kitchen_notes, w.monthly_fixed_cost_idr
			FROM recipes r
			INNER JOIN workspaces w ON w.id = r.workspace_id
			WHERE r.id = $1 AND r.workspace_id = $2
		`, recipeID, workspaceID).Scan(
			&detail.RecipeID, &detail.Name, &detail.Category, &detail.IsActive, &detail.SellingPriceIDR,
			&detail.PackagingCostIDR, &detail.OverheadCostIDR, &detail.TargetMarginPct,
			&detail.KitchenNotes, &detail.MonthlyFixedCostIDR,
		)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return err
		}

		rows, err := r.sqlDB.QueryContext(ctx, `
			SELECT ri.id, ri.ingredient_id, i.name, i.purchase_unit, i.purchase_qty,
			       i.current_price_idr, i.yield_pct, ri.usage_qty, ri.prep_note
			FROM recipe_items ri
			INNER JOIN ingredients i ON i.id = ri.ingredient_id AND i.workspace_id = $2
			WHERE ri.recipe_id = $1
			ORDER BY ri.id ASC
		`, recipeID, workspaceID)
		if err != nil {
			return err
		}
		defer rows.Close()

		detail.Items = make([]RecipeItemRaw, 0)
		for rows.Next() {
			var it RecipeItemRaw
			if err := rows.Scan(
				&it.ID, &it.IngredientID, &it.IngredientName, &it.PurchaseUnit, &it.PurchaseQty,
				&it.CurrentPriceIDR, &it.YieldPct, &it.UsageQty, &it.PrepNote,
			); err != nil {
				return err
			}
			detail.Items = append(detail.Items, it)
		}
		return rows.Err()
	})
	if err != nil {
		return nil, err
	}
	return &detail, nil
}

// CreateWithItems inserts a recipe and validates that every referenced ingredient
// belongs to workspaceID (closing cross-tenant recipe-item injection) in 1 ACID tx.
func (r *RecipeRepository) CreateWithItems(ctx context.Context, workspaceID int64, req dto.UpsertRecipeRequest) (int64, error) {
	tx, err := r.sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return 0, fmt.Errorf("begin create recipe tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if err := verifyIngredientsBelongToWorkspace(ctx, tx, workspaceID, req.Items); err != nil {
		return 0, err
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	cat := strings.TrimSpace(req.Category)
	if cat == "" {
		cat = "Umum"
	}

	var recipeID int64
	err = tx.QueryRowContext(ctx, `
		INSERT INTO recipes (
			workspace_id, name, category, selling_price_idr, packaging_cost_idr,
			overhead_cost_idr, target_margin_pct, kitchen_notes, is_active
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7::numeric, $8, $9)
		RETURNING id
	`, workspaceID, strings.TrimSpace(req.Name), cat, req.SellingPriceIDR, req.PackagingCostIDR,
		req.OverheadCostIDR, decimal.NewFromFloat(req.TargetMarginPct).StringFixed(2),
		strings.TrimSpace(req.KitchenNotes), isActive).Scan(&recipeID)
	if err != nil {
		return 0, err
	}

	for _, it := range req.Items {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO recipe_items (recipe_id, ingredient_id, usage_qty, prep_note)
			VALUES ($1, $2, $3::numeric, $4)
		`, recipeID, it.IngredientID, decimal.NewFromFloat(it.UsageQty).StringFixed(3), strings.TrimSpace(it.PrepNote)); err != nil {
			return 0, err
		}
	}

	if err := tx.Commit(); err != nil {
		return 0, fmt.Errorf("commit create recipe tx: %w", err)
	}
	return recipeID, nil
}

// UpdateWithItems atomically updates recipe metadata and replaces recipe_items.
func (r *RecipeRepository) UpdateWithItems(ctx context.Context, workspaceID, recipeID int64, req dto.UpsertRecipeRequest) error {
	tx, err := r.sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin update recipe tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var existingID int64
	err = tx.QueryRowContext(ctx, `
		SELECT id FROM recipes WHERE id = $1 AND workspace_id = $2 FOR UPDATE
	`, recipeID, workspaceID).Scan(&existingID)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}

	if err := verifyIngredientsBelongToWorkspace(ctx, tx, workspaceID, req.Items); err != nil {
		return err
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	cat := strings.TrimSpace(req.Category)
	if cat == "" {
		cat = "Umum"
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE recipes
		SET name               = $3,
		    category           = $4,
		    selling_price_idr  = $5,
		    packaging_cost_idr = $6,
		    overhead_cost_idr  = $7,
		    target_margin_pct  = $8::numeric,
		    kitchen_notes      = $9,
		    is_active          = $10,
		    updated_at         = NOW()
		WHERE id = $1 AND workspace_id = $2
	`, recipeID, workspaceID, strings.TrimSpace(req.Name), cat, req.SellingPriceIDR,
		req.PackagingCostIDR, req.OverheadCostIDR, decimal.NewFromFloat(req.TargetMarginPct).StringFixed(2),
		strings.TrimSpace(req.KitchenNotes), isActive); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `DELETE FROM recipe_items WHERE recipe_id = $1`, recipeID); err != nil {
		return err
	}
	for _, it := range req.Items {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO recipe_items (recipe_id, ingredient_id, usage_qty, prep_note)
			VALUES ($1, $2, $3::numeric, $4)
		`, recipeID, it.IngredientID, decimal.NewFromFloat(it.UsageQty).StringFixed(3), strings.TrimSpace(it.PrepNote)); err != nil {
			return err
		}
	}

	return tx.Commit()
}

// PatchSellingPrice updates only selling_price_idr (used by 1-click Simulator recommendation apply).
func (r *RecipeRepository) PatchSellingPrice(ctx context.Context, workspaceID, recipeID, sellingPriceIDR int64) error {
	res, err := r.sqlDB.ExecContext(ctx, `
		UPDATE recipes
		SET selling_price_idr = $3, updated_at = NOW()
		WHERE id = $1 AND workspace_id = $2
	`, recipeID, workspaceID, sellingPriceIDR)
	if err != nil {
		return err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

// Delete removes one recipe scoped to workspaceID (recipe_items cascades automatically).
func (r *RecipeRepository) Delete(ctx context.Context, workspaceID, recipeID int64) error {
	res, err := r.sqlDB.ExecContext(ctx, `
		DELETE FROM recipes WHERE id = $1 AND workspace_id = $2
	`, recipeID, workspaceID)
	if err != nil {
		return err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

// ListStaffRecipes executes Query (e): strict non-financial SQL projection for STAFF
// kitchen operations (with batch-scaling raw weight = usage_qty / (yield_pct/100))
// while projecting ZERO cost, HPP, packaging, overhead, or margin columns.
func (r *RecipeRepository) ListStaffRecipes(ctx context.Context, workspaceID int64, category string) ([]dto.StaffRecipeDTO, error) {
	var out []dto.StaffRecipeDTO
	err := withReadRetry(ctx, func() error {
		out = make([]dto.StaffRecipeDTO, 0)
		rows, err := r.sqlDB.QueryContext(ctx, `
			SELECT
				r.id AS recipe_id,
				r.name AS recipe_name,
				r.category,
				r.selling_price_idr,
				r.kitchen_notes,
				COALESCE(
					JSONB_AGG(
						JSONB_BUILD_OBJECT(
							'ingredient_name', i.name,
							'usage_qty', ri.usage_qty::double precision,
							'raw_qty_per_portion', ROUND(ri.usage_qty / (i.yield_pct / 100.0::numeric), 1)::double precision,
							'base_unit', CASE i.purchase_unit WHEN 'kg' THEN 'g' WHEN 'L' THEN 'ml' ELSE 'pcs' END,
							'prep_note', ri.prep_note
						) ORDER BY i.name ASC
					) FILTER (WHERE ri.id IS NOT NULL),
					'[]'::jsonb
				)::text AS kitchen_items
			FROM recipes r
			LEFT JOIN recipe_items ri ON ri.recipe_id = r.id
			LEFT JOIN ingredients i ON i.id = ri.ingredient_id AND i.workspace_id = r.workspace_id
			WHERE r.workspace_id = $1
			  AND r.is_active = TRUE
			  AND ($2 = '' OR r.category = $2)
			GROUP BY r.id
			ORDER BY r.category ASC, r.name ASC
		`, workspaceID, strings.TrimSpace(category))
		if err != nil {
			return err
		}
		defer rows.Close()

		for rows.Next() {
			var rec dto.StaffRecipeDTO
			var itemsJSON string
			if err := rows.Scan(
				&rec.RecipeID, &rec.RecipeName, &rec.Category,
				&rec.SellingPriceIDR, &rec.KitchenNotes, &itemsJSON,
			); err != nil {
				return err
			}
			if err := json.Unmarshal([]byte(itemsJSON), &rec.KitchenItems); err != nil {
				return fmt.Errorf("unmarshal kitchen_items: %w", err)
			}
			out = append(out, rec)
		}
		return rows.Err()
	})
	return out, err
}

func verifyIngredientsBelongToWorkspace(ctx context.Context, tx *sql.Tx, workspaceID int64, items []dto.RecipeItemInput) error {
	for _, it := range items {
		var exists int
		err := tx.QueryRowContext(ctx, `
			SELECT 1 FROM ingredients WHERE id = $1 AND workspace_id = $2
		`, it.IngredientID, workspaceID).Scan(&exists)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return err
		}
	}
	return nil
}
