package dto

// CopilotRequest validates POST /api/v1/ai/copilot payloads.
type CopilotRequest struct {
	Query        string       `json:"query"`
	ContextPage  string       `json:"context_page,omitempty"`
	ActiveShocks []ShockEntry `json:"active_shocks,omitempty"`
	RecipeID     *int64       `json:"recipe_id,omitempty"`
}

// CopilotMetricChip surfaces one grounded database KPI next to Taka's answer.
type CopilotMetricChip struct {
	Label string `json:"label"`
	Value string `json:"value"`
	Tone  string `json:"tone"` // "positive" | "warning" | "danger" | "neutral"
}

// CopilotAction offers a 1-click navigation or live simulation trigger from Copilot.
type CopilotAction struct {
	Type  string `json:"type"` // "navigate" | "simulate"
	Label string `json:"label"`
	Path  string `json:"path"`
}

// CopilotResponse is returned by POST /api/v1/ai/copilot.
type CopilotResponse struct {
	Answer    string              `json:"answer"`
	Bullets   []string            `json:"bullets"`
	Mood      string              `json:"mood"`   // "happy" | "calm" | "alert" | "panic"
	Source    string              `json:"source"` // "gemini" | "groq" | "local_analytics"
	Model     string              `json:"model,omitempty"`
	Metrics   []CopilotMetricChip `json:"metrics,omitempty"`
	Actions   []CopilotAction     `json:"actions,omitempty"`
	FollowUps []string            `json:"follow_ups,omitempty"`
}

// YieldEstimateRequest validates POST /api/v1/ai/estimate-yield payloads.
type YieldEstimateRequest struct {
	IngredientName string `json:"ingredient_name"`
	PurchaseUnit   string `json:"purchase_unit,omitempty"`
}

// YieldEstimateResponse suggests a realistic culinary yield percentage with rationale.
type YieldEstimateResponse struct {
	IngredientName    string  `json:"ingredient_name"`
	SuggestedYieldPct float64 `json:"suggested_yield_pct"`
	RangeLabel        string  `json:"range_label"`
	Reason            string  `json:"reason"`
	Source            string  `json:"source"` // "gemini" | "groq" | "local_analytics"
	Model             string  `json:"model,omitempty"`
}
