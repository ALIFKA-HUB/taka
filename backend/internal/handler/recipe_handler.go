package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"takarmargin/internal/dto"
	"takarmargin/internal/middleware"
	"takarmargin/internal/service"
)

// RecipeHandler serves OWNER BOM CRUD and STAFF Kitchen Mode read-only projections.
type RecipeHandler struct {
	svc *service.RecipeService
}

// NewRecipeHandler creates a RecipeHandler.
func NewRecipeHandler(svc *service.RecipeService) *RecipeHandler {
	return &RecipeHandler{svc: svc}
}

// ListOwner handles GET /api/v1/recipes?status=&q=
func (h *RecipeHandler) ListOwner(c *gin.Context) {
	u := middleware.MustUser(c)
	items, err := h.svc.ListOwner(c.Request.Context(), u.WorkspaceID, c.Query("status"), c.Query("q"))
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, items)
}

// GetOwnerDetail handles GET /api/v1/recipes/:id
func (h *RecipeHandler) GetOwnerDetail(c *gin.Context) {
	u := middleware.MustUser(c)
	id, ok := ParsePathID(c, "id")
	if !ok {
		return
	}
	detail, err := h.svc.GetOwnerDetail(c.Request.Context(), u.WorkspaceID, id)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, detail)
}

// Create handles POST /api/v1/recipes
func (h *RecipeHandler) Create(c *gin.Context) {
	u := middleware.MustUser(c)
	var req dto.UpsertRecipeRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	created, err := h.svc.Create(c.Request.Context(), u.WorkspaceID, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusCreated, created)
}

// Update handles PUT /api/v1/recipes/:id
func (h *RecipeHandler) Update(c *gin.Context) {
	u := middleware.MustUser(c)
	id, ok := ParsePathID(c, "id")
	if !ok {
		return
	}
	var req dto.UpsertRecipeRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	updated, err := h.svc.Update(c.Request.Context(), u.WorkspaceID, id, req)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, updated)
}

// PatchPrice handles PATCH /api/v1/recipes/:id/price for 1-click Simulator price apply.
func (h *RecipeHandler) PatchPrice(c *gin.Context) {
	u := middleware.MustUser(c)
	id, ok := ParsePathID(c, "id")
	if !ok {
		return
	}
	var req dto.PatchRecipePriceRequest
	if !DecodeStrictJSON(c, &req) {
		return
	}
	updated, err := h.svc.PatchSellingPrice(c.Request.Context(), u.WorkspaceID, id, req.SellingPriceIDR)
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, updated)
}

// Delete handles DELETE /api/v1/recipes/:id
func (h *RecipeHandler) Delete(c *gin.Context) {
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

// ListStaff handles GET /api/v1/staff/recipes?category= (strictly non-financial).
func (h *RecipeHandler) ListStaff(c *gin.Context) {
	u := middleware.MustUser(c)
	items, err := h.svc.ListStaff(c.Request.Context(), u.WorkspaceID, c.Query("category"))
	if err != nil {
		WriteServiceError(c, err)
		return
	}
	writeData(c, http.StatusOK, items)
}
