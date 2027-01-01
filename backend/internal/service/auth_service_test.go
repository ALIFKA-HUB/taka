package service

import (
	"context"
	"strings"
	"testing"

	"takarmargin/internal/dto"
)

func TestRegisterValidationGuards(t *testing.T) {
	hasher, err := NewPasswordHasher(10)
	if err != nil {
		t.Fatalf("hasher init: %v", err)
	}
	svc := NewAuthService(nil, hasher, false, false)

	cases := []struct {
		name    string
		req     dto.RegisterRequest
		wantErr string
	}{
		{
			name:    "empty workspace name rejected",
			req:     dto.RegisterRequest{WorkspaceName: " ", OwnerName: "Budi", Email: "budi@warung.id", Password: "password123"},
			wantErr: "nama usaha",
		},
		{
			name:    "negative fixed cost rejected",
			req:     dto.RegisterRequest{WorkspaceName: "Warung Budi", MonthlyFixedCostIDR: -1000, OwnerName: "Budi", Email: "budi@warung.id", Password: "password123"},
			wantErr: "biaya tetap",
		},
		{
			name:    "invalid email rejected",
			req:     dto.RegisterRequest{WorkspaceName: "Warung Budi", OwnerName: "Budi", Email: "bukan-email", Password: "password123"},
			wantErr: "format email",
		},
		{
			name:    "malformed domain email rejected",
			req:     dto.RegisterRequest{WorkspaceName: "Warung Budi", OwnerName: "Budi", Email: "budi@.com", Password: "password123"},
			wantErr: "format email",
		},
		{
			name:    "short password rejected",
			req:     dto.RegisterRequest{WorkspaceName: "Warung Budi", OwnerName: "Budi", Email: "budi@warung.id", Password: "123"},
			wantErr: "minimal 8",
		},
		{
			name:    "letters-only password rejected",
			req:     dto.RegisterRequest{WorkspaceName: "Warung Budi", OwnerName: "Budi", Email: "budi@warung.id", Password: "alifkaareiga"},
			wantErr: "huruf dan angka",
		},
		{
			name:    "password with space rejected",
			req:     dto.RegisterRequest{WorkspaceName: "Warung Budi", OwnerName: "Budi", Email: "budi@warung.id", Password: "takar 2027"},
			wantErr: "spasi",
		},
		{
			name: "staff email matching owner email rejected",
			req: dto.RegisterRequest{
				WorkspaceName: "Warung Budi",
				OwnerName:     "Budi",
				Email:         "budi@warung.id",
				Password:      "password123",
				StaffName:     "Ani Dapur",
				StaffEmail:    "BUDI@WARUNG.ID",
				StaffPassword: "password123",
			},
			wantErr: "harus berbeda",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, _, _, err := svc.Register(context.Background(), tc.req, "")
			if err == nil {
				t.Fatalf("expected error containing %q, got nil", tc.wantErr)
			}
			if !strings.Contains(strings.ToLower(err.Error()), tc.wantErr) {
				t.Errorf("expected error containing %q, got %q", tc.wantErr, err.Error())
			}
		})
	}
}

func TestCreateStaffValidationGuards(t *testing.T) {
	hasher, err := NewPasswordHasher(10)
	if err != nil {
		t.Fatalf("hasher init: %v", err)
	}
	svc := NewAuthService(nil, hasher, false, false)

	if _, err := svc.CreateStaff(context.Background(), 1, dto.CreateStaffRequest{
		Name:     "S",
		Email:    "dapur@warung.id",
		Password: "password123",
	}); err == nil || !strings.Contains(strings.ToLower(err.Error()), "nama staf") {
		t.Errorf("expected name validation error, got %v", err)
	}

	if _, err := svc.CreateStaff(context.Background(), 1, dto.CreateStaffRequest{
		Name:     "Siti Dapur",
		Email:    "siti@warung.id",
		Password: "short",
	}); err == nil || !strings.Contains(strings.ToLower(err.Error()), "minimal 8") {
		t.Errorf("expected password validation error, got %v", err)
	}
}
