package service

import (
	"context"
	"errors"
	"strings"

	"github.com/shopspring/decimal"

	"takarmargin/internal/dto"
	"takarmargin/internal/repository"
)

// ErrDuplicateIngredient flags duplicate ingredient_id entries in a recipe BOM or shock payload.
var ErrDuplicateIngredient = errors.New("terdapat bahan baku duplikat dalam daftar")

// RecipeService manages BOM validation, detailed AP/EP breakdowns, and STAFF views.
type RecipeService struct {
	repo *repository.RecipeRepository
}

// NewRecipeService constructs a RecipeService.
func NewRecipeService(repo *repository.RecipeRepository) *RecipeService {
	return &RecipeService{repo: repo}
}

// ListOwner returns single-CTE evaluated recipe summaries for OWNER dashboards.
func (s *RecipeService) ListOwner(ctx context.Context, workspaceID int64, statusFilter, search string) ([]dto.RecipeSummaryDTO, error) {
	return s.repo.ListOwnerSummaries(ctx, workspaceID, statusFilter, search)
}

// GetOwnerDetail returns full recipe economics, per-line yield penalties, and recommendations.
func (s *RecipeService) GetOwnerDetail(ctx context.Context, workspaceID, recipeID int64) (*dto.RecipeDetailDTO, error) {
	raw, err := s.repo.GetDetailRaw(ctx, workspaceID, recipeID)
	if err != nil {
		return nil, err
	}

	bomInputs := make([]BOMLineInput, 0, len(raw.Items))
	itemDTOs := make([]dto.RecipeItemDetailDTO, 0, len(raw.Items))

	for _, it := range raw.Items {
		baseUnit, _, err := BaseUnitAndFactor(it.PurchaseUnit)
		if err != nil {
			return nil, err
		}
		apUnit, err := CalcAPUnitCost(it.CurrentPriceIDR, it.PurchaseUnit, it.PurchaseQty)
		if err != nil {
			return nil, err
		}
		epUnit, err := CalcEffectiveUnitCost(it.CurrentPriceIDR, it.PurchaseUnit, it.PurchaseQty, it.YieldPct, decZero)
		if err != nil {
			return nil, err
		}
		lineAP := it.UsageQty.Mul(apUnit).Round(0).IntPart()
		lineEP := it.UsageQty.Mul(epUnit).Round(0).IntPart()

		itemDTOs = append(itemDTOs, dto.RecipeItemDetailDTO{
			ID:                   it.ID,
			IngredientID:         it.IngredientID,
			IngredientName:       it.IngredientName,
			PurchaseUnit:         it.PurchaseUnit,
			BaseUnit:             baseUnit,
			UsageQty:             it.UsageQty.Round(3).InexactFloat64(),
			YieldPct:             it.YieldPct.Round(2).InexactFloat64(),
			APUnitCostIDR:        apUnit.Round(4).InexactFloat64(),
			EffectiveUnitCostIDR: epUnit.Round(4).InexactFloat64(),
			LineAPCostIDR:        lineAP,
			LineEPCostIDR:        lineEP,
			LineYieldPenaltyIDR:  lineEP - lineAP,
			PrepNote:             it.PrepNote,
		})

		bomInputs = append(bomInputs, BOMLineInput{
			IngredientID:    it.IngredientID,
			IngredientName:  it.IngredientName,
			PurchaseUnit:    it.PurchaseUnit,
			PurchaseQty:     it.PurchaseQty,
			CurrentPriceIDR: it.CurrentPriceIDR,
			YieldPct:        it.YieldPct,
			UsageQty:        it.UsageQty,
			ShockPct:        decZero,
		})
	}

	eval, err := EvaluateRecipe(
		raw.SellingPriceIDR,
		raw.PackagingCostIDR,
		raw.OverheadCostIDR,
		raw.TargetMarginPct,
		raw.MonthlyFixedCostIDR,
		bomInputs,
	)
	if err != nil {
		return nil, err
	}

	return &dto.RecipeDetailDTO{
		RecipeSummaryDTO: dto.RecipeSummaryDTO{
			RecipeID:            raw.RecipeID,
			Name:                raw.Name,
			Category:            raw.Category,
			IsActive:            raw.IsActive,
			ItemCount:           len(raw.Items),
			SellingPriceIDR:     raw.SellingPriceIDR,
			IngredientCostAPIDR: eval.IngredientCostAPIDR,
			IngredientCostIDR:   eval.IngredientCostEPIDR,
			YieldLossPenaltyIDR: eval.YieldLossPenaltyIDR,
			PackagingCostIDR:    raw.PackagingCostIDR,
			OverheadCostIDR:     raw.OverheadCostIDR,
			HPPTotalIDR:         eval.HPPTotalIDR,
			MarginIDR:           eval.MarginIDR,
			MarginPct:           eval.MarginPct.InexactFloat64(),
			TargetMarginPct:     raw.TargetMarginPct.Round(2).InexactFloat64(),
			MarginStatus:        eval.MarginStatus,
			BEPMonthlyUnits:     eval.BEPMonthlyUnits,
			BEPInfinite:         eval.BEPInfinite,
			KitchenNotes:        raw.KitchenNotes,
		},
		Items:           itemDTOs,
		Recommendations: eval.Recommendations,
	}, nil
}

// Create validates a new BOM recipe, stores it atomically, and returns evaluated metrics.
func (s *RecipeService) Create(ctx context.Context, workspaceID int64, req dto.UpsertRecipeRequest) (*dto.RecipeDetailDTO, error) {
	if err := validateUpsertRecipe(req); err != nil {
		return nil, err
	}
	recipeID, err := s.repo.CreateWithItems(ctx, workspaceID, req)
	if err != nil {
		return nil, err
	}
	return s.GetOwnerDetail(ctx, workspaceID, recipeID)
}

// Update validates and replaces a recipe and its BOM items atomically.
func (s *RecipeService) Update(ctx context.Context, workspaceID, recipeID int64, req dto.UpsertRecipeRequest) (*dto.RecipeDetailDTO, error) {
	if err := validateUpsertRecipe(req); err != nil {
		return nil, err
	}
	if err := s.repo.UpdateWithItems(ctx, workspaceID, recipeID, req); err != nil {
		return nil, err
	}
	return s.GetOwnerDetail(ctx, workspaceID, recipeID)
}

// PatchSellingPrice applies a single price update (e.g., from Simulator Option A CTA).
func (s *RecipeService) PatchSellingPrice(ctx context.Context, workspaceID, recipeID, sellingPriceIDR int64) (*dto.RecipeDetailDTO, error) {
	if sellingPriceIDR <= 0 || sellingPriceIDR > maxAmountIDR {
		return nil, ErrInvalidAmount
	}
	if err := s.repo.PatchSellingPrice(ctx, workspaceID, recipeID, sellingPriceIDR); err != nil {
		return nil, err
	}
	return s.GetOwnerDetail(ctx, workspaceID, recipeID)
}

// Delete removes one recipe scoped to workspaceID.
func (s *RecipeService) Delete(ctx context.Context, workspaceID, recipeID int64) error {
	return s.repo.Delete(ctx, workspaceID, recipeID)
}

// ListStaff returns strictly non-financial kitchen recipes for STAFF batch scaling.
func (s *RecipeService) ListStaff(ctx context.Context, workspaceID int64, category string) ([]dto.StaffRecipeDTO, error) {
	return s.repo.ListStaffRecipes(ctx, workspaceID, category)
}

func validateUpsertRecipe(req dto.UpsertRecipeRequest) error {
	name := strings.TrimSpace(req.Name)
	if name == "" || len([]rune(name)) > 120 {
		return newValidationError("nama menu wajib diisi (maksimal 120 karakter)")
	}
	if len([]rune(strings.TrimSpace(req.Category))) > 60 {
		return newValidationError("kategori menu maksimal 60 karakter")
	}
	if len([]rune(strings.TrimSpace(req.KitchenNotes))) > 2000 {
		return newValidationError("catatan dapur maksimal 2000 karakter")
	}
	if req.SellingPriceIDR <= 0 || req.SellingPriceIDR > maxAmountIDR {
		return ErrInvalidAmount
	}
	if req.PackagingCostIDR < 0 || req.PackagingCostIDR > maxAmountIDR ||
		req.OverheadCostIDR < 0 || req.OverheadCostIDR > maxAmountIDR {
		return newValidationError("biaya kemasan dan overhead tidak boleh negatif")
	}
	if !isFiniteFloat(req.TargetMarginPct) {
		return ErrInvalidTargetMargin
	}
	target := decimal.NewFromFloat(req.TargetMarginPct)
	if target.LessThan(decOne) || target.GreaterThan(decNinety) {
		return ErrInvalidTargetMargin
	}
	if len(req.Items) == 0 {
		return newValidationError("tambahkan minimal 1 bahan baku agar HPP resep dapat dihitung")
	}
	if len(req.Items) > 100 {
		return newValidationError("maksimal 100 baris bahan per resep")
	}

	seen := make(map[int64]struct{}, len(req.Items))
	for _, it := range req.Items {
		if it.IngredientID <= 0 || !isFiniteFloat(it.UsageQty) || it.UsageQty <= 0 || it.UsageQty > maxQuantityVal {
			return newValidationError("setiap baris bahan wajib memiliki ID valid dan takaran lebih dari 0")
		}
		if len([]rune(strings.TrimSpace(it.PrepNote))) > 160 {
			return newValidationError("catatan persiapan bahan maksimal 160 karakter")
		}
		if _, dup := seen[it.IngredientID]; dup {
			return ErrDuplicateIngredient
		}
		seen[it.IngredientID] = struct{}{}
	}
	return nil
}
