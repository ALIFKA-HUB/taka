package dto

// RecipeItemInput is a single BOM ingredient line in POST/PUT /api/v1/recipes.
type RecipeItemInput struct {
	IngredientID int64   `json:"ingredient_id"`
	UsageQty     float64 `json:"usage_qty"`
	PrepNote     string  `json:"prep_note"`
}

// UpsertRecipeRequest validates payload for creating or replacing a recipe and its BOM.
type UpsertRecipeRequest struct {
	Name             string            `json:"name"`
	Category         string            `json:"category"`
	SellingPriceIDR  int64             `json:"selling_price_idr"`
	PackagingCostIDR int64             `json:"packaging_cost_idr"`
	OverheadCostIDR  int64             `json:"overhead_cost_idr"`
	TargetMarginPct  float64           `json:"target_margin_pct"`
	KitchenNotes     string            `json:"kitchen_notes"`
	IsActive         *bool             `json:"is_active"`
	Items            []RecipeItemInput `json:"items"`
}

// PatchRecipePriceRequest allows 1-click "Terapkan Harga Rekomendasi" from the Simulator.
type PatchRecipePriceRequest struct {
	SellingPriceIDR int64 `json:"selling_price_idr"`
}

// RecipeSummaryDTO holds server-computed BOM costing metrics for OWNER views.
type RecipeSummaryDTO struct {
	RecipeID            int64   `json:"recipe_id"`
	Name                string  `json:"name"`
	Category            string  `json:"category"`
	IsActive            bool    `json:"is_active"`
	ItemCount           int     `json:"item_count"`
	SellingPriceIDR     int64   `json:"selling_price_idr"`
	IngredientCostAPIDR int64   `json:"ingredient_cost_ap_idr"`
	IngredientCostIDR   int64   `json:"ingredient_cost_idr"`
	YieldLossPenaltyIDR int64   `json:"yield_loss_penalty_idr"`
	PackagingCostIDR    int64   `json:"packaging_cost_idr"`
	OverheadCostIDR     int64   `json:"overhead_cost_idr"`
	HPPTotalIDR         int64   `json:"hpp_total_idr"`
	MarginIDR           int64   `json:"margin_idr"`
	MarginPct           float64 `json:"margin_pct"`
	TargetMarginPct     float64 `json:"target_margin_pct"`
	MarginStatus        string  `json:"margin_status"`
	BEPMonthlyUnits     *int64  `json:"bep_monthly_units"`
	BEPInfinite         bool    `json:"bep_infinite"`
	KitchenNotes        string  `json:"kitchen_notes"`
}

// RecipeItemDetailDTO breaks down AP vs EP cost and yield penalty per BOM line.
type RecipeItemDetailDTO struct {
	ID                   int64   `json:"id"`
	IngredientID         int64   `json:"ingredient_id"`
	IngredientName       string  `json:"ingredient_name"`
	PurchaseUnit         string  `json:"purchase_unit"`
	BaseUnit             string  `json:"base_unit"`
	UsageQty             float64 `json:"usage_qty"`
	YieldPct             float64 `json:"yield_pct"`
	APUnitCostIDR        float64 `json:"ap_unit_cost_idr"`
	EffectiveUnitCostIDR float64 `json:"effective_unit_cost_idr"`
	LineAPCostIDR        int64   `json:"line_ap_cost_idr"`
	LineEPCostIDR        int64   `json:"line_ep_cost_idr"`
	LineYieldPenaltyIDR  int64   `json:"line_yield_penalty_idr"`
	PrepNote             string  `json:"prep_note"`
}

// RecipeDetailDTO combines RecipeSummaryDTO with BOM line details and pricing recommendations.
type RecipeDetailDTO struct {
	RecipeSummaryDTO
	Items           []RecipeItemDetailDTO `json:"items"`
	Recommendations RecommendationsDTO    `json:"recommendations"`
}

// StaffKitchenItemDTO deliberately excludes all purchase price and margin fields.
type StaffKitchenItemDTO struct {
	IngredientName   string  `json:"ingredient_name"`
	UsageQty         float64 `json:"usage_qty"`
	RawQtyPerPortion float64 `json:"raw_qty_per_portion"`
	BaseUnit         string  `json:"base_unit"`
	PrepNote         string  `json:"prep_note"`
}

// StaffRecipeDTO is the strict non-financial contract for GET /api/v1/staff/recipes.
// By physically omitting HPP, unit cost, overhead, and margin fields from this struct,
// confidential business financials can never leak to STAFF accounts.
type StaffRecipeDTO struct {
	RecipeID        int64                 `json:"recipe_id"`
	RecipeName      string                `json:"recipe_name"`
	Category        string                `json:"category"`
	SellingPriceIDR int64                 `json:"selling_price_idr"`
	KitchenNotes    string                `json:"kitchen_notes"`
	KitchenItems    []StaffKitchenItemDTO `json:"kitchen_items"`
}
