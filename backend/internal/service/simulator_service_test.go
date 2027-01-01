package service

import (
	"context"
	"errors"
	"math"
	"testing"

	"takarmargin/internal/dto"
)

func TestSimulatorRejectsNonFiniteShockValues(t *testing.T) {
	svc := NewSimulatorService(nil)

	for _, val := range []float64{math.NaN(), math.Inf(1), math.Inf(-1), 0, -5, 501} {
		if _, err := svc.GetSensitivity(context.Background(), 1, val); !errors.Is(err, ErrValidation) {
			t.Errorf("GetSensitivity(%v) err = %v, want ErrValidation", val, err)
		}
	}

	for _, val := range []float64{math.NaN(), math.Inf(1), math.Inf(-1)} {
		_, err := svc.SimulatePriceShock(context.Background(), 1, dto.PriceShockRequest{
			Shocks: []dto.ShockEntry{{IngredientID: 1, ShockPct: val}},
		})
		if !errors.Is(err, ErrInvalidShockRange) {
			t.Errorf("SimulatePriceShock(%v) err = %v, want ErrInvalidShockRange", val, err)
		}
	}
}
