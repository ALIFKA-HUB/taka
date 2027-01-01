# Arsitektur Sistem & Spesifikasi Teknis — Taka

Dokumen ini menjelaskan arsitektur end-to-end, skema 7 tabel PostgreSQL, kontrak **26 endpoint REST API**, arsitektur **Hybrid AI Copilot (3-Layer)**, rumus matematika domain presisi tinggi, dan konfigurasi produksi **Vercel + Neon Serverless** pada **Taka** (nama modul Go: `takarmargin`).

---

## 1. Diagram Arsitektur & Alur Request

```mermaid
flowchart LR
    FE["React 19 (Vite + TS + Tailwind + Three.js)\ncredentials: 'include'\nuseDeferredValue + AbortController"] --> MW["Gin Middleware Chain\nRecovery -> SecurityHeaders ->\nStrictCORS -> Gzip -> CSRF ->\nRateLimiter -> RequireAuth -> RequireRole"]
    MW --> H["Handler Layer\nDecodeStrictJSON + WriteServiceError"]
    H --> S["Service Layer\nshopspring/decimal Pricing Engine\nbcrypt + CSPRNG SHA-256 Session\nHybrid AI Copilot + USDA Yield Guard"]
    S --> AI["Dual-Provider LLM (Opsional)\nGemini -> Groq -> Local Go Fallback"]
    S --> R["Repository Layer\nGORM CRUD + 5 Raw SQL (CTE / Window / FOR UPDATE)"]
    R --> DB[("PostgreSQL 16/18\nNeon Serverless (-pooler) / Docker Lokal\n7 Tabel 3NF + embed.FS Auto-Migration")]
```

### Aturan Dependensi Satu Arah (Backend Go)
- `cmd/server/main.go` → inisialisasi config, pool DB, embedded migration/seeder, dependency injection, dan graceful shutdown (serta entrypoint Serverless di `api/index.go` untuk Vercel).
- `internal/handler` → `internal/service` → `internal/repository` → `internal/db`.
- `internal/model` & `internal/dto` → lapisan daun tanpa ketergantungan ke lapisan di atasnya.
- Seluruh service & repository menerima `context.Context` dari `c.Request.Context()` (tidak pernah meneruskan `*gin.Context`).

---

## 2. Entity Relationship Diagram (7 Tabel 3NF)

```mermaid
erDiagram
    workspaces ||--o{ users : owns
    workspaces ||--o{ sessions : scopes
    workspaces ||--o{ ingredients : owns
    workspaces ||--o{ ingredient_price_logs : audits
    workspaces ||--o{ recipes : owns
    users ||--o{ sessions : authenticates
    users ||--o{ ingredient_price_logs : records
    ingredients ||--o{ ingredient_price_logs : tracks
    ingredients ||--o{ recipe_items : "referenced (RESTRICT)"
    recipes ||--o{ recipe_items : "contains (CASCADE)"
```

### Indeks Strategis
- `idx_ingredients_workspace_id` (`INCLUDE name, purchase_unit, purchase_qty, current_price_idr, yield_pct`) → mendukung *Index-Only Scan* untuk kalkulasi BOM & simulator.
- `idx_recipes_ws_active` (partial index `WHERE is_active = TRUE`) → mempercepat query katalog aktif.
- `idx_recipe_items_ingredient_id` (`INCLUDE usage_qty`) → mempercepat query sensitivitas & pengecekan hapus bahan.
- `idx_price_logs_ws_ing_time` & `idx_price_logs_ws_time` (`changed_at DESC`) → membaca riwayat harga terbaru tanpa *filesort*.

---

## 3. Rumus Matematika Domain (Bebas `float64` Drift)

Seluruh nominal Rupiah disimpan sebagai `BIGINT` (`int64` di Go), sedangkan kuantitas, persentase, dan kalkulasi antara menggunakan `NUMERIC` (PostgreSQL) dan `github.com/shopspring/decimal` (Go) dengan aturan pembulatan seragam **round half away from zero**.

### a. Normalisasi Susut Masak (*Yield Loss*: As Purchased → Edible Portion)
Faktor satuan dasar: `kg → 1000 g`, `L → 1000 ml`, `pcs → 1 pcs`.
$$\text{Qty Efektif} = Q_{\text{beli}} \times F_{\text{satuan}} \times \frac{\text{Yield \%}}{100}$$
$$\text{Biaya Efektif per Unit}(s) = \frac{P_{\text{beli}} \times \max(1 + s/100,\; 0.01)}{\text{Qty Efektif}}$$

### b. HPP Total, Margin Kotor, & 4 Zona Status
$$\text{HPP}_{\text{total}} = \operatorname{RoundHAZ}\!\left(\sum_{i=1}^{n} q_i \cdot C_{\text{efektif}, i}\right) + C_{\text{kemasan}} + C_{\text{overhead}}$$
$$\text{Margin}_{\text{IDR}} = P_{\text{jual}} - \text{HPP}_{\text{total}}, \qquad \text{Margin}_{\%} = \operatorname{RoundHAZ}_{2}\!\left(\frac{\text{Margin}_{\text{IDR}}}{P_{\text{jual}}} \times 100\right)$$

| Status | Rentang `margin_pct` | Makna Operasional |
|---|---|---|
| **SEHAT** | `≥ 30,00%` | Margin aman menutup biaya tetap & ekspansi usaha |
| **WASPADA** | `15,00% – 29,99%` | Rentan tergerus jika harga bahan pokok naik |
| **KRITIS** | `0,01% – 14,99%` | Laba terlalu tipis; lonjakan BEP drastis |
| **RUGI** | `≤ 0,00%` | Harga jual ≤ HPP riil; BEP tak terhingga (`∞`) |

### c. Break-Even Point (BEP) Bulanan
$$\text{BEP}_{\text{porsi}} = \begin{cases} \left\lceil \dfrac{\text{Biaya Tetap Bulanan}}{\text{Margin}_{\text{IDR}}} \right\rceil & \text{jika } \text{Margin}_{\text{IDR}} > 0 \\ \text{null (}\infty\text{)} & \text{jika } \text{Margin}_{\text{IDR}} \le 0 \end{cases}$$

### d. Mesin Rekomendasi Penyesuaian (Aktif jika `margin_pct < target_margin_pct`)
- **Opsi A (Kenaikan Harga *Ceiling* Rp 500):**
  $$P_{\text{rekomendasi}} = \left\lceil \frac{\text{HPP}_{\text{total}} / (1 - M_{\text{target}}/100)}{500} \right\rceil \times 500$$
  Pembulatan *ceiling* menjamin margin aktual selalu `≥ target_margin_pct` sekaligus ramah pecahan kasir F&B Indonesia.
- **Opsi B (Efisiensi Gramasi Bahan Dominan):**
  Memilih bahan berbiaya baris terbesar ($d = \arg\max_i (q_i \cdot C_{\text{efektif},i})$), lalu menurunkan takarannya ke bilangan bulat (`FLOOR`) dengan 3 pagar kewajaran kuliner: satuan dasar bukan `pcs`, takaran baru `> 0`, dan pemotongan `≤ 40%`.

---

## 4. Kontrak REST API (26 Endpoint)

Seluruh respons memakai amplop `{"data": ...}` dan `{"error": {"code": "...", "message": "..."}}`. Diverifikasi otomatis oleh `TestRouterRBACEnforcesOwnerOnlyIsolation` pada `backend/internal/handler/router_rbac_test.go`.

### a. Endpoint Publik (3)
| Method | Endpoint | Rate Limit | Deskripsi |
|---|---|---|---|
| `GET` | `/api/v1/health` | — | Ping PostgreSQL (`db: "up"`) & keep-warm Neon |
| `POST` | `/api/v1/auth/login` | IP Limiter | Verifikasi `bcrypt` + anti-enumerasi + terbitkan cookie `HttpOnly` |
| `POST` | `/api/v1/auth/register` | IP Limiter | Registrasi atomik workspace kosong + akun `OWNER` + opsional akun `STAFF` |

### b. Endpoint Terautentikasi `OWNER` & `STAFF` (4)
| Method | Endpoint | Rate Limit | Deskripsi |
|---|---|---|---|
| `POST` | `/api/v1/auth/logout` | — | Hapus sesi di PostgreSQL + expire cookie |
| `GET` | `/api/v1/auth/me` | — | Profil user & workspace (`monthly_fixed_cost_idr` dikosongkan untuk `STAFF`) |
| `GET` | `/api/v1/staff/recipes` | — | Proyeksi khusus Mode Dapur (takaran & berat mentah batch scaling, 0% data biaya) |
| `POST` | `/api/v1/ai/copilot` | AI Limiter | Taka Copilot AI multi-turn (analisis HPP/aksi 1-klik untuk `OWNER`; *read-only* dapur untuk `STAFF`) |

### c. Endpoint Khusus `OWNER` (19 — seluruhnya `403 Forbidden` untuk `STAFF`)
| Method | Endpoint | Deskripsi |
|---|---|---|
| `PATCH` | `/api/v1/workspace/settings` | Ubah nama usaha / biaya tetap bulanan (BEP) |
| `GET` | `/api/v1/workspace/staff` | Daftar akun Staf Dapur (`STAFF`) pada workspace aktif |
| `POST` | `/api/v1/workspace/staff` | Tambah akun Staf Dapur baru dengan validasi email & password ketat |
| `DELETE` | `/api/v1/workspace/staff/:id` | Hapus akun Staf Dapur dan cabut seluruh sesinya |
| `GET` | `/api/v1/ingredients` | Daftar bahan baku + biaya efektif AP/EP (`?q=`) |
| `POST` | `/api/v1/ingredients` | Tambah bahan + rekam harga awal ke Price Ledger secara atomik |
| `PATCH` | `/api/v1/ingredients/:id` | Update bahan (`ORDER BY id ASC FOR UPDATE`) + log otomatis jika harga berubah |
| `DELETE` | `/api/v1/ingredients/:id` | Hapus bahan (`409 Conflict` + daftar resep jika sedang dipakai) |
| `GET` | `/api/v1/ingredients/:id/price-logs` | Riwayat harga satu bahan baku |
| `GET` | `/api/v1/price-logs` | Buku Besar Harga global (`?ingredient_id=&limit=`) |
| `GET` | `/api/v1/recipes` | Katalog resep + HPP/Margin/BEP dalam 1 Raw SQL CTE (`?status=&q=`) |
| `GET` | `/api/v1/recipes/:id` | Detail BOM per baris (AP vs EP + penalti susut) + rekomendasi |
| `POST` | `/api/v1/recipes` | Buat resep + item BOM dalam 1 transaksi ACID |
| `PUT` | `/api/v1/recipes/:id` | Perbarui resep + replace item BOM secara atomik |
| `PATCH` | `/api/v1/recipes/:id/price` | Terapkan harga jual rekomendasi 1-klik dari Simulator/Copilot |
| `DELETE` | `/api/v1/recipes/:id` | Hapus resep + cascade `recipe_items` |
| `POST` | `/api/v1/simulations/price-shock` | Simulasi multi-bahan dalam 1 round-trip CTE + `jsonb_to_recordset` |
| `GET` | `/api/v1/analytics/sensitivity` | Peringkat bahan paling sensitif (`DENSE_RANK` & `SUM() OVER`) |
| `POST` | `/api/v1/ai/estimate-yield` | Estimasi rendemen layak saji (*cooked yield* USDA) + *Culinary Bounds Sanity Guard* |

---

## 5. Arsitektur Hybrid AI Copilot & USDA Cooked-Yield Guard

- **Failover 3 Lapis (`copilot_service.go`):** `Primary LLM (Gemini 3.5 Flash-Lite)` → `Secondary LLM (Groq / OpenAI-compatible)` → `Local PostgreSQL Analytics (Go)`. Tiap provider dibatasi `http.Client{Timeout: 6s}` agar skenario failover tetap berada di bawah batas *write timeout* HTTP.
- **Anti-Abuse & RBAC Guardrails 3 Lapis (`copilot_actions.go`, `copilot_service.go`):**
  1. **Lapis 1 (0 ms Deterministik):** Menolak prompt *coding*, topik di luar kuliner/Taka, dan pola *prompt injection* sebelum menyentuh DB atau LLM.
  2. **Lapis 2 (Context & Role Isolation):** `STAFF` hanya memuat `ListStaff` (0 query HPP/margin/bahan), memisahkan `systemInstruction` / `role: "system"` dari teks pengguna, serta menyaring riwayat percakapan lewat `SanitizeHistory`.
  3. **Lapis 3 (Output & Action Guard):** Memblokir blok kode pada seluruh respons LLM, memblokir istilah/nominal finansial pada respons `STAFF`, dan menvalidasi setiap `proposed_action` (*Human-in-the-Loop*) agar mutasi data hanya terjadi setelah konfirmasi 1-klik oleh `OWNER`.
- **USDA Cooked-Yield Estimator (`EstimateYield`):** Prompt menyertakan aturan wajib *cooking loss* (penguapan air/lemak 15%–30% untuk protein mentah) + jangkar benchmark lokal, dan dilindungi *deterministic bounds guard* (`minPct`–`maxPct` per kategori) yang otomatis menolak outlier *raw-trimming-only* (misal 95% untuk dada ayam fillet) dan mengembalikan benchmark matang terverifikasi (`78%`, rentang `70%–80%`).

---

## 6. Optimasi Neon Serverless PostgreSQL & Produksi Vercel
- **Single Shared Pool:** GORM memakai `*sql.DB` yang sama dengan Raw SQL `pgx` (`MaxOpenConns=10`, `MaxIdleConns=2`).
- **Anti-Stale Scale-to-Zero:** `SetConnMaxIdleTime(2 * time.Minute)` dan `SetConnMaxLifetime(15 * time.Minute)` berada di bawah batas 5 menit auto-suspend Neon, ditambah *idempotent read retry* pada `io.EOF`/`ErrBadConn`.
- **Kompatibilitas PgBouncer:** `PreferSimpleProtocol: true` + `PrepareStmt: false` mencegah galat `SQLSTATE 42P05`, serta parameter JSON ke `jsonb_to_recordset($2::jsonb)` dikirim sebagai Go `string` (bukan `[]byte`).
- **Vercel Serverless Go:** Menggunakan `GOFLAGS=-buildvcs=false` pada environment build produksi/preview agar kompilasi `./cmd/server` dan fungsi API bebas galat VCS stamping Git.
