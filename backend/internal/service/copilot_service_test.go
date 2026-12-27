package service

import (
	"context"
	"strings"
	"testing"

	"takarmargin/internal/dto"
	"takarmargin/internal/model"
)

type stubRecipeReader struct {
	ownerCalls int
	staffCalls int
}

func (s *stubRecipeReader) ListOwner(_ context.Context, _ int64, _, _ string) ([]dto.RecipeSummaryDTO, error) {
	s.ownerCalls++
	bep := int64(1144)
	return []dto.RecipeSummaryDTO{
		{
			RecipeID:            2,
			Name:                "Nasi Ayam Geprek Sambal Rawit",
			Category:            "Makanan",
			IsActive:            true,
			SellingPriceIDR:     17500,
			HPPTotalIDR:         13565,
			YieldLossPenaltyIDR: 1785,
			MarginIDR:           3935,
			MarginPct:           22.49,
			TargetMarginPct:     30,
			MarginStatus:        StatusWaspada,
			BEPMonthlyUnits:     &bep,
		},
	}, nil
}

func (s *stubRecipeReader) ListStaff(_ context.Context, _ int64, _ string) ([]dto.StaffRecipeDTO, error) {
	s.staffCalls++
	return []dto.StaffRecipeDTO{
		{
			RecipeID:        2,
			RecipeName:      "Nasi Ayam Geprek Sambal Rawit",
			Category:        "Makanan",
			SellingPriceIDR: 17500,
			KitchenNotes:    "Goreng ayam tepung 170°C hingga keemasan.",
			KitchenItems: []dto.StaffKitchenItemDTO{
				{
					IngredientName:   "Dada Ayam Fillet",
					UsageQty:         120,
					RawQtyPerPortion: 150,
					BaseUnit:         "g",
				},
			},
		},
	}, nil
}

type stubIngredientReader struct{}

func (s *stubIngredientReader) List(_ context.Context, _ int64, _ string) ([]dto.IngredientDTO, error) {
	return []dto.IngredientDTO{
		{ID: 1, Name: "Dada Ayam Fillet", PurchaseUnit: "kg", CurrentPriceIDR: 48000, YieldPct: 80},
		{ID: 3, Name: "Cabai Rawit Merah", PurchaseUnit: "kg", CurrentPriceIDR: 60000, YieldPct: 85},
	}, nil
}

type stubSimulator struct {
	lastShocks []dto.ShockEntry
}

func (s *stubSimulator) SimulatePriceShock(_ context.Context, _ int64, req dto.PriceShockRequest) (*dto.PriceShockResponse, error) {
	s.lastShocks = req.Shocks
	bep := int64(6216)
	return &dto.PriceShockResponse{
		Summary: dto.SimulationSummaryDTO{
			TotalRecipes:             5,
			AffectedRecipes:          3,
			DegradedToCriticalOrLoss: 1,
			AvgBaseMarginPct:         29.35,
			AvgSimMarginPct:          19.08,
			DeltaAvgMarginPct:        -10.27,
			SimCatalogBEPUnits:       &bep,
		},
		Recipes: []dto.SimulatedRecipeDTO{
			{
				RecipeID:        2,
				RecipeName:      "Nasi Ayam Geprek Sambal Rawit",
				SellingPriceIDR: 17500,
				SimHPPIDR:       16776,
				SimMarginPct:    4.14,
				SimStatus:       StatusKritis,
				SimBEPUnits:     &bep,
				Recommendations: dto.RecommendationsDTO{
					NeedsAction: true,
					PriceOption: &dto.PriceOptionDTO{
						RecommendedPriceIDR: 24000,
						PriceIncreaseIDR:    6500,
						ResultingMarginIDR:  7224,
						ResultingMarginPct:  30.10,
					},
				},
			},
		},
	}, nil
}

func (s *stubSimulator) GetSensitivity(_ context.Context, _ int64, _ float64) ([]dto.SensitivityItemDTO, error) {
	return []dto.SensitivityItemDTO{
		{
			SensitivityRank:      1,
			IngredientID:         1,
			IngredientName:       "Dada Ayam Fillet",
			AffectedRecipesCount: 3,
			MarginErosionIDR:     2220,
			ImpactSharePct:       40.02,
		},
	}, nil
}

func TestParseShockIntentMultiIngredient(t *testing.T) {
	ings, _ := (&stubIngredientReader{}).List(context.Background(), 1, "")
	shocks := ParseShockIntent("kalau ayam naik 25% dan cabai +80%", ings)
	if len(shocks) != 2 {
		t.Fatalf("expected 2 shocks, got %d (%+v)", len(shocks), shocks)
	}
	if shocks[0].IngredientID != 1 || shocks[0].ShockPct != 25 {
		t.Errorf("unexpected first shock: %+v", shocks[0])
	}
	if shocks[1].IngredientID != 3 || shocks[1].ShockPct != 80 {
		t.Errorf("unexpected second shock: %+v", shocks[1])
	}
}

func TestCopilotStaffStrictRBACIsolation(t *testing.T) {
	recipes := &stubRecipeReader{}
	sim := &stubSimulator{}
	svc := NewCopilotService(recipes, &stubIngredientReader{}, sim, "", "")

	// Financial prompt must be blocked without touching owner recipes.
	res, err := svc.Ask(context.Background(), 1, model.RoleStaff, dto.CopilotRequest{
		Query: "Berapa HPP dan margin Nasi Ayam Geprek?",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if recipes.ownerCalls != 0 {
		t.Fatalf("SECURITY VIOLATION: staff prompt touched ListOwner (%d calls)", recipes.ownerCalls)
	}
	if !strings.Contains(strings.ToLower(res.Answer), "tidak memiliki akses") {
		t.Errorf("expected refusal message, got: %s", res.Answer)
	}

	// Kitchen scaling prompt must succeed using ListStaff only.
	res2, err := svc.Ask(context.Background(), 1, model.RoleStaff, dto.CopilotRequest{
		Query: "Takaran 10 porsi Nasi Ayam Geprek",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if recipes.ownerCalls != 0 || recipes.staffCalls != 1 {
		t.Fatalf("expected only ListStaff call, got owner=%d staff=%d", recipes.ownerCalls, recipes.staffCalls)
	}
	if !strings.Contains(res2.Answer, "10 porsi") {
		t.Errorf("expected batch 10 porsi in answer, got: %s", res2.Answer)
	}
}

func TestCopilotOwnerSimulationAction(t *testing.T) {
	recipes := &stubRecipeReader{}
	sim := &stubSimulator{}
	svc := NewCopilotService(recipes, &stubIngredientReader{}, sim, "", "")

	res, err := svc.Ask(context.Background(), 1, model.RoleOwner, dto.CopilotRequest{
		Query: "Simulasi ayam naik 25% dan cabai +80%",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(sim.lastShocks) != 2 {
		t.Fatalf("expected simulator called with 2 shocks, got %d", len(sim.lastShocks))
	}
	if res.Source != "local_analytics" {
		t.Errorf("expected local_analytics source without API key, got %s", res.Source)
	}
	if len(res.Actions) == 0 || !strings.Contains(res.Actions[0].Path, "/simulator?shocks=1:25,3:80") {
		t.Errorf("expected simulator deep-link action, got %+v", res.Actions)
	}
}

func TestEstimateYieldLocalBenchmarks(t *testing.T) {
	svc := NewCopilotService(&stubRecipeReader{}, &stubIngredientReader{}, &stubSimulator{}, "", "")
	res, err := svc.EstimateYield(context.Background(), dto.YieldEstimateRequest{
		IngredientName: "Udang Kupas Segar",
		PurchaseUnit:   "kg",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.SuggestedYieldPct != 65 {
		t.Errorf("expected 65%% yield for udang, got %.1f%%", res.SuggestedYieldPct)
	}
}
