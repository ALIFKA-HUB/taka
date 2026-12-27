package model

import (
	"time"

	"github.com/shopspring/decimal"
)

// Ingredient stores master raw-material purchase pricing and culinary yield percentage.
type Ingredient struct {
	ID              int64           `gorm:"primaryKey;column:id"`
	WorkspaceID     int64           `gorm:"column:workspace_id;not null"`
	Name            string          `gorm:"column:name;size:120;not null"`
	PurchaseUnit    string          `gorm:"column:purchase_unit;size:8;not null"`
	PurchaseQty     decimal.Decimal `gorm:"column:purchase_qty;type:numeric(12,3);not null"`
	CurrentPriceIDR int64           `gorm:"column:current_price_idr;not null"`
	YieldPct        decimal.Decimal `gorm:"column:yield_pct;type:numeric(5,2);not null"`
	CreatedAt       time.Time       `gorm:"column:created_at"`
	UpdatedAt       time.Time       `gorm:"column:updated_at"`
}

// TableName binds Ingredient to the ingredients table.
func (Ingredient) TableName() string { return "ingredients" }

// IngredientPriceLog records an immutable audit trail entry whenever an ingredient price changes.
type IngredientPriceLog struct {
	ID           int64     `gorm:"primaryKey;column:id"`
	WorkspaceID  int64     `gorm:"column:workspace_id;not null"`
	IngredientID int64     `gorm:"column:ingredient_id;not null"`
	ChangedBy    *int64    `gorm:"column:changed_by"`
	OldPriceIDR  *int64    `gorm:"column:old_price_idr"`
	NewPriceIDR  int64     `gorm:"column:new_price_idr;not null"`
	Note         string    `gorm:"column:note;size:255;not null"`
	ChangedAt    time.Time `gorm:"column:changed_at"`
}

// TableName binds IngredientPriceLog to the ingredient_price_logs table.
func (IngredientPriceLog) TableName() string { return "ingredient_price_logs" }
