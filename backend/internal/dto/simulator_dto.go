package dto

// ShockEntry represents a single ingredient percentage delta in a price-shock simulation.
type ShockEntry struct {
	IngredientID int64   `json:"ingredient_id"`
	ShockPct     float64 `json:"shock_pct"`
}

// PriceShockRequest validates payload for POST /api/v1/simulations/price-shock.
type PriceShockRequest struct {
	Shocks []ShockEntry `json:"shocks"`
}

// PriceOptionDTO proposes a ceiling-Rp500 selling price increase to restore target margin.
type PriceOptionDTO struct {
	RecommendedPriceIDR int64   `json:"recommended_price_idr"`
	PriceIncreaseIDR    int64   `json:"price_increase_idr"`
	ResultingMarginIDR  int64   `json:"resulting_margin_idr"`
	ResultingMarginPct  float64 `json:"resulting_margin_pct"`
}

// GramasiOptionDTO proposes reducing the dominant ingredient quantity when feasible.
type GramasiOptionDTO struct {
	Feasible            bool    `json:"feasible"`
	Reason              string  `json:"reason,omitempty"`
	IngredientID        int64   `json:"ingredient_id,omitempty"`
	IngredientName      string  `json:"ingredient_name,omitempty"`
	BaseUnit            string  `json:"base_unit,omitempty"`
	CurrentUsageQty     float64 `json:"current_usage_qty,omitempty"`
	RecommendedUsageQty float64 `json:"recommended_usage_qty,omitempty"`
	ReductionQty        float64 `json:"reduction_qty,omitempty"`
	ReductionPct        float64 `json:"reduction_pct,omitempty"`
	ResultingHPPIDR     int64   `json:"resulting_hpp_idr,omitempty"`
	ResultingMarginPct  float64 `json:"resulting_margin_pct,omitempty"`
}

// RecommendationsDTO aggregates actionable price and portion-efficiency options.
type RecommendationsDTO struct {
	NeedsAction   bool              `json:"needs_action"`
	PriceOption   *PriceOptionDTO   `json:"price_option,omitempty"`
	GramasiOption *GramasiOptionDTO `json:"gramasi_option,omitempty"`
}

// SimulatedRecipeDTO compares baseline vs shocked economics for one menu item.
type SimulatedRecipeDTO struct {
	RecipeID         int64              `json:"recipe_id"`
	RecipeName       string             `json:"recipe_name"`
	Category         string             `json:"category"`
	SellingPriceIDR  int64              `json:"selling_price_idr"`
	PackagingCostIDR int64              `json:"packaging_cost_idr"`
	OverheadCostIDR  int64              `json:"overhead_cost_idr"`
	TargetMarginPct  float64            `json:"target_margin_pct"`
	BaseHPPIDR       int64              `json:"base_hpp_idr"`
	SimHPPIDR        int64              `json:"sim_hpp_idr"`
	DeltaHPPIDR      int64              `json:"delta_hpp_idr"`
	BaseMarginIDR    int64              `json:"base_margin_idr"`
	SimMarginIDR     int64              `json:"sim_margin_idr"`
	DeltaMarginIDR   int64              `json:"delta_margin_idr"`
	BaseMarginPct    float64            `json:"base_margin_pct"`
	SimMarginPct     float64            `json:"sim_margin_pct"`
	DeltaMarginPct   float64            `json:"delta_margin_pct"`
	BaseStatus       string             `json:"base_status"`
	SimStatus        string             `json:"sim_status"`
	BaseBEPUnits     *int64             `json:"base_bep_units"`
	SimBEPUnits      *int64             `json:"sim_bep_units"`
	DeltaBEPUnits    *int64             `json:"delta_bep_units"`
	BEPInfinite      bool               `json:"bep_infinite"`
	Recommendations  RecommendationsDTO `json:"recommendations"`
}

// SimulationSummaryDTO summarizes catalog-wide price-shock impact.
type SimulationSummaryDTO struct {
	TotalRecipes             int     `json:"total_recipes"`
	AffectedRecipes          int     `json:"affected_recipes"`
	DegradedToCriticalOrLoss int     `json:"degraded_to_critical_or_loss"`
	AvgBaseMarginPct         float64 `json:"avg_base_margin_pct"`
	AvgSimMarginPct          float64 `json:"avg_sim_margin_pct"`
	DeltaAvgMarginPct        float64 `json:"delta_avg_margin_pct"`
	TotalBaseMarginIDR       int64   `json:"total_base_margin_idr"`
	TotalSimMarginIDR        int64   `json:"total_sim_margin_idr"`
	MonthlyFixedCostIDR      int64   `json:"monthly_fixed_cost_idr"`
	BaseCatalogBEPUnits      *int64  `json:"base_catalog_bep_units"`
	SimCatalogBEPUnits       *int64  `json:"sim_catalog_bep_units"`
}

// PriceShockResponse is returned by POST /api/v1/simulations/price-shock.
type PriceShockResponse struct {
	Summary SimulationSummaryDTO `json:"summary"`
	Recipes []SimulatedRecipeDTO `json:"recipes"`
}

// SensitivityItemDTO ranks ingredients by total catalog margin erosion under a +shock_pct hike.
type SensitivityItemDTO struct {
	SensitivityRank      int     `json:"sensitivity_rank"`
	IngredientID         int64   `json:"ingredient_id"`
	IngredientName       string  `json:"ingredient_name"`
	PurchaseUnit         string  `json:"purchase_unit"`
	CurrentPriceIDR      int64   `json:"current_price_idr"`
	YieldPct             float64 `json:"yield_pct"`
	AffectedRecipesCount int     `json:"affected_recipes_count"`
	MarginErosionIDR     int64   `json:"margin_erosion_idr"`
	ImpactSharePct       float64 `json:"impact_share_pct"`
}
