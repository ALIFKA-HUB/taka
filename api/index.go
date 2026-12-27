// Package handler adapts Taka's Gin REST API for Vercel Go Serverless Functions.
package handler

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"sync"

	"takarmargin/pkg/app"
)

var (
	initOnce   sync.Once
	appHandler http.Handler
	initErr    error
)

func loadHandler() (http.Handler, error) {
	initOnce.Do(func() {
		h, _, err := app.NewServerlessHandler(context.Background())
		if err != nil {
			slog.Error("failed to initialize Taka serverless handler", "err", err)
			initErr = err
			return
		}
		appHandler = h
	})
	return appHandler, initErr
}

// Handler serves every /api/* route via Vercel rewrites while preserving the original
// /api/v1/* path for Gin routing and same-origin HttpOnly session cookies.
func Handler(w http.ResponseWriter, r *http.Request) {
	h, err := loadHandler()
	if err != nil || h == nil {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.WriteHeader(http.StatusInternalServerError)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"error": map[string]string{
				"code":    "SERVER_INIT_FAILED",
				"message": "Layanan API sedang tidak dapat terhubung ke database. Periksa konfigurasi environment Vercel.",
			},
		})
		return
	}
	h.ServeHTTP(w, r)
}
