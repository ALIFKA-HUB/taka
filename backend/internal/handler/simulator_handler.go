package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/dto"
	"takarmargin/internal/middleware"
	"takarmargin/internal/service"
)

// SimulatorHandler serves Price-Shock What-If simulations and margin sensitivity analytics.
type SimulatorHandler struct {
	svc *service.SimulatorService
}

// NewSimulatorHandler creates a SimulatorHandler.
func NewSimulatorHandler(svc *service.SimulatorService) *SimulatorHandler {
	return &SimulatorHandler{svc: svc}
}

// SimulatePriceShock handles POST /api/v1/simulations/price-shock
func (h *SimulatorHandler) SimulatePriceShock(c *gin.Context) {
	u := middleware.MustUser(c)
	var req dto.PriceShockRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	res, err := h.svc.SimulatePriceShock(c.Request.Context(), u.WorkspaceID, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, res)
}

// Sensitivity handles GET /api/v1/analytics/sensitivity?shock_pct=10
func (h *SimulatorHandler) Sensitivity(c *gin.Context) {
	u := middleware.MustUser(c)
	shockPct := 10.0
	if raw := c.Query("shock_pct"); raw != "" {
		parsed, err := strconv.ParseFloat(raw, 64)
		if err != nil {
			writeError(c, http.StatusBadRequest, "INVALID_SHOCK_RANGE", "Parameter shock_pct harus berupa angka.")
			return
		}
		shockPct = parsed
	}
	items, err := h.svc.GetSensitivity(c.Request.Context(), u.WorkspaceID, shockPct)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, items)
}
