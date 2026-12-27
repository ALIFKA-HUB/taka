package dto

import "time"

// CreateIngredientRequest validates payload for POST /api/v1/ingredients.
type CreateIngredientRequest struct {
	Name            string  `json:"name"`
	PurchaseUnit    string  `json:"purchase_unit"`
	PurchaseQty     float64 `json:"purchase_qty"`
	CurrentPriceIDR int64   `json:"current_price_idr"`
	YieldPct        float64 `json:"yield_pct"`
	Note            string  `json:"note"`
}

// UpdateIngredientRequest supports partial updates on PATCH /api/v1/ingredients/:id.
type UpdateIngredientRequest struct {
	Name            *string  `json:"name"`
	PurchaseUnit    *string  `json:"purchase_unit"`
	PurchaseQty     *float64 `json:"purchase_qty"`
	CurrentPriceIDR *int64   `json:"current_price_idr"`
	YieldPct        *float64 `json:"yield_pct"`
	Note            string   `json:"note"`
}

// IngredientDTO includes computed AP and EP effective unit costs.
type IngredientDTO struct {
	ID                   int64     `json:"id"`
	Name                 string    `json:"name"`
	PurchaseUnit         string    `json:"purchase_unit"`
	PurchaseQty          float64   `json:"purchase_qty"`
	CurrentPriceIDR      int64     `json:"current_price_idr"`
	YieldPct             float64   `json:"yield_pct"`
	BaseUnit             string    `json:"base_unit"`
	EffectiveBaseQty     float64   `json:"effective_base_qty"`
	APUnitCostIDR        float64   `json:"ap_unit_cost_idr"`
	EffectiveUnitCostIDR float64   `json:"effective_unit_cost_idr"`
	UpdatedAt            time.Time `json:"updated_at"`
}

// UpdateIngredientResponse signals whether a new Price Ledger audit entry was recorded.
type UpdateIngredientResponse struct {
	Ingredient  IngredientDTO `json:"ingredient"`
	PriceLogged bool          `json:"price_logged"`
}

// PriceLogDTO represents one immutable audit row in ingredient_price_logs.
type PriceLogDTO struct {
	ID             int64     `json:"id"`
	IngredientID   int64     `json:"ingredient_id"`
	IngredientName string    `json:"ingredient_name"`
	PurchaseUnit   string    `json:"purchase_unit"`
	ChangedByName  string    `json:"changed_by_name"`
	OldPriceIDR    *int64    `json:"old_price_idr"`
	NewPriceIDR    int64     `json:"new_price_idr"`
	DeltaIDR       *int64    `json:"delta_idr"`
	DeltaPct       *float64  `json:"delta_pct"`
	Note           string    `json:"note"`
	ChangedAt      time.Time `json:"changed_at"`
}
