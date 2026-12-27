package service

import (
	"testing"

	"github.com/shopspring/decimal"
)

func d(s string) decimal.Decimal { return decimal.RequireFromString(s) }

func TestEvaluateRecipe_FourVerifiedScenarios(t *testing.T) {
	const fixedCost int64 = 4500000

	tests := []struct {
		name            string
		sellingPrice    int64
		packaging       int64
		overhead        int64
		targetMargin    decimal.Decimal
		lines           []BOMLineInput
		wantIngEPIDR    int64
		wantHPP         int64
		wantMarginIDR   int64
		wantMarginPct   string
		wantStatus      string
		wantBEP         *int64
		wantBEPInf      bool
		wantNeedsAction bool
		wantRecPrice    int64
		wantRecMargin   float64
		wantGramFeas    bool
		wantGramNewQty  float64
	}{
		{
			name:         "Scenario 1: Es Kopi Susu Gula Aren 250ml (SEHAT)",
			sellingPrice: 18000, packaging: 1500, overhead: 800, targetMargin: d("45"),
			lines: []BOMLineInput{
				{IngredientID: 5, IngredientName: "Biji Kopi Espresso", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 180000, YieldPct: d("95"), UsageQty: d("18"), ShockPct: d("0")},
				{IngredientID: 6, IngredientName: "Susu UHT Full Cream", PurchaseUnit: "L", PurchaseQty: d("1"), CurrentPriceIDR: 21000, YieldPct: d("98"), UsageQty: d("120"), ShockPct: d("0")},
				{IngredientID: 7, IngredientName: "Sirup Gula Aren", PurchaseUnit: "L", PurchaseQty: d("1"), CurrentPriceIDR: 36000, YieldPct: d("96"), UsageQty: d("25"), ShockPct: d("0")},
			},
			wantIngEPIDR: 6919, wantHPP: 9219, wantMarginIDR: 8781,
			wantMarginPct: "48.78", wantStatus: StatusSehat,
			wantBEP: ptrInt64(513), wantBEPInf: false, wantNeedsAction: false,
		},
		{
			name:         "Scenario 2: Nasi Ayam Geprek Sambal Rawit (WASPADA)",
			sellingPrice: 17500, packaging: 1200, overhead: 1000, targetMargin: d("30"),
			lines: []BOMLineInput{
				{IngredientID: 1, IngredientName: "Dada Ayam Fillet", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 48000, YieldPct: d("80"), UsageQty: d("120"), ShockPct: d("0")},
				{IngredientID: 2, IngredientName: "Beras Pandan Wangi", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 16000, YieldPct: d("100"), UsageQty: d("100"), ShockPct: d("0")},
				{IngredientID: 3, IngredientName: "Cabai Rawit Merah", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 60000, YieldPct: d("85"), UsageQty: d("25"), ShockPct: d("0")},
				{IngredientID: 4, IngredientName: "Minyak Goreng Sawit", PurchaseUnit: "L", PurchaseQty: d("1"), CurrentPriceIDR: 18000, YieldPct: d("90"), UsageQty: d("40"), ShockPct: d("0")},
			},
			wantIngEPIDR: 11365, wantHPP: 13565, wantMarginIDR: 3935,
			wantMarginPct: "22.49", wantStatus: StatusWaspada,
			wantBEP: ptrInt64(1144), wantBEPInf: false, wantNeedsAction: true,
			wantRecPrice: 19500, wantRecMargin: 30.44,
			wantGramFeas: true, wantGramNewQty: 98,
		},
		{
			name:         "Scenario 3: Paket Hemat Geprek + Telur Promo (RUGI & BEP Infinite)",
			sellingPrice: 17000, packaging: 1500, overhead: 1200, targetMargin: d("30"),
			lines: []BOMLineInput{
				{IngredientID: 1, IngredientName: "Dada Ayam Fillet", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 48000, YieldPct: d("80"), UsageQty: d("150"), ShockPct: d("0")},
				{IngredientID: 2, IngredientName: "Beras Pandan Wangi", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 16000, YieldPct: d("100"), UsageQty: d("120"), ShockPct: d("0")},
				{IngredientID: 3, IngredientName: "Cabai Rawit Merah", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 60000, YieldPct: d("85"), UsageQty: d("30"), ShockPct: d("0")},
				{IngredientID: 4, IngredientName: "Minyak Goreng Sawit", PurchaseUnit: "L", PurchaseQty: d("1"), CurrentPriceIDR: 18000, YieldPct: d("90"), UsageQty: d("50"), ShockPct: d("0")},
				{IngredientID: 8, IngredientName: "Telur Ayam Negeri", PurchaseUnit: "pcs", PurchaseQty: d("1"), CurrentPriceIDR: 2200, YieldPct: d("100"), UsageQty: d("1"), ShockPct: d("0")},
			},
			wantIngEPIDR: 16238, wantHPP: 18938, wantMarginIDR: -1938,
			wantMarginPct: "-11.40", wantStatus: StatusRugi,
			wantBEP: nil, wantBEPInf: true, wantNeedsAction: true,
			wantRecPrice: 27500, wantRecMargin: 31.13,
			wantGramFeas: false, wantGramNewQty: 32,
		},
		{
			name:         "Scenario 4: Price-Shock Ayam +25% & Cabai +80% (KRITIS)",
			sellingPrice: 17500, packaging: 1200, overhead: 1000, targetMargin: d("30"),
			lines: []BOMLineInput{
				{IngredientID: 1, IngredientName: "Dada Ayam Fillet", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 48000, YieldPct: d("80"), UsageQty: d("120"), ShockPct: d("25")},
				{IngredientID: 2, IngredientName: "Beras Pandan Wangi", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 16000, YieldPct: d("100"), UsageQty: d("100"), ShockPct: d("0")},
				{IngredientID: 3, IngredientName: "Cabai Rawit Merah", PurchaseUnit: "kg", PurchaseQty: d("1"), CurrentPriceIDR: 60000, YieldPct: d("85"), UsageQty: d("25"), ShockPct: d("80")},
				{IngredientID: 4, IngredientName: "Minyak Goreng Sawit", PurchaseUnit: "L", PurchaseQty: d("1"), CurrentPriceIDR: 18000, YieldPct: d("90"), UsageQty: d("40"), ShockPct: d("0")},
			},
			wantIngEPIDR: 14576, wantHPP: 16776, wantMarginIDR: 724,
			wantMarginPct: "4.14", wantStatus: StatusKritis,
			wantBEP: ptrInt64(6216), wantBEPInf: false, wantNeedsAction: true,
			wantRecPrice: 24000, wantRecMargin: 30.10,
			wantGramFeas: false, wantGramNewQty: 59,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := EvaluateRecipe(tc.sellingPrice, tc.packaging, tc.overhead, tc.targetMargin, fixedCost, tc.lines)
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if got.IngredientCostEPIDR != tc.wantIngEPIDR {
				t.Errorf("IngredientCostEPIDR = %d, want %d", got.IngredientCostEPIDR, tc.wantIngEPIDR)
			}
			if got.HPPTotalIDR != tc.wantHPP {
				t.Errorf("HPPTotalIDR = %d, want %d", got.HPPTotalIDR, tc.wantHPP)
			}
			if got.MarginIDR != tc.wantMarginIDR {
				t.Errorf("MarginIDR = %d, want %d", got.MarginIDR, tc.wantMarginIDR)
			}
			if got.MarginPct.StringFixed(2) != tc.wantMarginPct {
				t.Errorf("MarginPct = %s, want %s", got.MarginPct.StringFixed(2), tc.wantMarginPct)
			}
			if got.MarginStatus != tc.wantStatus {
				t.Errorf("MarginStatus = %s, want %s", got.MarginStatus, tc.wantStatus)
			}
			if got.BEPInfinite != tc.wantBEPInf {
				t.Errorf("BEPInfinite = %v, want %v", got.BEPInfinite, tc.wantBEPInf)
			}
			if tc.wantBEP == nil && got.BEPMonthlyUnits != nil {
				t.Errorf("BEPMonthlyUnits = %d, want nil", *got.BEPMonthlyUnits)
			}
			if tc.wantBEP != nil {
				if got.BEPMonthlyUnits == nil || *got.BEPMonthlyUnits != *tc.wantBEP {
					t.Errorf("BEPMonthlyUnits = %v, want %d", got.BEPMonthlyUnits, *tc.wantBEP)
				}
			}
			if got.Recommendations.NeedsAction != tc.wantNeedsAction {
				t.Fatalf("NeedsAction = %v, want %v", got.Recommendations.NeedsAction, tc.wantNeedsAction)
			}
			if tc.wantNeedsAction {
				if got.Recommendations.PriceOption == nil {
					t.Fatal("expected PriceOption, got nil")
				}
				if got.Recommendations.PriceOption.RecommendedPriceIDR != tc.wantRecPrice {
					t.Errorf("RecommendedPriceIDR = %d, want %d", got.Recommendations.PriceOption.RecommendedPriceIDR, tc.wantRecPrice)
				}
				if got.Recommendations.PriceOption.ResultingMarginPct != tc.wantRecMargin {
					t.Errorf("ResultingMarginPct = %.2f, want %.2f", got.Recommendations.PriceOption.ResultingMarginPct, tc.wantRecMargin)
				}
				if got.Recommendations.GramasiOption == nil {
					t.Fatal("expected GramasiOption, got nil")
				}
				if got.Recommendations.GramasiOption.Feasible != tc.wantGramFeas {
					t.Errorf("GramasiOption.Feasible = %v, want %v", got.Recommendations.GramasiOption.Feasible, tc.wantGramFeas)
				}
				if got.Recommendations.GramasiOption.RecommendedUsageQty != tc.wantGramNewQty {
					t.Errorf("GramasiOption.RecommendedUsageQty = %.0f, want %.0f", got.Recommendations.GramasiOption.RecommendedUsageQty, tc.wantGramNewQty)
				}
			}
		})
	}
}

func TestPricingEdgeCases(t *testing.T) {
	t.Run("invalid yield bounds rejected", func(t *testing.T) {
		if _, err := CalcEffectiveUnitCost(10000, "kg", d("1"), d("0"), d("0")); err == nil {
			t.Error("expected error for yield_pct = 0")
		}
		if _, err := CalcEffectiveUnitCost(10000, "kg", d("1"), d("100.01"), d("0")); err == nil {
			t.Error("expected error for yield_pct > 100")
		}
		if _, err := CalcEffectiveUnitCost(10000, "kg", d("1"), d("-5"), d("0")); err == nil {
			t.Error("expected error for negative yield_pct")
		}
	})

	t.Run("yield_pct = 1% extreme scaling works without overflow", func(t *testing.T) {
		c, err := CalcEffectiveUnitCost(100000, "kg", d("1"), d("1"), d("0"))
		if err != nil {
			t.Fatalf("unexpected err: %v", err)
		}
		// 100000 / (1000 * 0.01) = 10000 per gram
		if !c.Equal(d("10000")) {
			t.Errorf("got %s, want 10000", c)
		}
	})

	t.Run("ceiling Rp500 exact boundary vs +Rp0.01", func(t *testing.T) {
		// HPP 9800, target 30% -> raw = 9800 / 0.7 = 14000.00 -> exact Rp14.000
		pExact, err := CalcRecommendedPriceIDR(9800, d("30"))
		if err != nil || pExact != 14000 {
			t.Errorf("exact boundary: got (%d, %v), want (14000, nil)", pExact, err)
		}
		// HPP 9801, target 30% -> raw = 14001.428... -> ceil to Rp14.500
		pOver, err := CalcRecommendedPriceIDR(9801, d("30"))
		if err != nil || pOver != 14500 {
			t.Errorf("over boundary: got (%d, %v), want (14500, nil)", pOver, err)
		}
	})

	t.Run("float64 half-up drift eliminated (Susu UHT 10ml +15% = 241.50 -> 242)", func(t *testing.T) {
		epUnit, err := CalcEffectiveUnitCost(21000, "L", d("1"), d("100"), d("15"))
		if err != nil {
			t.Fatalf("unexpected err: %v", err)
		}
		got := epUnit.Mul(d("10")).Round(0).IntPart()
		if got != 242 {
			t.Errorf("half away from zero = %d, want 242", got)
		}
	})

	t.Run("pcs dominant ingredient marks Option B infeasible", func(t *testing.T) {
		recs := CalcRecommendations(5000, 500, 500, d("4400"), d("30"), &DominantIngredient{
			IngredientID:   8,
			IngredientName: "Telur Ayam Negeri",
			BaseUnit:       "pcs",
			UsageQty:       d("2"),
			SimUnitCost:    d("2200"),
		})
		if recs.GramasiOption == nil || recs.GramasiOption.Feasible {
			t.Errorf("expected pcs dominant ingredient to be infeasible")
		}
	})

	t.Run("shock out of bounds rejected", func(t *testing.T) {
		if _, err := CalcEffectiveUnitCost(10000, "kg", d("1"), d("100"), d("-100")); err == nil {
			t.Error("expected error for shock_pct = -100")
		}
		if _, err := CalcEffectiveUnitCost(10000, "kg", d("1"), d("100"), d("501")); err == nil {
			t.Error("expected error for shock_pct = 501")
		}
	})
}

func ptrInt64(v int64) *int64 { return &v }
