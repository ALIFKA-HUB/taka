package model

import "time"

// Role constants enforced by server-side RBAC middleware.
const (
	RoleOwner = "OWNER"
	RoleStaff = "STAFF"
)

// User represents an authenticated member of a workspace.
type User struct {
	ID           int64     `gorm:"primaryKey;column:id"`
	WorkspaceID  int64     `gorm:"column:workspace_id;not null"`
	Name         string    `gorm:"column:name;size:100;not null"`
	Email        string    `gorm:"column:email;size:160;not null;uniqueIndex"`
	PasswordHash string    `gorm:"column:password_hash;not null"`
	Role         string    `gorm:"column:role;size:16;not null"`
	IsActive     bool      `gorm:"column:is_active;not null;default:true"`
	CreatedAt    time.Time `gorm:"column:created_at"`
}

// TableName binds User to the users table.
func (User) TableName() string { return "users" }
