package dto

// CopilotHistoryMessage carries a prior chat turn for multi-turn conversation grounding.
type CopilotHistoryMessage struct {
	Role    string `json:"role"`    // "user" | "assistant"
	Content string `json:"content"` // concise message summary
}

// CopilotRequest validates POST /api/v1/ai/copilot payloads.
type CopilotRequest struct {
	Query        string                  `json:"query"`
	ContextPage  string                  `json:"context_page,omitempty"`
	ActiveShocks []ShockEntry            `json:"active_shocks,omitempty"`
	RecipeID     *int64                  `json:"recipe_id,omitempty"`
	History      []CopilotHistoryMessage `json:"history,omitempty"`
}

// CopilotMetricChip surfaces one grounded database KPI next to Taka's answer.
type CopilotMetricChip struct {
	Label string `json:"label"`
	Value string `json:"value"`
	Tone  string `json:"tone"` // "positive" | "warning" | "danger" | "neutral"
}

// CopilotAction offers a 1-click navigation, live simulation, or modal trigger from Copilot.
type CopilotAction struct {
	Type  string `json:"type"` // "navigate" | "simulate" | "open_staff_modal"
	Label string `json:"label"`
	Path  string `json:"path"`
}

// CopilotProposedAction carries a validated, human-in-the-loop data mutation draft
// proposed by Taka Copilot (strictly OWNER-only). Frontend renders a preview card
// and executes the real REST API only after explicit 1-click user confirmation.
type CopilotProposedAction struct {
	Type    string         `json:"type"` // "create_ingredient" | "update_ingredient_price" | "update_recipe_price" | "update_fixed_cost" | "open_recipe_draft"
	Title   string         `json:"title"`
	Summary string         `json:"summary"`
	Payload map[string]any `json:"payload"`
}

// CopilotResponse is returned by POST /api/v1/ai/copilot.
type CopilotResponse struct {
	Answer         string                 `json:"answer"`
	Bullets        []string               `json:"bullets"`
	Mood           string                 `json:"mood"`   // "happy" | "calm" | "alert" | "panic"
	Source         string                 `json:"source"` // "gemini" | "groq" | "local_analytics"
	Model          string                 `json:"model,omitempty"`
	Metrics        []CopilotMetricChip    `json:"metrics,omitempty"`
	Actions        []CopilotAction        `json:"actions,omitempty"`
	ProposedAction *CopilotProposedAction `json:"proposed_action,omitempty"`
	FollowUps      []string               `json:"follow_ups,omitempty"`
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
