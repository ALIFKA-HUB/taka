package model

import "time"

// Session stores a SHA-256 hashed server-side session token in PostgreSQL.
type Session struct {
	ID          int64     `gorm:"primaryKey;column:id"`
	UserID      int64     `gorm:"column:user_id;not null"`
	WorkspaceID int64     `gorm:"column:workspace_id;not null"`
	TokenHash   string    `gorm:"column:token_hash;size:64;not null;uniqueIndex"`
	ExpiresAt   time.Time `gorm:"column:expires_at;not null"`
	LastSeenAt  time.Time `gorm:"column:last_seen_at;not null"`
	CreatedAt   time.Time `gorm:"column:created_at"`
}

// TableName binds Session to the sessions table.
func (Session) TableName() string { return "sessions" }

// SessionUser is the verified identity injected into gin.Context by RequireAuth.
type SessionUser struct {
	UserID              int64
	WorkspaceID         int64
	WorkspaceName       string
	MonthlyFixedCostIDR int64
	Name                string
	Email               string
	Role                string
	TokenHash           string
}
