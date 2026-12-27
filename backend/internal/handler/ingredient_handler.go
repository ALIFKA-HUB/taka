package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/dto"
	"takarmargin/internal/middleware"
	"takarmargin/internal/service"
)

// IngredientHandler serves master ingredient CRUD and Price Ledger history endpoints.
type IngredientHandler struct {
	svc *service.IngredientService
}

// NewIngredientHandler creates an IngredientHandler.
func NewIngredientHandler(svc *service.IngredientService) *IngredientHandler {
	return &IngredientHandler{svc: svc}
}

// List handles GET /api/v1/ingredients?q=...
func (h *IngredientHandler) List(c *gin.Context) {
	u := middleware.MustUser(c)
	items, err := h.svc.List(c.Request.Context(), u.WorkspaceID, c.Query("q"))
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, items)
}

// Create handles POST /api/v1/ingredients
func (h *IngredientHandler) Create(c *gin.Context) {
	u := middleware.MustUser(c)
	var req dto.CreateIngredientRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	created, err := h.svc.Create(c.Request.Context(), u.WorkspaceID, u.UserID, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusCreated, created)
}

// Update handles PATCH /api/v1/ingredients/:id
func (h *IngredientHandler) Update(c *gin.Context) {
	u := middleware.MustUser(c)
	id, ok := ParsePathID(c, "id")
	if !ok {
		return
	}
	var req dto.UpdateIngredientRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	res, err := h.svc.Update(c.Request.Context(), u.WorkspaceID, id, u.UserID, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, res)
}

// Delete handles DELETE /api/v1/ingredients/:id
func (h *IngredientHandler) Delete(c *gin.Context) {
	u := middleware.MustUser(c)
	id, ok := ParsePathID(c, "id")
	if !ok {
		return
	}
	if err := h.svc.Delete(c.Request.Context(), u.WorkspaceID, id); err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, gin.H{"deleted": true})
}

// ListByIngredient handles GET /api/v1/ingredients/:id/price-logs?limit=30
func (h *IngredientHandler) ListByIngredient(c *gin.Context) {
	u := middleware.MustUser(c)
	id, ok := ParsePathID(c, "id")
	if !ok {
		return
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "30"))
	logs, err := h.svc.ListPriceLogs(c.Request.Context(), u.WorkspaceID, &id, limit)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, logs)
}

// ListAllPriceLogs handles GET /api/v1/price-logs?ingredient_id=&limit=50
func (h *IngredientHandler) ListAllPriceLogs(c *gin.Context) {
	u := middleware.MustUser(c)
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	var ingID *int64
	if raw := c.Query("ingredient_id"); raw != "" {
		parsed, err := strconv.ParseInt(raw, 10, 64)
		if err != nil || parsed <= 0 {
			writeError(c, http.StatusBadRequest, "INVALID_ID", "Parameter ingredient_id tidak valid.")
			return
		}
		ingID = &parsed
	}
	logs, err := h.svc.ListPriceLogs(c.Request.Context(), u.WorkspaceID, ingID, limit)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, logs)
}
