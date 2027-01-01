package db

import (
	"context"
	"database/sql"
	"fmt"
	"time"
)

// SeedDemoData inserts the deterministic "TEFA Kuliner & Kedai Nusantara" demo
// workspace, Owner/Staff accounts, 8 calibrated ingredients, 5 recipes, and 6
// historical price logs idempotently so repeated runs never duplicate rows.
func SeedDemoData(ctx context.Context, sqlDB *sql.DB, hashPassword func(string) (string, error), demoPassword string) error {
	pwHash, err := hashPassword(demoPassword)
	if err != nil {
		return fmt.Errorf("hash demo password: %w", err)
	}

	tx, err := sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	const workspaceID int64 = 1
	const ownerID int64 = 1
	const staffID int64 = 2

	// Skip re-seeding once the demo workspace has already been initialized so
	// user/judge edits or renames never collide with explicit seeded primary keys.
	var demoExists bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM workspaces WHERE id = $1)`, workspaceID).Scan(&demoExists); err != nil {
		return fmt.Errorf("check demo workspace: %w", err)
	}
	if demoExists {
		if err := syncSequences(ctx, tx); err != nil {
			return err
		}
		return tx.Commit()
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO workspaces (id, name, monthly_fixed_cost_idr)
		VALUES ($1, 'TEFA Kuliner & Kedai Nusantara', 4500000)
		ON CONFLICT DO NOTHING
	`, workspaceID); err != nil {
		return fmt.Errorf("seed workspace: %w", err)
	}

	users := []struct {
		id    int64
		name  string
		email string
		role  string
	}{
		{ownerID, "Raka Pratama (Pemilik TEFA)", "owner@takarmargin.id", "OWNER"},
		{staffID, "Dina Sari (Kepala Dapur)", "staff@takarmargin.id", "STAFF"},
	}
	for _, u := range users {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO users (id, workspace_id, name, email, password_hash, role, is_active)
			VALUES ($1, $2, $3, $4, $5, $6, TRUE)
			ON CONFLICT DO NOTHING
		`, u.id, workspaceID, u.name, u.email, pwHash, u.role); err != nil {
			return fmt.Errorf("seed user %s: %w", u.email, err)
		}
	}

	// 8 calibrated master ingredients matching the verified unit-test scenarios.
	ingredients := []struct {
		id       int64
		name     string
		unit     string
		qty      string
		priceIDR int64
		yieldPct string
	}{
		{1, "Dada Ayam Fillet", "kg", "1.000", 48000, "80.00"},
		{2, "Beras Pandan Wangi", "kg", "1.000", 16000, "100.00"},
		{3, "Cabai Rawit Merah", "kg", "1.000", 60000, "85.00"},
		{4, "Minyak Goreng Sawit", "L", "1.000", 18000, "90.00"},
		{5, "Biji Kopi Espresso", "kg", "1.000", 180000, "95.00"},
		{6, "Susu UHT Full Cream", "L", "1.000", 21000, "98.00"},
		{7, "Sirup Gula Aren", "L", "1.000", 36000, "96.00"},
		{8, "Telur Ayam Negeri", "pcs", "1.000", 2200, "100.00"},
	}
	for _, ing := range ingredients {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO ingredients (id, workspace_id, name, purchase_unit, purchase_qty, current_price_idr, yield_pct)
			VALUES ($1, $2, $3, $4, $5::numeric, $6, $7::numeric)
			ON CONFLICT DO NOTHING
		`, ing.id, workspaceID, ing.name, ing.unit, ing.qty, ing.priceIDR, ing.yieldPct); err != nil {
			return fmt.Errorf("seed ingredient %s: %w", ing.name, err)
		}
	}

	type seedItem struct {
		ingredientID int64
		usageQty     string
		prepNote     string
	}
	recipes := []struct {
		id          int64
		name        string
		category    string
		sellingIDR  int64
		packaging   int64
		overhead    int64
		targetPct   string
		kitchenNote string
		items       []seedItem
	}{
		{
			id: 1, name: "Es Kopi Susu Gula Aren 250ml", category: "Minuman",
			sellingIDR: 18000, packaging: 1500, overhead: 800, targetPct: "45.00",
			kitchenNote: "Ekstrak double shot espresso 36 ml, tuang perlahan di atas sirup gula aren dan susu dingin 4°C.",
			items: []seedItem{
				{5, "18.000", "giling halus (fine grind)"},
				{6, "120.000", "dingin 4°C"},
				{7, "25.000", "tuang di dasar cup"},
			},
		},
		{
			id: 2, name: "Nasi Ayam Geprek Sambal Rawit", category: "Makanan",
			sellingIDR: 17500, packaging: 1200, overhead: 1000, targetPct: "30.00",
			kitchenNote: "Goreng ayam tepung 170°C hingga keemasan, geprek bersama sambal rawit ulek segar.",
			items: []seedItem{
				{1, "120.000", "potong fillet, marinasi 15 menit"},
				{2, "100.000", "tanak pulen hangat"},
				{3, "25.000", "ulek kasar dengan bawang putih"},
				{4, "40.000", "goreng & siram minyak panas"},
			},
		},
		{
			id: 3, name: "Paket Hemat Geprek + Telur Promo", category: "Promo",
			sellingIDR: 17000, packaging: 1500, overhead: 1200, targetPct: "30.00",
			kitchenNote: "Menu promo pelajar TEFA: tambahkan 1 butir telur dadar crispy di atas nasi hangat.",
			items: []seedItem{
				{1, "150.000", "fillet porsi besar"},
				{2, "120.000", "porsi ekstra"},
				{3, "30.000", "level pedas sedang"},
				{4, "50.000", "goreng ayam & telur dadar"},
				{8, "1.000", "kocok lepas, goreng crispy"},
			},
		},
		{
			id: 4, name: "Rice Bowl Ayam Sambal Matah", category: "Makanan",
			sellingIDR: 24000, packaging: 1400, overhead: 1000, targetPct: "35.00",
			kitchenNote: "Iris tipis cabai rawit untuk sambal matah, siram minyak hangat, sajikan dengan telur mata sapi.",
			items: []seedItem{
				{1, "100.000", "potong dadu bite-size"},
				{2, "110.000", "cetak mangkuk rice bowl"},
				{3, "15.000", "iris tipis segar"},
				{4, "30.000", "panaskan untuk siram matah"},
				{8, "1.000", "goreng setengah matang"},
			},
		},
		{
			id: 5, name: "Kopi Susu Creamy Jumbo 350ml", category: "Minuman",
			sellingIDR: 22000, packaging: 1800, overhead: 900, targetPct: "40.00",
			kitchenNote: "Gunakan cup 16oz dengan es batu penuh 3/4 cup agar rasio creamy seimbang.",
			items: []seedItem{
				{5, "22.000", "double ristretto"},
				{6, "180.000", "dingin 4°C"},
				{7, "35.000", "aduk merata di dasar"},
			},
		},
	}

	for _, r := range recipes {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO recipes (
				id, workspace_id, name, category, selling_price_idr,
				packaging_cost_idr, overhead_cost_idr, target_margin_pct, kitchen_notes, is_active
			)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8::numeric, $9, TRUE)
			ON CONFLICT DO NOTHING
		`, r.id, workspaceID, r.name, r.category, r.sellingIDR, r.packaging, r.overhead, r.targetPct, r.kitchenNote); err != nil {
			return fmt.Errorf("seed recipe %s: %w", r.name, err)
		}
		for _, it := range r.items {
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO recipe_items (recipe_id, ingredient_id, usage_qty, prep_note)
				VALUES ($1, $2, $3::numeric, $4)
				ON CONFLICT (recipe_id, ingredient_id) DO NOTHING
			`, r.id, it.ingredientID, it.usageQty, it.prepNote); err != nil {
				return fmt.Errorf("seed recipe item (%d,%d): %w", r.id, it.ingredientID, err)
			}
		}
	}

	// Seed 6 historical price logs only when the workspace ledger is currently empty
	// so repeated seed invocations remain strictly idempotent.
	var logCount int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM ingredient_price_logs WHERE workspace_id = $1`, workspaceID).Scan(&logCount); err != nil {
		return fmt.Errorf("count price logs: %w", err)
	}
	if logCount == 0 {
		now := time.Now().UTC()
		logs := []struct {
			ingredientID int64
			oldPrice     int64
			newPrice     int64
			note         string
			daysAgo      int
		}{
			{1, 44000, 46000, "Kenaikan pasokan daging ayam minggu 1", 38},
			{1, 46000, 48000, "Penyesuaian harga pemasok pasar induk", 14},
			{3, 45000, 52000, "Curah hujan tinggi memengaruhi panen cabai", 25},
			{3, 52000, 60000, "Lonjakan harga cabai rawit akhir bulan", 7},
			{4, 16500, 18000, "Update harga distributor minyak sawit", 19},
			{5, 168000, 180000, "Penyesuaian biji kopi arabika roastery lokal", 11},
		}
		for _, lg := range logs {
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO ingredient_price_logs (
					workspace_id, ingredient_id, changed_by, old_price_idr, new_price_idr, note, changed_at
				)
				VALUES ($1, $2, $3, $4, $5, $6, $7)
			`, workspaceID, lg.ingredientID, ownerID, lg.oldPrice, lg.newPrice, lg.note, now.AddDate(0, 0, -lg.daysAgo)); err != nil {
				return fmt.Errorf("seed price log: %w", err)
			}
		}
	}

	if err := syncSequences(ctx, tx); err != nil {
		return err
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit seed tx: %w", err)
	}
	return nil
}

// syncSequences advances BIGSERIAL sequences after explicit-ID inserts so subsequent
// POST creates never collide with seeded primary keys.
func syncSequences(ctx context.Context, tx *sql.Tx) error {
	tables := []string{"workspaces", "users", "ingredients", "recipes", "recipe_items", "ingredient_price_logs"}
	for _, tbl := range tables {
		if _, err := tx.ExecContext(ctx, fmt.Sprintf(
			`SELECT setval(pg_get_serial_sequence('%s', 'id'), COALESCE((SELECT MAX(id) FROM %s), 1), true)`,
			tbl, tbl,
		)); err != nil {
			return fmt.Errorf("sync sequence %s: %w", tbl, err)
		}
	}
	return nil
}
