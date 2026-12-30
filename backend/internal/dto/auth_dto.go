// Package dto defines HTTP request and response contracts decoupled from database models.
package dto

// LoginRequest carries email/password credentials for POST /api/v1/auth/login.
type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// RegisterRequest creates a brand-new empty workspace, its OWNER account, and
// optionally the first STAFF (kitchen) account inside a single ACID transaction.
type RegisterRequest struct {
	WorkspaceName       string `json:"workspace_name"`
	MonthlyFixedCostIDR int64  `json:"monthly_fixed_cost_idr"`
	OwnerName           string `json:"owner_name"`
	Email               string `json:"email"`
	Password            string `json:"password"`
	StaffName           string `json:"staff_name,omitempty"`
	StaffEmail          string `json:"staff_email,omitempty"`
	StaffPassword       string `json:"staff_password,omitempty"`
}

// RegisterResponse returns the authenticated OWNER session plus optional staff status.
type RegisterResponse struct {
	User         AuthUserDTO  `json:"user"`
	Workspace    WorkspaceDTO `json:"workspace"`
	StaffCreated bool         `json:"staff_created"`
}

// CreateStaffRequest allows an OWNER to provision a read-only kitchen STAFF account.
type CreateStaffRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

// StaffMemberDTO represents a kitchen STAFF member inside the owner's workspace.
type StaffMemberDTO struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	Email     string `json:"email"`
	Role      string `json:"role"`
	IsActive  bool   `json:"is_active"`
	CreatedAt string `json:"created_at"`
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
