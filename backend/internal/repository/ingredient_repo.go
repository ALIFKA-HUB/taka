package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"

	"github.com/shopspring/decimal"
	"gorm.io/gorm"

	"takarmargin/internal/model"
)

// IngredientRepository handles master ingredients and transactional price-log updates.
type IngredientRepository struct {
	sqlDB  *sql.DB
	gormDB *gorm.DB
}

// NewIngredientRepository constructs an IngredientRepository over the shared DB pool.
func NewIngredientRepository(sqlDB *sql.DB, gormDB *gorm.DB) *IngredientRepository {
	return &IngredientRepository{sqlDB: sqlDB, gormDB: gormDB}
}

// List returns all ingredients for one workspace with optional case-insensitive search.
func (r *IngredientRepository) List(ctx context.Context, workspaceID int64, search string) ([]model.Ingredient, error) {
	var out []model.Ingredient
	err := withReadRetry(ctx, func() error {
		q := r.gormDB.WithContext(ctx).Where("workspace_id = ?", workspaceID)
		if s := strings.TrimSpace(search); s != "" {
			q = q.Where("name ILIKE ?", "%"+s+"%")
		}
		return q.Order("name ASC").Find(&out).Error
	})
	return out, err
}

// CreateWithInitialLog inserts a new ingredient and records its baseline entry in
// ingredient_price_logs within one ACID transaction.
func (r *IngredientRepository) CreateWithInitialLog(
	ctx context.Context,
	workspaceID int64,
	changedBy int64,
	ing *model.Ingredient,
	note string,
) (*model.Ingredient, error) {
	tx, err := r.sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin create ingredient tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if strings.TrimSpace(note) == "" {
		note = "Harga awal pencatatan master bahan"
	}

	var created model.Ingredient
	err = tx.QueryRowContext(ctx, `
		INSERT INTO ingredients (workspace_id, name, purchase_unit, purchase_qty, current_price_idr, yield_pct)
		VALUES ($1, $2, $3, $4::numeric, $5, $6::numeric)
		RETURNING id, workspace_id, name, purchase_unit, purchase_qty, current_price_idr, yield_pct, created_at, updated_at
	`, workspaceID, ing.Name, ing.PurchaseUnit, ing.PurchaseQty.String(), ing.CurrentPriceIDR, ing.YieldPct.String()).Scan(
		&created.ID, &created.WorkspaceID, &created.Name, &created.PurchaseUnit,
		&created.PurchaseQty, &created.CurrentPriceIDR, &created.YieldPct,
		&created.CreatedAt, &created.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO ingredient_price_logs (workspace_id, ingredient_id, changed_by, old_price_idr, new_price_idr, note)
		VALUES ($1, $2, $3, NULL, $4, $5)
	`, workspaceID, created.ID, changedBy, created.CurrentPriceIDR, note); err != nil {
		return nil, fmt.Errorf("insert initial price log: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit create ingredient tx: %w", err)
	}
	return &created, nil
}

// UpdateWithPriceLog atomically locks the target ingredient row, updates its fields,
// and appends an audit row to ingredient_price_logs ONLY when current_price_idr changes.
//
// Acquire row-level locks in ascending primary-key order (ORDER BY id ASC FOR UPDATE)
// so under PostgreSQL's default READ COMMITTED isolation concurrent price edits
// cannot cause lost updates or lock-inversion deadlocks (SQLSTATE 40P01).
// workspace_id is always injected from the verified session to prevent cross-tenant IDOR.
func (r *IngredientRepository) UpdateWithPriceLog(
	ctx context.Context,
	workspaceID int64,
	ingredientID int64,
	changedBy int64,
	name *string,
	purchaseUnit *string,
	purchaseQty *decimal.Decimal,
	newPriceIDR *int64,
	yieldPct *decimal.Decimal,
	note string,
) (*model.Ingredient, bool, error) {
	tx, err := r.sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return nil, false, fmt.Errorf("begin update ingredient tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var oldPrice int64
	var oldUnit string
	err = tx.QueryRowContext(ctx, `
		SELECT current_price_idr, purchase_unit
		FROM ingredients
		WHERE id = $1 AND workspace_id = $2
		ORDER BY id ASC
		FOR UPDATE
	`, ingredientID, workspaceID).Scan(&oldPrice, &oldUnit)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, false, ErrNotFound
	}
	if err != nil {
		return nil, false, fmt.Errorf("lock ingredient row: %w", err)
	}

	if purchaseUnit != nil && *purchaseUnit != oldUnit {
		usedBy, err := listRecipesUsingIngredientTx(ctx, tx, workspaceID, ingredientID)
		if err != nil {
			return nil, false, fmt.Errorf("check ingredient recipes: %w", err)
		}
		if len(usedBy) > 0 {
			return nil, false, &IngredientUnitInUseError{RecipeNames: usedBy}
		}
	}

	effectiveNewPrice := oldPrice
	if newPriceIDR != nil {
		effectiveNewPrice = *newPriceIDR
	}

	var qtyParam any
	if purchaseQty != nil {
		qtyParam = purchaseQty.String()
	}
	var yieldParam any
	if yieldPct != nil {
		yieldParam = yieldPct.String()
	}

	var updated model.Ingredient
	err = tx.QueryRowContext(ctx, `
		UPDATE ingredients
		SET name              = COALESCE($3, name),
		    purchase_unit     = COALESCE($4, purchase_unit),
		    purchase_qty      = COALESCE($5::numeric, purchase_qty),
		    current_price_idr = $6,
		    yield_pct         = COALESCE($7::numeric, yield_pct),
		    updated_at        = NOW()
		WHERE id = $1 AND workspace_id = $2
		RETURNING id, workspace_id, name, purchase_unit, purchase_qty, current_price_idr, yield_pct, created_at, updated_at
	`, ingredientID, workspaceID, name, purchaseUnit, qtyParam, effectiveNewPrice, yieldParam).Scan(
		&updated.ID, &updated.WorkspaceID, &updated.Name, &updated.PurchaseUnit,
		&updated.PurchaseQty, &updated.CurrentPriceIDR, &updated.YieldPct,
		&updated.CreatedAt, &updated.UpdatedAt,
	)
	if err != nil {
		return nil, false, err
	}

	priceLogged := false
	if effectiveNewPrice != oldPrice {
		logNote := strings.TrimSpace(note)
		if logNote == "" {
			logNote = "Pembaruan harga bahan baku"
		}
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO ingredient_price_logs (workspace_id, ingredient_id, changed_by, old_price_idr, new_price_idr, note)
			VALUES ($1, $2, $3, $4, $5, $6)
		`, workspaceID, ingredientID, changedBy, oldPrice, effectiveNewPrice, logNote); err != nil {
			return nil, false, fmt.Errorf("insert price log: %w", err)
		}
		priceLogged = true
	}

	if err := tx.Commit(); err != nil {
		return nil, false, fmt.Errorf("commit update ingredient tx: %w", err)
	}
	return &updated, priceLogged, nil
}

// Delete removes an ingredient atomically under a row lock only when unreferenced by recipe_items.
func (r *IngredientRepository) Delete(ctx context.Context, workspaceID, ingredientID int64) error {
	tx, err := r.sqlDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin delete ingredient tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	// Lock row and verify tenant ownership first (404 anti-IDOR, eliminates TOCTOU).
	var exists int
	err = tx.QueryRowContext(ctx, `
		SELECT 1 FROM ingredients WHERE id = $1 AND workspace_id = $2 FOR UPDATE
	`, ingredientID, workspaceID).Scan(&exists)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}

	usedBy, err := listRecipesUsingIngredientTx(ctx, tx, workspaceID, ingredientID)
	if err != nil {
		return err
	}
	if len(usedBy) > 0 {
		return &IngredientInUseError{RecipeNames: usedBy}
	}

	res, err := tx.ExecContext(ctx, `
		DELETE FROM ingredients WHERE id = $1 AND workspace_id = $2
	`, ingredientID, workspaceID)
	if err != nil {
		return err
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return tx.Commit()
}

func listRecipesUsingIngredientTx(ctx context.Context, tx *sql.Tx, workspaceID, ingredientID int64) ([]string, error) {
	rows, err := tx.QueryContext(ctx, `
		SELECT r.name
		FROM recipe_items ri
		INNER JOIN recipes r ON r.id = ri.recipe_id AND r.workspace_id = $2
		WHERE ri.ingredient_id = $1
		ORDER BY r.name ASC
	`, ingredientID, workspaceID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()

	var usedBy []string
	for rows.Next() {
		var rName string
		if err := rows.Scan(&rName); err != nil {
			return nil, err
		}
		usedBy = append(usedBy, rName)
	}
	return usedBy, rows.Err()
}
