package service

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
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
	svc := NewCopilotService(recipes, &stubIngredientReader{}, sim, CopilotAIConfig{})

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
	svc := NewCopilotService(recipes, &stubIngredientReader{}, sim, CopilotAIConfig{})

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
	svc := NewCopilotService(&stubRecipeReader{}, &stubIngredientReader{}, &stubSimulator{}, CopilotAIConfig{})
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

func TestCopilotDualProviderFailoverGeminiToGroq(t *testing.T) {
	geminiHits := 0
	geminiSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		geminiHits++
		if r.Header.Get("x-goog-api-key") != "test-gemini-key" {
			t.Errorf("missing x-goog-api-key header")
		}
		w.WriteHeader(http.StatusTooManyRequests)
	}))
	defer geminiSrv.Close()

	groqHits := 0
	groqSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		groqHits++
		if r.Header.Get("Authorization") != "Bearer test-groq-key" {
			t.Errorf("missing Bearer auth header on groq request")
		}
		var reqBody map[string]any
		if err := json.NewDecoder(r.Body).Decode(&reqBody); err != nil {
			t.Errorf("invalid groq json request: %v", err)
		}
		if reqBody["reasoning_effort"] != "low" {
			t.Errorf("expected reasoning_effort=low for gpt-oss model, got %v", reqBody["reasoning_effort"])
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"{\"answer\":\"Margin ayam geprek perlu dinaikkan ke Rp19.500.\",\"bullets\":[\"Naikkan harga ke Rp19.500\",\"Bundling Es Kopi Susu\"],\"mood\":\"alert\"}"}}]}`))
	}))
	defer groqSrv.Close()

	svc := NewCopilotService(&stubRecipeReader{}, &stubIngredientReader{}, &stubSimulator{}, CopilotAIConfig{
		PrimaryProvider: "gemini",
		GeminiAPIKey:    "test-gemini-key",
		GeminiModel:     "gemini-3.5-flash-lite",
		GeminiURL:       geminiSrv.URL,
		GroqAPIKey:      "test-groq-key",
		GroqModel:       "openai/gpt-oss-120b",
		GroqBaseURL:     groqSrv.URL,
	})

	if got := svc.ProviderSummary(); got != "gemini:gemini-3.5-flash-lite -> groq:openai/gpt-oss-120b -> local_analytics" {
		t.Errorf("unexpected provider summary: %s", got)
	}

	res, err := svc.Ask(context.Background(), 1, model.RoleOwner, dto.CopilotRequest{
		Query: "Strategi menaikkan margin Ayam Geprek",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if geminiHits != 1 || groqHits != 1 {
		t.Fatalf("expected 1 gemini hit and 1 groq failover hit, got gemini=%d groq=%d", geminiHits, groqHits)
	}
	if res.Source != "groq" || res.Model != "openai/gpt-oss-120b" {
		t.Errorf("expected groq failover source, got source=%s model=%s", res.Source, res.Model)
	}
	if !strings.Contains(res.Answer, "Rp19.500") {
		t.Errorf("expected groq answer preserved, got: %s", res.Answer)
	}
}

func TestCopilotGroqPrimaryAndLocalFallback(t *testing.T) {
	groqSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	defer groqSrv.Close()

	geminiSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"candidates":[{"content":{"parts":[{"text":"{\"suggested_yield_pct\":78,\"range_label\":\"75% - 82%\",\"reason\":\"Susut tulang dan air saat pemasakan.\"}"}]}}]}`))
	}))
	defer geminiSrv.Close()

	svc := NewCopilotService(&stubRecipeReader{}, &stubIngredientReader{}, &stubSimulator{}, CopilotAIConfig{
		PrimaryProvider: "groq",
		GeminiAPIKey:    "test-gemini-key",
		GeminiModel:     "gemini-3.5-flash-lite",
		GeminiURL:       geminiSrv.URL,
		GroqAPIKey:      "test-groq-key",
		GroqModel:       "openai/gpt-oss-20b",
		GroqBaseURL:     groqSrv.URL,
	})

	est, err := svc.EstimateYield(context.Background(), dto.YieldEstimateRequest{
		IngredientName: "Ikan Salmon Fillet",
		PurchaseUnit:   "kg",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if est.Source != "gemini" || est.Model != "gemini-3.5-flash-lite" || est.SuggestedYieldPct != 78 {
		t.Errorf("expected gemini failover for yield estimate, got %+v", est)
	}

	// Verify deterministic fallback when both external providers are down.
	downSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer downSrv.Close()

	svcDown := NewCopilotService(&stubRecipeReader{}, &stubIngredientReader{}, &stubSimulator{}, CopilotAIConfig{
		GeminiAPIKey: "k1",
		GeminiURL:    downSrv.URL,
		GroqAPIKey:   "k2",
		GroqBaseURL:  downSrv.URL,
	})
	res, err := svcDown.Ask(context.Background(), 1, model.RoleOwner, dto.CopilotRequest{
		Query: "Menu mana yang paling rawan rugi?",
	})
	if err != nil {
		t.Fatalf("unexpected error on full outage: %v", err)
	}
	if res.Source != "local_analytics" {
		t.Errorf("expected local_analytics fallback when both providers fail, got %s", res.Source)
	}
}
