package service

import (
	"context"

	"github.com/shopspring/decimal"

	"takarmargin/internal/dto"
	"takarmargin/internal/repository"
)

// SimulatorService runs What-If multi-ingredient price-shock evaluations and
// ingredient margin-sensitivity analytics.
type SimulatorService struct {
	repo *repository.AnalyticsRepository
}

// NewSimulatorService constructs a SimulatorService.
func NewSimulatorService(repo *repository.AnalyticsRepository) *SimulatorService {
	return &SimulatorService{repo: repo}
}

// SimulatePriceShock validates shock bounds, runs the 1-round-trip SQL CTE,
// and attaches deterministic Go status labels plus Option A & B recommendations.
func (s *SimulatorService) SimulatePriceShock(ctx context.Context, workspaceID int64, req dto.PriceShockRequest) (*dto.PriceShockResponse, error) {
	if len(req.Shocks) > 100 {
		return nil, newValidationError("maksimal 100 bahan dalam satu simulasi price-shock")
	}
	seen := make(map[int64]struct{}, len(req.Shocks))
	cleanShocks := make([]dto.ShockEntry, 0, len(req.Shocks))
	for _, sh := range req.Shocks {
		if sh.IngredientID <= 0 {
			return nil, newValidationError("ingredient_id shock tidak valid")
		}
		if _, dup := seen[sh.IngredientID]; dup {
			return nil, ErrDuplicateIngredient
		}
		seen[sh.IngredientID] = struct{}{}

		if !isFiniteFloat(sh.ShockPct) {
			return nil, ErrInvalidShockRange
		}
		sp := decimal.NewFromFloat(sh.ShockPct)
		if sp.LessThan(decMinShock) || sp.GreaterThan(decMaxShock) {
			return nil, ErrInvalidShockRange
		}
		cleanShocks = append(cleanShocks, sh)
	}

	rows, err := s.repo.SimulatePriceShock(ctx, workspaceID, cleanShocks)
	if err != nil {
		return nil, err
	}

	recipesOut := make([]dto.SimulatedRecipeDTO, 0, len(rows))
	var (
		affectedCount      int
		degradedCount      int
		sumBaseMarginPct   = decZero
		sumSimMarginPct    = decZero
		totalBaseMarginIDR int64
		totalSimMarginIDR  int64
		monthlyFixedCost   int64
	)

	for _, r := range rows {
		monthlyFixedCost = r.MonthlyFixedCostIDR
		baseStatus := ClassifyMarginStatus(r.BaseMarginPct)
		simStatus := ClassifyMarginStatus(r.SimMarginPct)
		deltaPct := r.SimMarginPct.Sub(r.BaseMarginPct).Round(2)

		if r.DeltaHPPIDR != 0 {
			affectedCount++
		}
		if (simStatus == StatusKritis || simStatus == StatusRugi) &&
			(baseStatus == StatusSehat || baseStatus == StatusWaspada) {
			degradedCount++
		}

		sumBaseMarginPct = sumBaseMarginPct.Add(r.BaseMarginPct)
		sumSimMarginPct = sumSimMarginPct.Add(r.SimMarginPct)
		totalBaseMarginIDR += r.BaseMarginIDR
		totalSimMarginIDR += r.SimMarginIDR

		var deltaBEP *int64
		if r.BaseBEPUnits != nil && r.SimBEPUnits != nil {
			dVal := *r.SimBEPUnits - *r.BaseBEPUnits
			deltaBEP = &dVal
		}

		var dom *DominantIngredient
		if r.DomIngredientID != nil {
			dom = &DominantIngredient{
				IngredientID:   *r.DomIngredientID,
				IngredientName: r.DomIngredientName,
				BaseUnit:       r.DomBaseUnit,
				UsageQty:       r.DomUsageQty,
				SimUnitCost:    r.DomSimUnitCost,
			}
		}

		recs := CalcRecommendations(
			r.SellingPriceIDR,
			r.PackagingCostIDR,
			r.OverheadCostIDR,
			r.SimIngExact,
			r.TargetMarginPct,
			dom,
		)

		recipesOut = append(recipesOut, dto.SimulatedRecipeDTO{
			RecipeID:         r.RecipeID,
			RecipeName:       r.RecipeName,
			Category:         r.Category,
			SellingPriceIDR:  r.SellingPriceIDR,
			PackagingCostIDR: r.PackagingCostIDR,
			OverheadCostIDR:  r.OverheadCostIDR,
			TargetMarginPct:  r.TargetMarginPct.Round(2).InexactFloat64(),
			BaseHPPIDR:       r.BaseHPPIDR,
			SimHPPIDR:        r.SimHPPIDR,
			DeltaHPPIDR:      r.DeltaHPPIDR,
			BaseMarginIDR:    r.BaseMarginIDR,
			SimMarginIDR:     r.SimMarginIDR,
			DeltaMarginIDR:   r.DeltaMarginIDR,
			BaseMarginPct:    r.BaseMarginPct.Round(2).InexactFloat64(),
			SimMarginPct:     r.SimMarginPct.Round(2).InexactFloat64(),
			DeltaMarginPct:   deltaPct.InexactFloat64(),
			BaseStatus:       baseStatus,
			SimStatus:        simStatus,
			BaseBEPUnits:     r.BaseBEPUnits,
			SimBEPUnits:      r.SimBEPUnits,
			DeltaBEPUnits:    deltaBEP,
			BEPInfinite:      r.SimBEPUnits == nil,
			Recommendations:  recs,
		})
	}

	summary := dto.SimulationSummaryDTO{
		TotalRecipes:             len(rows),
		AffectedRecipes:          affectedCount,
		DegradedToCriticalOrLoss: degradedCount,
		TotalBaseMarginIDR:       totalBaseMarginIDR,
		TotalSimMarginIDR:        totalSimMarginIDR,
		MonthlyFixedCostIDR:      monthlyFixedCost,
	}

	if len(rows) > 0 {
		n := decimal.NewFromInt(int64(len(rows)))
		avgBase := sumBaseMarginPct.DivRound(n, 2)
		avgSim := sumSimMarginPct.DivRound(n, 2)
		summary.AvgBaseMarginPct = avgBase.InexactFloat64()
		summary.AvgSimMarginPct = avgSim.InexactFloat64()
		summary.DeltaAvgMarginPct = avgSim.Sub(avgBase).Round(2).InexactFloat64()

		// Catalog-level average BEP based on mean contribution margin across active menus.
		avgBaseMarginUnit := totalBaseMarginIDR / int64(len(rows))
		avgSimMarginUnit := totalSimMarginIDR / int64(len(rows))
		summary.BaseCatalogBEPUnits, _ = CalcBEPMonthlyUnits(monthlyFixedCost, avgBaseMarginUnit)
		summary.SimCatalogBEPUnits, _ = CalcBEPMonthlyUnits(monthlyFixedCost, avgSimMarginUnit)
	}

	return &dto.PriceShockResponse{
		Summary: summary,
		Recipes: recipesOut,
	}, nil
}

// GetSensitivity returns ingredients ranked by total catalog margin erosion for +shockPct.
func (s *SimulatorService) GetSensitivity(ctx context.Context, workspaceID int64, shockPct float64) ([]dto.SensitivityItemDTO, error) {
	if !isFiniteFloat(shockPct) || shockPct <= 0 || shockPct > 500 {
		return nil, newValidationError("shock_pct untuk analitik sensitivitas harus di antara > 0 hingga 500")
	}
	return s.repo.GetIngredientSensitivity(ctx, workspaceID, shockPct)
}
