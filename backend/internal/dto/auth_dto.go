// Package dto defines HTTP request and response contracts decoupled from database models.
package dto

// LoginRequest carries email/password credentials for POST /api/v1/auth/login.
type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// AuthUserDTO exposes safe user profile attributes without password hashes.
type AuthUserDTO struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
}

// WorkspaceDTO exposes workspace metadata; MonthlyFixedCostIDR is omitted for STAFF.
type WorkspaceDTO struct {
	ID                  int64  `json:"id"`
	Name                string `json:"name"`
	MonthlyFixedCostIDR *int64 `json:"monthly_fixed_cost_idr,omitempty"`
}

// AuthMeResponse is returned by POST /auth/login and GET /auth/me.
type AuthMeResponse struct {
	User      AuthUserDTO  `json:"user"`
	Workspace WorkspaceDTO `json:"workspace"`
}

// UpdateWorkspaceSettingsRequest updates workspace name and monthly fixed cost (OWNER only).
type UpdateWorkspaceSettingsRequest struct {
	Name                *string `json:"name"`
	MonthlyFixedCostIDR *int64  `json:"monthly_fixed_cost_idr"`
}
