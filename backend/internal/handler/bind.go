// Package handler translates HTTP requests into service calls with strict JSON
// decoding, sanitized PostgreSQL error mapping, and uniform response envelopes.
package handler

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"

	"takarmargin/internal/repository"
	"takarmargin/internal/service"
)

const maxJSONBodyBytes int64 = 1 << 20 // 1 MiB ceiling against body flood DoS

// DecodeStrictJSON decodes a single JSON object while rejecting unknown fields
// to close mass-assignment attempts (e.g. injecting "role" or "workspace_id").
func DecodeStrictJSON(c *gin.Context, dst any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxJSONBodyBytes)
	dec := json.NewDecoder(c.Request.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		writeError(c, http.StatusBadRequest, "INVALID_JSON", "Format payload JSON tidak valid atau mengandung field yang tidak dikenali.")
		return false
	}
	if err := dec.Decode(&struct{}{}); err != io.EOF {
		writeError(c, http.StatusBadRequest, "INVALID_JSON", "Payload harus berisi tepat satu objek JSON.")
		return false
	}
	return true
}

// ParsePathID parses a positive int64 route parameter or writes 400 Bad Request.
func ParsePathID(c *gin.Context, param string) (int64, bool) {
	id, err := strconv.ParseInt(c.Param(param), 10, 64)
	if err != nil || id <= 0 {
		writeError(c, http.StatusBadRequest, "INVALID_ID", "ID resource tidak valid.")
		return 0, false
	}
	return id, true
}

func writeData(c *gin.Context, status int, data any) {
	c.JSON(status, gin.H{"data": data})
}

func writeError(c *gin.Context, status int, code, message string) {
	c.JSON(status, gin.H{
		"error": gin.H{
			"code":    code,
			"message": message,
		},
	})
}

// WriteServiceError maps domain, validation, and PostgreSQL errors without leaking
// SQL constraints, table names, or connection details.
func WriteServiceError(c *gin.Context, err error) {
	var inUseErr *repository.IngredientInUseError
	if errors.As(err, &inUseErr) {
		c.JSON(http.StatusConflict, gin.H{
			"error": gin.H{
				"code":            "INGREDIENT_IN_USE",
				"message":         "Bahan baku tidak dapat dihapus karena masih digunakan oleh resep aktif.",
				"used_by_recipes": inUseErr.RecipeNames,
			},
		})
		return
	}

	switch {
	case errors.Is(err, repository.ErrNotFound):
		writeError(c, http.StatusNotFound, "NOT_FOUND", "Data tidak ditemukan.")
		return
	case errors.Is(err, service.ErrInvalidYield):
		writeError(c, http.StatusBadRequest, "INVALID_YIELD", err.Error())
		return
	case errors.Is(err, service.ErrInvalidAmount):
		writeError(c, http.StatusBadRequest, "INVALID_AMOUNT", err.Error())
		return
	case errors.Is(err, service.ErrInvalidUnit):
		writeError(c, http.StatusBadRequest, "INVALID_UNIT", err.Error())
		return
	case errors.Is(err, service.ErrInvalidTargetMargin):
		writeError(c, http.StatusBadRequest, "INVALID_TARGET_MARGIN", err.Error())
		return
	case errors.Is(err, service.ErrInvalidShockRange):
		writeError(c, http.StatusBadRequest, "INVALID_SHOCK_RANGE", err.Error())
		return
	case errors.Is(err, service.ErrDuplicateIngredient):
		writeError(c, http.StatusBadRequest, "DUPLICATE_INGREDIENT", err.Error())
		return
	}

	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505":
			writeError(c, http.StatusConflict, "DUPLICATE_RESOURCE", "Data dengan nama tersebut sudah terdaftar di workspace ini.")
			return
		case "23503":
			writeError(c, http.StatusConflict, "FOREIGN_KEY_CONFLICT", "Data masih dirujuk oleh entitas lain atau referensi tidak valid.")
			return
		case "22P02", "23514":
			writeError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Format atau rentang nilai data tidak valid.")
			return
		}
	}

	writeError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
}
