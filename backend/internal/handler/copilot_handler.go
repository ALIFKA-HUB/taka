package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/dto"
	"takarmargin/internal/middleware"
	"takarmargin/internal/service"
)

// CopilotHandler serves Taka Copilot queries and culinary yield-loss estimation.
type CopilotHandler struct {
	svc *service.CopilotService
}

// NewCopilotHandler creates a CopilotHandler.
func NewCopilotHandler(svc *service.CopilotService) *CopilotHandler {
	return &CopilotHandler{svc: svc}
}

// Ask handles POST /api/v1/ai/copilot for both OWNER (full financial context)
// and STAFF (strictly isolated kitchen-only context).
func (h *CopilotHandler) Ask(c *gin.Context) {
	u := middleware.MustUser(c)
	var req dto.CopilotRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	res, err := h.svc.Ask(c.Request.Context(), u.WorkspaceID, u.Role, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, res)
}

// EstimateYield handles POST /api/v1/ai/estimate-yield for OWNER Master Bahan.
func (h *CopilotHandler) EstimateYield(c *gin.Context) {
	var req dto.YieldEstimateRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	res, err := h.svc.EstimateYield(c.Request.Context(), req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, res)
}
