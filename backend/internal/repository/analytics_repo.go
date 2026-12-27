package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"

	"github.com/shopspring/decimal"

	"takarmargin/internal/dto"
)

// AnalyticsRepository runs Query (b) Price-Shock CTE + jsonb_to_recordset and
// Query (c) Ingredient Margin Sensitivity Window Function.
type AnalyticsRepository struct {
	sqlDB *sql.DB
}

// NewAnalyticsRepository constructs an AnalyticsRepository over the shared DB pool.
func NewAnalyticsRepository(sqlDB *sql.DB) *AnalyticsRepository {
	return &AnalyticsRepository{sqlDB: sqlDB}
}

// ShockSimulationRow is the raw SQL projection returned by Query (b) before
// deterministic Service-layer status & recommendation attachment.
type ShockSimulationRow struct {
	RecipeID            int64
	RecipeName          string
	Category            string
	SellingPriceIDR     int64
	PackagingCostIDR    int64
	OverheadCostIDR     int64
	TargetMarginPct     decimal.Decimal
	MonthlyFixedCostIDR int64
	SimIngExact         decimal.Decimal
	BaseHPPIDR          int64
	SimHPPIDR           int64
	DeltaHPPIDR         int64
	BaseMarginIDR       int64
	SimMarginIDR        int64
	DeltaMarginIDR      int64
	BaseMarginPct       decimal.Decimal
	SimMarginPct        decimal.Decimal
	BaseBEPUnits        *int64
	SimBEPUnits         *int64
	DomIngredientID     *int64
	DomIngredientName   string
	DomBaseUnit         string
	DomUsageQty         decimal.Decimal
	DomSimUnitCost      decimal.Decimal
}

type shockJSONParam struct {
	IngredientID int64  `json:"ingredient_id"`
	ShockPct     string `json:"shock_pct"`
}

// SimulatePriceShock executes Query (b): evaluates baseline vs multi-ingredient
// shocked HPP, margin, BEP, and dominant ingredient across all active recipes in
// ONE PostgreSQL round-trip using CTE + jsonb_to_recordset + ROW_NUMBER().
func (r *AnalyticsRepository) SimulatePriceShock(ctx context.Context, workspaceID int64, shocks []dto.ShockEntry) ([]ShockSimulationRow, error) {
	payload := make([]shockJSONParam, 0, len(shocks))
	for _, s := range shocks {
		payload = append(payload, shockJSONParam{
			IngredientID: s.IngredientID,
			ShockPct:     decimal.NewFromFloat(s.ShockPct).StringFixed(2),
		})
	}
	rawJSON, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("marshal shocks json: %w", err)
	}

	var out []ShockSimulationRow
	err = withReadRetry(ctx, func() error {
		out = make([]ShockSimulationRow, 0)
		// IMPORTANT: Pass string(rawJSON), NOT rawJSON ([]byte). Under pgx
		// PreferSimpleProtocol: true, []byte is encoded as bytea hex and rejected
		// by PostgreSQL when cast to ::jsonb.
		rows, err := r.sqlDB.QueryContext(ctx, `
			WITH shocks AS (
				SELECT ingredient_id, shock_pct
				FROM jsonb_to_recordset($2::jsonb) AS s(ingredient_id BIGINT, shock_pct NUMERIC)
			),
			line_calc AS (
				SELECT
					r.id AS recipe_id,
					r.name AS recipe_name,
					r.category,
					r.selling_price_idr,
					r.packaging_cost_idr,
					r.overhead_cost_idr,
					r.target_margin_pct,
					w.monthly_fixed_cost_idr,
					i.id AS ingredient_id,
					i.name AS ingredient_name,
					CASE i.purchase_unit WHEN 'kg' THEN 'g' WHEN 'L' THEN 'ml' ELSE 'pcs' END AS base_unit,
					ri.usage_qty,
					(
						i.current_price_idr::numeric / (
							i.purchase_qty
							* CASE i.purchase_unit WHEN 'kg' THEN 1000.0::numeric WHEN 'L' THEN 1000.0::numeric ELSE 1.0::numeric END
							* (i.yield_pct / 100.0::numeric)
						)
					) AS base_unit_cost,
					(
						(i.current_price_idr::numeric * GREATEST(1.0::numeric + COALESCE(s.shock_pct, 0.0::numeric) / 100.0::numeric, 0.01::numeric)) / (
							i.purchase_qty
							* CASE i.purchase_unit WHEN 'kg' THEN 1000.0::numeric WHEN 'L' THEN 1000.0::numeric ELSE 1.0::numeric END
							* (i.yield_pct / 100.0::numeric)
						)
					) AS sim_unit_cost
				FROM recipes r
				INNER JOIN workspaces w ON w.id = r.workspace_id
				LEFT JOIN recipe_items ri ON ri.recipe_id = r.id
				LEFT JOIN ingredients i ON i.id = ri.ingredient_id AND i.workspace_id = r.workspace_id
				LEFT JOIN shocks s ON s.ingredient_id = i.id
				WHERE r.workspace_id = $1 AND r.is_active = TRUE
			),
			ranked_dom AS (
				SELECT
					recipe_id,
					ingredient_id AS dom_ingredient_id,
					ingredient_name AS dom_ingredient_name,
					base_unit AS dom_base_unit,
					usage_qty AS dom_usage_qty,
					sim_unit_cost AS dom_sim_unit_cost,
					ROW_NUMBER() OVER (
						PARTITION BY recipe_id
						ORDER BY (COALESCE(usage_qty, 0) * COALESCE(sim_unit_cost, 0)) DESC, ingredient_id ASC
					) AS rn
				FROM line_calc
				WHERE ingredient_id IS NOT NULL
			),
			agg AS (
				SELECT
					recipe_id,
					MAX(recipe_name) AS recipe_name,
					MAX(category) AS category,
					MAX(selling_price_idr) AS selling_price_idr,
					MAX(packaging_cost_idr) AS packaging_cost_idr,
					MAX(overhead_cost_idr) AS overhead_cost_idr,
					MAX(target_margin_pct) AS target_margin_pct,
					MAX(monthly_fixed_cost_idr) AS monthly_fixed_cost_idr,
					COALESCE(SUM(usage_qty * base_unit_cost), 0::numeric) AS base_ing_exact,
					COALESCE(SUM(usage_qty * sim_unit_cost), 0::numeric) AS sim_ing_exact
				FROM line_calc
				GROUP BY recipe_id
			),
			compared AS (
				SELECT
					a.*,
					(ROUND(a.base_ing_exact)::bigint + a.packaging_cost_idr + a.overhead_cost_idr) AS base_hpp_idr,
					(ROUND(a.sim_ing_exact)::bigint  + a.packaging_cost_idr + a.overhead_cost_idr) AS sim_hpp_idr
				FROM agg a
			)
			SELECT
				c.recipe_id, c.recipe_name, c.category, c.selling_price_idr,
				c.packaging_cost_idr, c.overhead_cost_idr, c.target_margin_pct::text,
				c.monthly_fixed_cost_idr,
				ROUND(c.sim_ing_exact, 6)::text AS sim_ing_exact,
				c.base_hpp_idr, c.sim_hpp_idr,
				(c.sim_hpp_idr - c.base_hpp_idr) AS delta_hpp_idr,
				(c.selling_price_idr - c.base_hpp_idr) AS base_margin_idr,
				(c.selling_price_idr - c.sim_hpp_idr)  AS sim_margin_idr,
				((c.selling_price_idr - c.sim_hpp_idr) - (c.selling_price_idr - c.base_hpp_idr)) AS delta_margin_idr,
				ROUND(((c.selling_price_idr - c.base_hpp_idr)::numeric / c.selling_price_idr::numeric) * 100.0, 2)::text AS base_margin_pct,
				ROUND(((c.selling_price_idr - c.sim_hpp_idr)::numeric  / c.selling_price_idr::numeric) * 100.0, 2)::text AS sim_margin_pct,
				CASE WHEN (c.selling_price_idr - c.base_hpp_idr) > 0
				     THEN CEIL(c.monthly_fixed_cost_idr::numeric / (c.selling_price_idr - c.base_hpp_idr)::numeric)::bigint
				     ELSE NULL END AS base_bep_units,
				CASE WHEN (c.selling_price_idr - c.sim_hpp_idr) > 0
				     THEN CEIL(c.monthly_fixed_cost_idr::numeric / (c.selling_price_idr - c.sim_hpp_idr)::numeric)::bigint
				     ELSE NULL END AS sim_bep_units,
				d.dom_ingredient_id,
				COALESCE(d.dom_ingredient_name, ''),
				COALESCE(d.dom_base_unit, ''),
				COALESCE(d.dom_usage_qty, 0)::text,
				COALESCE(ROUND(d.dom_sim_unit_cost, 10), 0)::text
			FROM compared c
			LEFT JOIN ranked_dom d ON d.recipe_id = c.recipe_id AND d.rn = 1
			ORDER BY (c.sim_hpp_idr - c.base_hpp_idr) DESC, c.recipe_id ASC
		`, workspaceID, string(rawJSON))
		if err != nil {
			return err
		}
		defer rows.Close()

		for rows.Next() {
			var row ShockSimulationRow
			var targetStr, simIngStr, basePctStr, simPctStr, domQtyStr, domCostStr string
			var baseBEP, simBEP, domID sql.NullInt64

			if err := rows.Scan(
				&row.RecipeID, &row.RecipeName, &row.Category, &row.SellingPriceIDR,
				&row.PackagingCostIDR, &row.OverheadCostIDR, &targetStr,
				&row.MonthlyFixedCostIDR, &simIngStr,
				&row.BaseHPPIDR, &row.SimHPPIDR, &row.DeltaHPPIDR,
				&row.BaseMarginIDR, &row.SimMarginIDR, &row.DeltaMarginIDR,
				&basePctStr, &simPctStr,
				&baseBEP, &simBEP,
				&domID, &row.DomIngredientName, &row.DomBaseUnit, &domQtyStr, &domCostStr,
			); err != nil {
				return err
			}

			row.TargetMarginPct, _ = decimal.NewFromString(targetStr)
			row.SimIngExact, _ = decimal.NewFromString(simIngStr)
			row.BaseMarginPct, _ = decimal.NewFromString(basePctStr)
			row.SimMarginPct, _ = decimal.NewFromString(simPctStr)
			row.DomUsageQty, _ = decimal.NewFromString(domQtyStr)
			row.DomSimUnitCost, _ = decimal.NewFromString(domCostStr)
			if baseBEP.Valid {
				v := baseBEP.Int64
				row.BaseBEPUnits = &v
			}
			if simBEP.Valid {
				v := simBEP.Int64
				row.SimBEPUnits = &v
			}
			if domID.Valid {
				v := domID.Int64
				row.DomIngredientID = &v
			}
			out = append(out, row)
		}
		return rows.Err()
	})
	return out, err
}

// GetIngredientSensitivity executes Query (c): ranks ingredients by total catalog
// margin erosion under a +shockPct price hike using DENSE_RANK() and SUM() OVER ().
func (r *AnalyticsRepository) GetIngredientSensitivity(ctx context.Context, workspaceID int64, shockPct float64) ([]dto.SensitivityItemDTO, error) {
	var out []dto.SensitivityItemDTO
	err := withReadRetry(ctx, func() error {
		out = make([]dto.SensitivityItemDTO, 0)
		rows, err := r.sqlDB.QueryContext(ctx, `
			WITH ingredient_exposure AS (
				SELECT
					i.id AS ingredient_id,
					i.name AS ingredient_name,
					i.purchase_unit,
					i.current_price_idr,
					i.yield_pct,
					COUNT(DISTINCT r.id) AS affected_recipes_count,
					COALESCE(
						SUM(
							ri.usage_qty * (
								i.current_price_idr::numeric / (
									i.purchase_qty
									* CASE i.purchase_unit WHEN 'kg' THEN 1000.0::numeric WHEN 'L' THEN 1000.0::numeric ELSE 1.0::numeric END
									* (i.yield_pct / 100.0::numeric)
								)
							) * ($2::numeric / 100.0::numeric)
						),
						0::numeric
					) AS total_margin_erosion_exact
				FROM ingredients i
				INNER JOIN recipe_items ri ON ri.ingredient_id = i.id
				INNER JOIN recipes r ON r.id = ri.recipe_id AND r.workspace_id = i.workspace_id AND r.is_active = TRUE
				WHERE i.workspace_id = $1
				GROUP BY i.id
			)
			SELECT
				DENSE_RANK() OVER (ORDER BY total_margin_erosion_exact DESC, ingredient_id ASC) AS sensitivity_rank,
				ingredient_id,
				ingredient_name,
				purchase_unit,
				current_price_idr,
				yield_pct::double precision,
				affected_recipes_count,
				ROUND(total_margin_erosion_exact)::bigint AS margin_erosion_idr,
				COALESCE(
					ROUND(
						(total_margin_erosion_exact / NULLIF(SUM(total_margin_erosion_exact) OVER (), 0::numeric)) * 100.0,
						2
					)::double precision,
					0.0
				) AS impact_share_pct
			FROM ingredient_exposure
			ORDER BY sensitivity_rank ASC, ingredient_id ASC
		`, workspaceID, decimal.NewFromFloat(shockPct).StringFixed(2))
		if err != nil {
			return err
		}
		defer rows.Close()

		for rows.Next() {
			var item dto.SensitivityItemDTO
			if err := rows.Scan(
				&item.SensitivityRank, &item.IngredientID, &item.IngredientName,
				&item.PurchaseUnit, &item.CurrentPriceIDR, &item.YieldPct,
				&item.AffectedRecipesCount, &item.MarginErosionIDR, &item.ImpactSharePct,
			); err != nil {
				return err
			}
			out = append(out, item)
		}
		return rows.Err()
	})
	return out, err
}
