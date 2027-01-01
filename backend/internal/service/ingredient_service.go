package service

import (
	"context"
	"math"
	"strings"

	"github.com/shopspring/decimal"

	"takarmargin/internal/dto"
	"takarmargin/internal/model"
	"takarmargin/internal/repository"
)

const (
	maxAmountIDR   int64   = 1_000_000_000_000
	maxQuantityVal float64 = 100_000
)

func isFiniteFloat(v float64) bool {
	return !math.IsNaN(v) && !math.IsInf(v, 0)
}

// IngredientService validates culinary master ingredients and computes AP/EP metrics.
type IngredientService struct {
	repo       *repository.IngredientRepository
	ledgerRepo *repository.LedgerRepository
}

// NewIngredientService constructs an IngredientService.
func NewIngredientService(repo *repository.IngredientRepository, ledgerRepo *repository.LedgerRepository) *IngredientService {
	return &IngredientService{repo: repo, ledgerRepo: ledgerRepo}
}

// List returns all ingredients for workspaceID enriched with effective EP unit cost.
func (s *IngredientService) List(ctx context.Context, workspaceID int64, search string) ([]dto.IngredientDTO, error) {
	rows, err := s.repo.List(ctx, workspaceID, search)
	if err != nil {
		return nil, err
	}
	out := make([]dto.IngredientDTO, 0, len(rows))
	for _, row := range rows {
		dItem, err := toIngredientDTO(row)
		if err != nil {
			return nil, err
		}
		out = append(out, dItem)
	}
	return out, nil
}

// Create validates and inserts a new ingredient alongside its initial Price Ledger log.
func (s *IngredientService) Create(ctx context.Context, workspaceID, userID int64, req dto.CreateIngredientRequest) (*dto.IngredientDTO, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" || len([]rune(name)) > 120 {
		return nil, newValidationError("nama bahan wajib diisi (maksimal 120 karakter)")
	}
	if len([]rune(strings.TrimSpace(req.Note))) > 255 {
		return nil, newValidationError("catatan bahan maksimal 255 karakter")
	}
	if _, _, err := BaseUnitAndFactor(req.PurchaseUnit); err != nil {
		return nil, err
	}
	if req.CurrentPriceIDR <= 0 || req.CurrentPriceIDR > maxAmountIDR {
		return nil, ErrInvalidAmount
	}
	if !isFiniteFloat(req.PurchaseQty) || req.PurchaseQty <= 0 || req.PurchaseQty > maxQuantityVal {
		return nil, ErrInvalidAmount
	}
	qty := decimal.NewFromFloat(req.PurchaseQty)
	if !isFiniteFloat(req.YieldPct) {
		return nil, ErrInvalidYield
	}
	yield := decimal.NewFromFloat(req.YieldPct)
	if !yield.GreaterThan(decZero) || yield.GreaterThan(decHundred) {
		return nil, ErrInvalidYield
	}

	created, err := s.repo.CreateWithInitialLog(ctx, workspaceID, userID, &model.Ingredient{
		Name:            name,
		PurchaseUnit:    req.PurchaseUnit,
		PurchaseQty:     qty,
		CurrentPriceIDR: req.CurrentPriceIDR,
		YieldPct:        yield,
	}, strings.TrimSpace(req.Note))
	if err != nil {
		return nil, err
	}

	res, err := toIngredientDTO(*created)
	if err != nil {
		return nil, err
	}
	return &res, nil
}

// Update validates partial edits and runs the ACID row-locked update + conditional price log.
func (s *IngredientService) Update(ctx context.Context, workspaceID, ingredientID, userID int64, req dto.UpdateIngredientRequest) (*dto.UpdateIngredientResponse, error) {
	var cleanName *string
	if req.Name != nil {
		t := strings.TrimSpace(*req.Name)
		if t == "" || len([]rune(t)) > 120 {
			return nil, newValidationError("nama bahan wajib diisi (maksimal 120 karakter)")
		}
		cleanName = &t
	}
	if len([]rune(strings.TrimSpace(req.Note))) > 255 {
		return nil, newValidationError("catatan bahan maksimal 255 karakter")
	}
	if req.PurchaseUnit != nil {
		if _, _, err := BaseUnitAndFactor(*req.PurchaseUnit); err != nil {
			return nil, err
		}
	}
	var qtyDec *decimal.Decimal
	if req.PurchaseQty != nil {
		if !isFiniteFloat(*req.PurchaseQty) || *req.PurchaseQty <= 0 || *req.PurchaseQty > maxQuantityVal {
			return nil, ErrInvalidAmount
		}
		q := decimal.NewFromFloat(*req.PurchaseQty)
		qtyDec = &q
	}
	if req.CurrentPriceIDR != nil {
		if *req.CurrentPriceIDR <= 0 || *req.CurrentPriceIDR > maxAmountIDR {
			return nil, ErrInvalidAmount
		}
	}
	var yieldDec *decimal.Decimal
	if req.YieldPct != nil {
		if !isFiniteFloat(*req.YieldPct) {
			return nil, ErrInvalidYield
		}
		y := decimal.NewFromFloat(*req.YieldPct)
		if !y.GreaterThan(decZero) || y.GreaterThan(decHundred) {
			return nil, ErrInvalidYield
		}
		yieldDec = &y
	}

	updated, logged, err := s.repo.UpdateWithPriceLog(
		ctx, workspaceID, ingredientID, userID,
		cleanName, req.PurchaseUnit, qtyDec, req.CurrentPriceIDR, yieldDec, strings.TrimSpace(req.Note),
	)
	if err != nil {
		return nil, err
	}

	dItem, err := toIngredientDTO(*updated)
	if err != nil {
		return nil, err
	}
	return &dto.UpdateIngredientResponse{
		Ingredient:  dItem,
		PriceLogged: logged,
	}, nil
}

// Delete removes an unused ingredient or returns *repository.IngredientInUseError.
func (s *IngredientService) Delete(ctx context.Context, workspaceID, ingredientID int64) error {
	return s.repo.Delete(ctx, workspaceID, ingredientID)
}

// ListPriceLogs retrieves workspace-scoped price logs optionally filtered by one ingredient.
func (s *IngredientService) ListPriceLogs(ctx context.Context, workspaceID int64, ingredientID *int64, limit int) ([]dto.PriceLogDTO, error) {
	return s.ledgerRepo.ListPriceLogs(ctx, workspaceID, ingredientID, limit)
}

func toIngredientDTO(m model.Ingredient) (dto.IngredientDTO, error) {
	baseUnit, factor, err := BaseUnitAndFactor(m.PurchaseUnit)
	if err != nil {
		return dto.IngredientDTO{}, err
	}
	apUnit, err := CalcAPUnitCost(m.CurrentPriceIDR, m.PurchaseUnit, m.PurchaseQty)
	if err != nil {
		return dto.IngredientDTO{}, err
	}
	epUnit, err := CalcEffectiveUnitCost(m.CurrentPriceIDR, m.PurchaseUnit, m.PurchaseQty, m.YieldPct, decZero)
	if err != nil {
		return dto.IngredientDTO{}, err
	}
	effBaseQty := m.PurchaseQty.Mul(factor).Mul(m.YieldPct.DivRound(decHundred, calcDivPrecision))

	return dto.IngredientDTO{
		ID:                   m.ID,
		Name:                 m.Name,
		PurchaseUnit:         m.PurchaseUnit,
		PurchaseQty:          m.PurchaseQty.Round(3).InexactFloat64(),
		CurrentPriceIDR:      m.CurrentPriceIDR,
		YieldPct:             m.YieldPct.Round(2).InexactFloat64(),
		BaseUnit:             baseUnit,
		EffectiveBaseQty:     effBaseQty.Round(2).InexactFloat64(),
		APUnitCostIDR:        apUnit.Round(4).InexactFloat64(),
		EffectiveUnitCostIDR: epUnit.Round(4).InexactFloat64(),
		UpdatedAt:            m.UpdatedAt,
	}, nil
}
