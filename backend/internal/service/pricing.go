// Package service contains pure domain business logic decoupled from HTTP handlers.
package service

import (
	"errors"
	"fmt"

	"github.com/shopspring/decimal"

	"takarmargin/internal/dto"
)

// Domain margin status thresholds synchronized with PostgreSQL CASE WHEN queries.
const (
	StatusRugi    = "RUGI"
	StatusKritis  = "KRITIS"
	StatusWaspada = "WASPADA"
	StatusSehat   = "SEHAT"
)

const (
	// MaxGramasiReductionPct caps culinary portion cuts at 40% so recommendations
	// never suggest unrealistically tiny servings.
	MaxGramasiReductionPct = 40.0
	calcDivPrecision       = 10
)

var (
	ErrInvalidUnit         = errors.New("satuan beli harus kg, L, atau pcs")
	ErrInvalidYield        = errors.New("rendemen (yield_pct) harus di antara > 0 dan <= 100")
	ErrInvalidAmount       = errors.New("nominal harga dan kuantitas harus lebih besar dari 0")
	ErrInvalidTargetMargin = errors.New("target margin harus di antara 1% hingga 90%")
	ErrInvalidShockRange   = errors.New("persentase shock harus di antara -90% hingga 500%")
)

var (
	decZero        = decimal.Zero
	decOne         = decimal.NewFromInt(1)
	decHundred     = decimal.NewFromInt(100)
	decThousand    = decimal.NewFromInt(1000)
	decFiveHundred = decimal.NewFromInt(500)
	decMinShockMul = decimal.RequireFromString("0.01")
	decFifteen     = decimal.NewFromInt(15)
	decThirty      = decimal.NewFromInt(30)
	decNinety      = decimal.NewFromInt(90)
	decMinShock    = decimal.NewFromInt(-90)
	decMaxShock    = decimal.NewFromInt(500)
	decMaxRedPct   = decimal.NewFromInt(40)
)

// DominantIngredient describes the highest-cost BOM line for Option B gramasi advice.
type DominantIngredient struct {
	IngredientID   int64
	IngredientName string
	BaseUnit       string
	UsageQty       decimal.Decimal
	SimUnitCost    decimal.Decimal
}

// BOMLineInput carries one ingredient line for deterministic recipe evaluation.
type BOMLineInput struct {
	IngredientID    int64
	IngredientName  string
	PurchaseUnit    string
	PurchaseQty     decimal.Decimal
	CurrentPriceIDR int64
	YieldPct        decimal.Decimal
	UsageQty        decimal.Decimal
	ShockPct        decimal.Decimal
}

// RecipeEvaluation holds exact intermediate totals and final Rupiah metrics.
type RecipeEvaluation struct {
	IngredientCostAPExact decimal.Decimal
	IngredientCostEPExact decimal.Decimal
	IngredientCostAPIDR   int64
	IngredientCostEPIDR   int64
	YieldLossPenaltyIDR   int64
	HPPTotalIDR           int64
	MarginIDR             int64
	MarginPct             decimal.Decimal
	MarginStatus          string
	BEPMonthlyUnits       *int64
	BEPInfinite           bool
	Dominant              *DominantIngredient
	Recommendations       dto.RecommendationsDTO
}

// BaseUnitAndFactor maps market purchase units to kitchen recipe units deterministically.
func BaseUnitAndFactor(purchaseUnit string) (string, decimal.Decimal, error) {
	switch purchaseUnit {
	case "kg":
		return "g", decThousand, nil
	case "L":
		return "ml", decThousand, nil
	case "pcs":
		return "pcs", decOne, nil
	default:
		return "", decZero, ErrInvalidUnit
	}
}

// CalcAPUnitCost computes the raw As-Purchased (AP) cost per kitchen base unit
// before accounting for trimming or cooking yield loss.
func CalcAPUnitCost(priceIDR int64, purchaseUnit string, purchaseQty decimal.Decimal) (decimal.Decimal, error) {
	if priceIDR <= 0 || !purchaseQty.GreaterThan(decZero) {
		return decZero, ErrInvalidAmount
	}
	_, factor, err := BaseUnitAndFactor(purchaseUnit)
	if err != nil {
		return decZero, err
	}
	baseQty := purchaseQty.Mul(factor)
	return decimal.NewFromInt(priceIDR).DivRound(baseQty, calcDivPrecision), nil
}

// CalcEffectiveUnitCost converts an As-Purchased (AP) ingredient cost into an
// Edible-Portion (EP) unit cost adjusted for yield loss and an optional price shock.
//
// Invariant: yieldPct must stay within (0, 100] and shockPct within [-90, 500]
// to prevent division by zero or non-positive effective prices. Uses shopspring/decimal
// instead of float64 so IEEE-754 binary drift cannot skew Rupiah rounding boundaries
// against PostgreSQL NUMERIC calculations.
func CalcEffectiveUnitCost(
	priceIDR int64,
	purchaseUnit string,
	purchaseQty decimal.Decimal,
	yieldPct decimal.Decimal,
	shockPct decimal.Decimal,
) (decimal.Decimal, error) {
	if priceIDR <= 0 || !purchaseQty.GreaterThan(decZero) {
		return decZero, ErrInvalidAmount
	}
	if !yieldPct.GreaterThan(decZero) || yieldPct.GreaterThan(decHundred) {
		return decZero, ErrInvalidYield
	}
	if shockPct.LessThan(decMinShock) || shockPct.GreaterThan(decMaxShock) {
		return decZero, ErrInvalidShockRange
	}
	_, factor, err := BaseUnitAndFactor(purchaseUnit)
	if err != nil {
		return decZero, err
	}

	effectiveQty := purchaseQty.Mul(factor).Mul(yieldPct.DivRound(decHundred, calcDivPrecision))
	shockMul := decOne.Add(shockPct.DivRound(decHundred, calcDivPrecision))
	if shockMul.LessThan(decMinShockMul) {
		shockMul = decMinShockMul
	}
	adjustedPrice := decimal.NewFromInt(priceIDR).Mul(shockMul)
	return adjustedPrice.DivRound(effectiveQty, calcDivPrecision), nil
}

// ClassifyMarginStatus maps a 2-decimal rounded margin percentage to one of four
// contiguous business health bands matching the SQL CASE WHEN expression.
func ClassifyMarginStatus(marginPct decimal.Decimal) string {
	rounded := marginPct.Round(2)
	switch {
	case !rounded.GreaterThan(decZero):
		return StatusRugi
	case rounded.LessThan(decFifteen):
		return StatusKritis
	case rounded.LessThan(decThirty):
		return StatusWaspada
	default:
		return StatusSehat
	}
}

// CalcBEPMonthlyUnits computes ceil(monthlyFixedCostIDR / marginIDR).
// Returns (nil, true) whenever contribution margin per portion is <= 0 to avoid
// division by zero and represent an unreachable break-even point.
func CalcBEPMonthlyUnits(monthlyFixedCostIDR, marginIDR int64) (*int64, bool) {
	if marginIDR <= 0 {
		return nil, true
	}
	if monthlyFixedCostIDR <= 0 {
		zero := int64(0)
		return &zero, false
	}
	bep := decimal.NewFromInt(monthlyFixedCostIDR).
		DivRound(decimal.NewFromInt(marginIDR), calcDivPrecision).
		Ceil().
		IntPart()
	return &bep, false
}

// CalcRecommendedPriceIDR derives the minimum selling price rounded UP (ceiling)
// to the nearest Rp500 denomination so actual gross margin stays >= targetMarginPct.
//
// Rounding uses Ceiling rather than nearest-500 because nearest rounding can leave
// actual margin slightly below target (e.g., HPP Rp18.938 at 30% target yields raw
// Rp27.054,29; Rp27.000 only reaches 29,86% whereas Rp27.500 guarantees 31,13%)
// while remaining practical for Indonesian cash-register denominations.
func CalcRecommendedPriceIDR(hppTotalIDR int64, targetMarginPct decimal.Decimal) (int64, error) {
	if !targetMarginPct.GreaterThan(decZero) || targetMarginPct.GreaterThan(decNinety) {
		return 0, ErrInvalidTargetMargin
	}
	denom := decOne.Sub(targetMarginPct.DivRound(decHundred, calcDivPrecision))
	rawPrice := decimal.NewFromInt(hppTotalIDR).DivRound(denom, calcDivPrecision)
	// Ceiling to Rp500 increments; exact multiples stay unchanged.
	rec := rawPrice.DivRound(decFiveHundred, calcDivPrecision).Ceil().Mul(decFiveHundred).IntPart()
	return rec, nil
}

// CalcRecommendations evaluates Option A (ceiling Rp500 selling price) and Option B
// (floor dominant-ingredient gramasi reduction) whenever marginPct < targetMarginPct.
func CalcRecommendations(
	sellingPriceIDR int64,
	packagingIDR int64,
	overheadIDR int64,
	ingCostExact decimal.Decimal,
	targetMarginPct decimal.Decimal,
	dom *DominantIngredient,
) dto.RecommendationsDTO {
	// Round ingredient subtotal once at the boundary (half away from zero) to match PostgreSQL ROUND(numeric).
	ingIDR := ingCostExact.Round(0).IntPart()
	hppTotal := ingIDR + packagingIDR + overheadIDR
	marginIDR := sellingPriceIDR - hppTotal

	var marginPct decimal.Decimal
	if sellingPriceIDR > 0 {
		marginPct = decimal.NewFromInt(marginIDR).
			DivRound(decimal.NewFromInt(sellingPriceIDR), calcDivPrecision).
			Mul(decHundred).
			Round(2)
	}

	if !marginPct.LessThan(targetMarginPct) {
		return dto.RecommendationsDTO{NeedsAction: false}
	}

	out := dto.RecommendationsDTO{NeedsAction: true}

	// Option A: Selling price adjustment rounded up to Rp500.
	if recPrice, err := CalcRecommendedPriceIDR(hppTotal, targetMarginPct); err == nil {
		if recPrice <= sellingPriceIDR {
			recPrice = ((sellingPriceIDR / 500) + 1) * 500
		}
		resMarginIDR := recPrice - hppTotal
		resMarginPct := decimal.NewFromInt(resMarginIDR).
			DivRound(decimal.NewFromInt(recPrice), calcDivPrecision).
			Mul(decHundred).
			Round(2)
		out.PriceOption = &dto.PriceOptionDTO{
			RecommendedPriceIDR: recPrice,
			PriceIncreaseIDR:    recPrice - sellingPriceIDR,
			ResultingMarginIDR:  resMarginIDR,
			ResultingMarginPct:  resMarginPct.InexactFloat64(),
		}
	}

	// Option B: Dominant ingredient portion efficiency (floored to whole base units).
	if dom == nil {
		out.GramasiOption = &dto.GramasiOptionDTO{
			Feasible: false,
			Reason:   "Resep belum memiliki komponen bahan baku.",
		}
		return out
	}

	if dom.BaseUnit == "pcs" {
		out.GramasiOption = &dto.GramasiOptionDTO{
			Feasible:        false,
			Reason:          fmt.Sprintf("Bahan dominan (%s) bersatuan pcs sehingga tidak layak dipotong secara pecahan.", dom.IngredientName),
			IngredientID:    dom.IngredientID,
			IngredientName:  dom.IngredientName,
			BaseUnit:        dom.BaseUnit,
			CurrentUsageQty: dom.UsageQty.Round(2).InexactFloat64(),
		}
		return out
	}

	if !dom.SimUnitCost.GreaterThan(decZero) || !dom.UsageQty.GreaterThan(decZero) {
		out.GramasiOption = &dto.GramasiOptionDTO{
			Feasible:       false,
			Reason:         "Biaya atau takaran bahan dominan tidak valid untuk simulasi gramasi.",
			IngredientID:   dom.IngredientID,
			IngredientName: dom.IngredientName,
		}
		return out
	}

	targetRatio := decOne.Sub(targetMarginPct.DivRound(decHundred, calcDivPrecision))
	targetHPP := decimal.NewFromInt(sellingPriceIDR).Mul(targetRatio)
	currentExactTotal := ingCostExact.Add(decimal.NewFromInt(packagingIDR + overheadIDR))
	deltaCost := currentExactTotal.Sub(targetHPP)

	rawNewQty := dom.UsageQty.Sub(deltaCost.DivRound(dom.SimUnitCost, calcDivPrecision))
	newQty := rawNewQty.Floor()
	reductionQty := dom.UsageQty.Sub(newQty)
	reductionPct := reductionQty.DivRound(dom.UsageQty, calcDivPrecision).Mul(decHundred).Round(2)

	gramOpt := &dto.GramasiOptionDTO{
		IngredientID:        dom.IngredientID,
		IngredientName:      dom.IngredientName,
		BaseUnit:            dom.BaseUnit,
		CurrentUsageQty:     dom.UsageQty.Round(2).InexactFloat64(),
		RecommendedUsageQty: newQty.InexactFloat64(),
		ReductionQty:        reductionQty.Round(2).InexactFloat64(),
		ReductionPct:        reductionPct.InexactFloat64(),
	}

	if !newQty.GreaterThan(decZero) {
		gramOpt.Feasible = false
		gramOpt.RecommendedUsageQty = 0
		gramOpt.Reason = fmt.Sprintf("Penyesuaian gramasi %s tidak memungkinkan karena pemotongan melebihi takaran awal; prioritaskan Opsi A.", dom.IngredientName)
		out.GramasiOption = gramOpt
		return out
	}

	if reductionPct.GreaterThan(decMaxRedPct) {
		gramOpt.Feasible = false
		gramOpt.Reason = fmt.Sprintf("Pemotongan %s sebesar %.2f%% melebihi batas wajar kuliner (maksimal 40%%); prioritaskan Opsi A kenaikan harga jual.", dom.IngredientName, reductionPct.InexactFloat64())
		out.GramasiOption = gramOpt
		return out
	}

	savedExact := reductionQty.Mul(dom.SimUnitCost)
	newIngExact := ingCostExact.Sub(savedExact)
	newHPP := newIngExact.Round(0).IntPart() + packagingIDR + overheadIDR
	newMarginPct := decimal.NewFromInt(sellingPriceIDR-newHPP).
		DivRound(decimal.NewFromInt(sellingPriceIDR), calcDivPrecision).
		Mul(decHundred).
		Round(2)

	gramOpt.Feasible = true
	gramOpt.ResultingHPPIDR = newHPP
	gramOpt.ResultingMarginPct = newMarginPct.InexactFloat64()
	out.GramasiOption = gramOpt
	return out
}

// EvaluateRecipe runs full BOM costing, yield-loss normalization, margin classification,
// monthly BEP, and adjustment recommendations purely in memory for unit tests and services.
func EvaluateRecipe(
	sellingPriceIDR int64,
	packagingIDR int64,
	overheadIDR int64,
	targetMarginPct decimal.Decimal,
	monthlyFixedCostIDR int64,
	lines []BOMLineInput,
) (*RecipeEvaluation, error) {
	if sellingPriceIDR <= 0 {
		return nil, ErrInvalidAmount
	}
	if !targetMarginPct.GreaterThan(decZero) || targetMarginPct.GreaterThan(decNinety) {
		return nil, ErrInvalidTargetMargin
	}

	totalAP := decZero
	totalEP := decZero
	var dom *DominantIngredient
	var domLineCost decimal.Decimal

	for _, ln := range lines {
		baseUnit, _, err := BaseUnitAndFactor(ln.PurchaseUnit)
		if err != nil {
			return nil, err
		}
		apUnit, err := CalcAPUnitCost(ln.CurrentPriceIDR, ln.PurchaseUnit, ln.PurchaseQty)
		if err != nil {
			return nil, err
		}
		epUnit, err := CalcEffectiveUnitCost(ln.CurrentPriceIDR, ln.PurchaseUnit, ln.PurchaseQty, ln.YieldPct, ln.ShockPct)
		if err != nil {
			return nil, err
		}
		lineAP := ln.UsageQty.Mul(apUnit)
		lineEP := ln.UsageQty.Mul(epUnit)
		totalAP = totalAP.Add(lineAP)
		totalEP = totalEP.Add(lineEP)

		if dom == nil || lineEP.GreaterThan(domLineCost) ||
			(lineEP.Equal(domLineCost) && ln.IngredientID < dom.IngredientID) {
			domLineCost = lineEP
			dom = &DominantIngredient{
				IngredientID:   ln.IngredientID,
				IngredientName: ln.IngredientName,
				BaseUnit:       baseUnit,
				UsageQty:       ln.UsageQty,
				SimUnitCost:    epUnit,
			}
		}
	}

	apIDR := totalAP.Round(0).IntPart()
	epIDR := totalEP.Round(0).IntPart()
	hppTotal := epIDR + packagingIDR + overheadIDR
	marginIDR := sellingPriceIDR - hppTotal
	marginPct := decimal.NewFromInt(marginIDR).
		DivRound(decimal.NewFromInt(sellingPriceIDR), calcDivPrecision).
		Mul(decHundred).
		Round(2)
	bep, bepInf := CalcBEPMonthlyUnits(monthlyFixedCostIDR, marginIDR)
	recs := CalcRecommendations(sellingPriceIDR, packagingIDR, overheadIDR, totalEP, targetMarginPct, dom)

	return &RecipeEvaluation{
		IngredientCostAPExact: totalAP,
		IngredientCostEPExact: totalEP,
		IngredientCostAPIDR:   apIDR,
		IngredientCostEPIDR:   epIDR,
		YieldLossPenaltyIDR:   epIDR - apIDR,
		HPPTotalIDR:           hppTotal,
		MarginIDR:             marginIDR,
		MarginPct:             marginPct,
		MarginStatus:          ClassifyMarginStatus(marginPct),
		BEPMonthlyUnits:       bep,
		BEPInfinite:           bepInf,
		Dominant:              dom,
		Recommendations:       recs,
	}, nil
}
