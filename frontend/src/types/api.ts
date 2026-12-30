export type UserRole = 'OWNER' | 'STAFF';
export type MarginStatus = 'SEHAT' | 'WASPADA' | 'KRITIS' | 'RUGI';
export type PurchaseUnit = 'kg' | 'L' | 'pcs';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface Workspace {
  id: number;
  name: string;
  monthly_fixed_cost_idr?: number;
}

export interface AuthMeResponse {
  user: AuthUser;
  workspace: Workspace;
}

export interface RegisterPayload {
  workspace_name: string;
  monthly_fixed_cost_idr: number;
  owner_name: string;
  email: string;
  password: string;
  staff_name?: string;
  staff_email?: string;
  staff_password?: string;
}

export interface RegisterResponse extends AuthMeResponse {
  staff_created: boolean;
}

export interface StaffMember {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface CreateStaffPayload {
  name: string;
  email: string;
  password: string;
}

export interface Ingredient {
  id: number;
  name: string;
  purchase_unit: PurchaseUnit;
  purchase_qty: number;
  current_price_idr: number;
  yield_pct: number;
  base_unit: 'g' | 'ml' | 'pcs';
  effective_base_qty: number;
  ap_unit_cost_idr: number;
  effective_unit_cost_idr: number;
  updated_at: string;
}

export interface UpdateIngredientResponse {
  ingredient: Ingredient;
  price_logged: boolean;
}

export interface PriceLog {
  id: number;
  ingredient_id: number;
  ingredient_name: string;
  purchase_unit: PurchaseUnit;
  changed_by_name: string;
  old_price_idr: number | null;
  new_price_idr: number;
  delta_idr: number | null;
  delta_pct: number | null;
  note: string;
  changed_at: string;
}

export interface RecipeSummary {
  recipe_id: number;
  name: string;
  category: string;
  is_active: boolean;
  item_count: number;
  selling_price_idr: number;
  ingredient_cost_ap_idr: number;
  ingredient_cost_idr: number;
  yield_loss_penalty_idr: number;
  packaging_cost_idr: number;
  overhead_cost_idr: number;
  hpp_total_idr: number;
  margin_idr: number;
  margin_pct: number;
  target_margin_pct: number;
  margin_status: MarginStatus;
  bep_monthly_units: number | null;
  bep_infinite: boolean;
  kitchen_notes: string;
}

export interface RecipeItemDetail {
  id: number;
  ingredient_id: number;
  ingredient_name: string;
  purchase_unit: PurchaseUnit;
  base_unit: 'g' | 'ml' | 'pcs';
  usage_qty: number;
  yield_pct: number;
  ap_unit_cost_idr: number;
  effective_unit_cost_idr: number;
  line_ap_cost_idr: number;
  line_ep_cost_idr: number;
  line_yield_penalty_idr: number;
  prep_note: string;
}

export interface PriceOption {
  recommended_price_idr: number;
  price_increase_idr: number;
  resulting_margin_idr: number;
  resulting_margin_pct: number;
}

export interface GramasiOption {
  feasible: boolean;
  reason?: string;
  ingredient_id?: number;
  ingredient_name?: string;
  base_unit?: string;
  current_usage_qty?: number;
  recommended_usage_qty?: number;
  reduction_qty?: number;
  reduction_pct?: number;
  resulting_hpp_idr?: number;
  resulting_margin_pct?: number;
}

export interface Recommendations {
  needs_action: boolean;
  price_option?: PriceOption;
  gramasi_option?: GramasiOption;
}

export interface RecipeDetail extends RecipeSummary {
  items: RecipeItemDetail[];
  recommendations: Recommendations;
}

export interface StaffKitchenItem {
  ingredient_name: string;
  usage_qty: number;
  raw_qty_per_portion: number;
  base_unit: 'g' | 'ml' | 'pcs';
  prep_note: string;
}

export interface StaffRecipe {
  recipe_id: number;
  recipe_name: string;
  category: string;
  selling_price_idr: number;
  kitchen_notes: string;
  kitchen_items: StaffKitchenItem[];
}

export interface ShockEntry {
  ingredient_id: number;
  shock_pct: number;
}

export interface SimulatedRecipe {
  recipe_id: number;
  recipe_name: string;
  category: string;
  selling_price_idr: number;
  packaging_cost_idr: number;
  overhead_cost_idr: number;
  target_margin_pct: number;
  base_hpp_idr: number;
  sim_hpp_idr: number;
  delta_hpp_idr: number;
  base_margin_idr: number;
  sim_margin_idr: number;
  delta_margin_idr: number;
  base_margin_pct: number;
  sim_margin_pct: number;
  delta_margin_pct: number;
  base_status: MarginStatus;
  sim_status: MarginStatus;
  base_bep_units: number | null;
  sim_bep_units: number | null;
  delta_bep_units: number | null;
  bep_infinite: boolean;
  recommendations: Recommendations;
}

export interface SimulationSummary {
  total_recipes: number;
  affected_recipes: number;
  degraded_to_critical_or_loss: number;
  avg_base_margin_pct: number;
  avg_sim_margin_pct: number;
  delta_avg_margin_pct: number;
  total_base_margin_idr: number;
  total_sim_margin_idr: number;
  monthly_fixed_cost_idr: number;
  base_catalog_bep_units: number | null;
  sim_catalog_bep_units: number | null;
}

export interface PriceShockResponse {
  summary: SimulationSummary;
  recipes: SimulatedRecipe[];
}

export interface SensitivityItem {
  sensitivity_rank: number;
  ingredient_id: number;
  ingredient_name: string;
  purchase_unit: PurchaseUnit;
  current_price_idr: number;
  yield_pct: number;
  affected_recipes_count: number;
  margin_erosion_idr: number;
  impact_share_pct: number;
}

export type CopilotMood = 'happy' | 'calm' | 'alert' | 'panic';

export interface CopilotMetricChip {
  label: string;
  value: string;
  tone: 'positive' | 'warning' | 'danger' | 'neutral';
}

export interface CopilotHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CopilotAction {
  type: 'navigate' | 'simulate' | 'open_staff_modal';
  label: string;
  path: string;
}

export interface CopilotProposedAction {
  type:
    | 'create_ingredient'
    | 'update_ingredient_price'
    | 'update_recipe_price'
    | 'update_fixed_cost'
    | 'open_recipe_draft';
  title: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface CopilotResponse {
  answer: string;
  bullets: string[];
  mood: CopilotMood;
  source: 'gemini' | 'groq' | 'local_analytics';
  model?: string;
  metrics?: CopilotMetricChip[];
  actions?: CopilotAction[];
  proposed_action?: CopilotProposedAction;
  follow_ups?: string[];
}

export interface YieldEstimateResponse {
  ingredient_name: string;
  suggested_yield_pct: number;
  range_label: string;
  reason: string;
  source: 'gemini' | 'groq' | 'local_analytics';
  model?: string;
}
