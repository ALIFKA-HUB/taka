package model

import (
	"time"

	"github.com/shopspring/decimal"
)

// Recipe stores a sellable menu item, its non-ingredient costs, and margin target.
type Recipe struct {
	ID               int64           `gorm:"primaryKey;column:id"`
	WorkspaceID      int64           `gorm:"column:workspace_id;not null"`
	Name             string          `gorm:"column:name;size:120;not null"`
	Category         string          `gorm:"column:category;size:60;not null"`
	SellingPriceIDR  int64           `gorm:"column:selling_price_idr;not null"`
	PackagingCostIDR int64           `gorm:"column:packaging_cost_idr;not null"`
	OverheadCostIDR  int64           `gorm:"column:overhead_cost_idr;not null"`
	TargetMarginPct  decimal.Decimal `gorm:"column:target_margin_pct;type:numeric(5,2);not null"`
	KitchenNotes     string          `gorm:"column:kitchen_notes;not null"`
	IsActive         bool            `gorm:"column:is_active;not null;default:true"`
	CreatedAt        time.Time       `gorm:"column:created_at"`
	UpdatedAt        time.Time       `gorm:"column:updated_at"`
}

// TableName binds Recipe to the recipes table.
func (Recipe) TableName() string { return "recipes" }

// RecipeItem links a Recipe to an Ingredient with its edible-portion (EP) usage quantity.
type RecipeItem struct {
	ID           int64           `gorm:"primaryKey;column:id"`
	RecipeID     int64           `gorm:"column:recipe_id;not null"`
	IngredientID int64           `gorm:"column:ingredient_id;not null"`
	UsageQty     decimal.Decimal `gorm:"column:usage_qty;type:numeric(12,3);not null"`
	PrepNote     string          `gorm:"column:prep_note;size:160;not null"`
}

// TableName binds RecipeItem to the recipe_items table.
func (RecipeItem) TableName() string { return "recipe_items" }
