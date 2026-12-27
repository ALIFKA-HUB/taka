-- 001_init_schema.sql
-- Tepat 7 tabel ternormalisasi (3NF), idempoten, kompatibel PostgreSQL 16+ lokal & Neon Serverless.
-- pg_advisory_xact_lock aman pada PgBouncer transaction mode karena otomatis dilepas saat COMMIT/ROLLBACK.
SELECT pg_advisory_xact_lock(20270101);

CREATE TABLE IF NOT EXISTS workspaces (
    id                      BIGSERIAL PRIMARY KEY,
    name                    VARCHAR(120) NOT NULL,
    monthly_fixed_cost_idr  BIGINT NOT NULL DEFAULT 0 CHECK (monthly_fixed_cost_idr >= 0),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    workspace_id    BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    email           VARCHAR(160) NOT NULL,
    password_hash   TEXT NOT NULL,
    role            VARCHAR(16) NOT NULL CHECK (role IN ('OWNER', 'STAFF')),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_email UNIQUE (email)
);
CREATE INDEX IF NOT EXISTS idx_users_workspace_role ON users (workspace_id, role);

CREATE TABLE IF NOT EXISTS sessions (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id    BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    token_hash      CHAR(64) NOT NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sessions_token_hash UNIQUE (token_hash)
);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);

CREATE TABLE IF NOT EXISTS ingredients (
    id                  BIGSERIAL PRIMARY KEY,
    workspace_id        BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name                VARCHAR(120) NOT NULL,
    purchase_unit       VARCHAR(8) NOT NULL CHECK (purchase_unit IN ('kg', 'L', 'pcs')),
    purchase_qty        NUMERIC(12,3) NOT NULL DEFAULT 1 CHECK (purchase_qty > 0),
    current_price_idr   BIGINT NOT NULL CHECK (current_price_idr > 0),
    yield_pct           NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (yield_pct > 0 AND yield_pct <= 100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ingredients_workspace_name UNIQUE (workspace_id, name)
);
CREATE INDEX IF NOT EXISTS idx_ingredients_workspace_id ON ingredients (workspace_id, id)
    INCLUDE (name, purchase_unit, purchase_qty, current_price_idr, yield_pct);

CREATE TABLE IF NOT EXISTS ingredient_price_logs (
    id              BIGSERIAL PRIMARY KEY,
    workspace_id    BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    ingredient_id   BIGINT NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    changed_by      BIGINT REFERENCES users(id) ON DELETE SET NULL,
    old_price_idr   BIGINT CHECK (old_price_idr IS NULL OR old_price_idr > 0),
    new_price_idr   BIGINT NOT NULL CHECK (new_price_idr > 0),
    note            VARCHAR(255) NOT NULL DEFAULT '',
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_price_logs_ws_ing_time
    ON ingredient_price_logs (workspace_id, ingredient_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_logs_ws_time
    ON ingredient_price_logs (workspace_id, changed_at DESC);

CREATE TABLE IF NOT EXISTS recipes (
    id                  BIGSERIAL PRIMARY KEY,
    workspace_id        BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name                VARCHAR(120) NOT NULL,
    category            VARCHAR(60) NOT NULL DEFAULT 'Umum',
    selling_price_idr   BIGINT NOT NULL CHECK (selling_price_idr > 0),
    packaging_cost_idr  BIGINT NOT NULL DEFAULT 0 CHECK (packaging_cost_idr >= 0),
    overhead_cost_idr   BIGINT NOT NULL DEFAULT 0 CHECK (overhead_cost_idr >= 0),
    target_margin_pct   NUMERIC(5,2) NOT NULL DEFAULT 30.00 CHECK (target_margin_pct > 0 AND target_margin_pct <= 90),
    kitchen_notes       TEXT NOT NULL DEFAULT '',
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_recipes_workspace_name UNIQUE (workspace_id, name)
);
CREATE INDEX IF NOT EXISTS idx_recipes_ws_active ON recipes (workspace_id, id) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS recipe_items (
    id              BIGSERIAL PRIMARY KEY,
    recipe_id       BIGINT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    ingredient_id   BIGINT NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    usage_qty       NUMERIC(12,3) NOT NULL CHECK (usage_qty > 0),
    prep_note       VARCHAR(160) NOT NULL DEFAULT '',
    CONSTRAINT uq_recipe_items_recipe_ing UNIQUE (recipe_id, ingredient_id)
);
CREATE INDEX IF NOT EXISTS idx_recipe_items_ingredient_id ON recipe_items (ingredient_id, recipe_id)
    INCLUDE (usage_qty);
