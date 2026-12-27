// Package model defines database entity structs corresponding to the 7 PostgreSQL tables.
package model

import "time"

// Workspace represents an UMKM culinary unit or SMK Teaching Factory (TEFA) tenant.
type Workspace struct {
	ID                  int64     `gorm:"primaryKey;column:id"`
	Name                string    `gorm:"column:name;size:120;not null"`
	MonthlyFixedCostIDR int64     `gorm:"column:monthly_fixed_cost_idr;not null"`
	CreatedAt           time.Time `gorm:"column:created_at"`
	UpdatedAt           time.Time `gorm:"column:updated_at"`
}

// TableName binds Workspace to the workspaces table.
func (Workspace) TableName() string { return "workspaces" }
