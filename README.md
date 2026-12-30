# Taka

**Intelijen HPP Resep (BOM Costing), Normalisasi Yield-Loss, Simulator What-If Price-Shock, & Hybrid AI Copilot untuk UMKM Kuliner dan Teaching Factory (TEFA) SMK**

Dibangun untuk **Traspac Competition 2027** (Kategori Web/Mobile Apps — Sub-tema **Keuangan**) dengan **Go (Gin + GORM + Raw SQL `pgx` + `shopspring/decimal`)**, **PostgreSQL** (kompatibel penuh lokal Docker & Neon Serverless), **Hybrid Taka Copilot AI** (Gemini API opsional + mesin analitik lokal berbasis data DB aktual), dan **React (Vite + TypeScript + Tailwind CSS + Recharts + Motion + Zod)**.

---

## Masalah yang Diselesaikan
Banyak UMKM kuliner dan unit Teaching Factory (TEFA) SMK mengalami fenomena *"jualan ramai tetapi kas habis"* akibat dua kebocoran struktural:
1. **Salah hitung modal tanpa susut masak (*yield loss*):** Menghitung modal dari berat mentah (*As Purchased*) alih-alih berat layak saji (*Edible Portion*), sehingga biaya bahan riil meleset 15%–25%.
2. **Keterlambatan respons saat harga bahan pokok melonjak:** Spreadsheet manual tidak mampu merambatkan kenaikan harga ayam/cabai/minyak ke seluruh katalog resep secara serentak untuk mengevaluasi titik impas (**BEP**) dan rekomendasi harga jual.

---

## Tangkapan Layar Aplikasi (Live Screenshots)

| Dasbor Kesehatan Margin & Sensitivitas | Simulator Price-Shock (Ayam +25% & Cabai +80%) |
|---|---|
| ![Dasbor Kesehatan Margin](docs/screenshots/02-dashboard.png) | ![Simulator Price-Shock](docs/screenshots/03-simulator-shock.png) |

| Rekomendasi Opsi A (Ceiling Rp500) & Opsi B | Recipe BOM Builder & Penalti Yield-Loss |
|---|---|
| ![Rekomendasi Aksi Simulator](docs/screenshots/04-simulator-recommendation.png) | ![Recipe BOM Builder](docs/screenshots/05-recipe-bom.png) |

| Master Bahan Baku (AP vs EP) | Buku Besar Harga (Price Ledger ACID) |
|---|---|
| ![Master Bahan Baku](docs/screenshots/06-ingredients.png) | ![Price Ledger](docs/screenshots/07-price-ledger.png) |

| Mode Dapur STAFF (Batch Scaling · 0% Bocor HPP) | Panduan & Rumus In-App (`/guide`) |
|---|---|
| ![Mode Dapur Staff](docs/screenshots/08-staff-kitchen.png) | ![Panduan In-App](docs/screenshots/09-guide.png) |

---

## Prasyarat
- **Go 1.25+** (direkomendasikan 1.26+)
- **Node.js 20+** & `npm`
- **Opsi A (Lokal Offline):** Docker Desktop / Docker Engine dengan Compose v2 (`docker compose`)
- **Opsi B (Cloud Serverless):** Akun PostgreSQL **Neon Serverless** (tanpa perlu Docker)

---

## Instalasi & Menjalankan Lokal (< 5 Menit, 4 Perintah)

### 1. Clone repositori & salin template environment
```bash
git clone https://github.com/ALIFKA-HUB/taka.git && cd taka
cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env
```
*Windows PowerShell:*
```powershell
Copy-Item backend\.env.example backend\.env; Copy-Item frontend\.env.example frontend\.env
```

### 2. Siapkan Database PostgreSQL (Pilih Opsi A atau Opsi B)
* **Opsi A — PostgreSQL 16 Lokal via Docker Compose:**
  ```bash
  docker compose up -d --wait
  ```
* **Opsi B — Neon Serverless (tanpa Docker):**
  Isi `DATABASE_URL` (endpoint `-pooler`) dan `DIRECT_DATABASE_URL` pada `backend/.env` menggunakan connection string Neon Anda.

### 3. Jalankan Backend API Go (auto-migration 7 tabel + seeder demo otomatis via `embed.FS`)
```bash
cd backend && go run ./cmd/server
```
> Migrasi skema 7 tabel (`001_init_schema.sql` dengan `pg_advisory_xact_lock`) dan seeder idempoten *"TEFA Kuliner & Kedai Nusantara"* langsung berjalan otomatis saat server start (`AUTO_SEED=true` atau flag `-seed`).
>
> **Taka Copilot AI (Hybrid 3-Layer):** Isi `GEMINI_API_KEY` dan/atau `GROQ_API_KEY` pada `backend/.env` untuk mengaktifkan dual-provider failover otomatis (`Gemini -> Groq -> Local Analytics Go`, prioritas bisa dibalik lewat `AI_PRIMARY_PROVIDER=groq`, dan `GROQ_BASE_URL` juga kompatibel dengan Ollama lokal), atau biarkan kosong agar Taka Copilot tetap berjalan 100% memakai mesin analitik PostgreSQL lokal.

### 4. Jalankan Frontend React di terminal kedua
```bash
cd frontend && npm ci && npm run dev
```

Buka **`http://localhost:5173`** *(gunakan `localhost`, bukan `127.0.0.1`, agar cookie sesi `HttpOnly` konsisten)*.
Health check API: **`http://localhost:8080/api/v1/health`**.

---

## Akun Demo Siap Pakai (Tombol 1-Klik Tersedia di `/login`)

Workspace demo: **TEFA Kuliner & Kedai Nusantara** (`monthly_fixed_cost_idr = Rp 4.500.000/bulan`, 8 bahan baku terkalibrasi, 5 menu aktif, 6 entri Price Ledger).

| Peran | Email | Password (Demo Lokal) | Cakupan Akses |
|---|---|---|---|
| **OWNER** | `owner@takarmargin.id` | `TakarDemo2027!` | Akses penuh: Dasbor Margin, Simulator Price-Shock, Resep & BOM, Master Bahan, Buku Besar Harga, Pengaturan Biaya Tetap |
| **STAFF** | `staff@takarmargin.id` | `TakarDemo2027!` | Mode Dapur Read-Only (`/recipes`): Kalkulator Batch Scaling & Checklist Timbangan tanpa akses HPP, margin, atau harga bahan |

> *Catatan produksi: Nonaktifkan `AUTO_SEED=false` dan ganti kredensial sebelum deployment publik.*

---

## Fitur Inti MVP, Maskot & Hybrid Taka Copilot

1. **Master Bahan Baku & Recipe BOM Builder (Normalisasi Yield-Loss)**
   - Mengonversi harga beli (*As Purchased*) ke biaya efektif layak saji (*Edible Portion*) menggunakan `shopspring/decimal` + `BIGINT` Rupiah + PostgreSQL `NUMERIC` (bebas IEEE-754 `float64` drift), dilengkapi tombol **"Estimasi Taka"** (`POST /api/v1/ai/estimate-yield`) untuk menyarankan rendemen kuliner standar.
2. **Simulator What-If Price-Shock & Mesin Rekomendasi Menu**
   - Mengevaluasi dampak lonjakan multi-bahan lintas seluruh katalog resep dalam **1 round-trip PostgreSQL** menggunakan Raw SQL **CTE + `jsonb_to_recordset` + `ROW_NUMBER()`**.
   - Menyajikan perbandingan HPP, margin, BEP bulanan (`CEIL(FixedCost / Margin)`), **Opsi A** (kenaikan harga dibulatkan *ceiling* ke kelipatan Rp 500 terdekat), **Opsi B** (efisiensi gramasi bahan dominan ≤ 40%), serta saran strategi bisnis dari **Taka Copilot**.
   - Optimasi UI 60fps: `useDeferredValue` + debounce 120 ms + `AbortController` + Recharts `isAnimationActive={false}`.
3. **Buku Besar Riwayat Harga (Price Ledger) & Dasbor Sensitivitas**
   - Transaksi ACID dengan `SELECT ... ORDER BY id ASC FOR UPDATE` memastikan setiap perubahan harga bahan tercatat otomatis ke `ingredient_price_logs` tanpa *lost update* maupun *deadlock*.
   - Analitik sensitivitas bahan baku memakai PostgreSQL Window Functions (`DENSE_RANK() OVER` dan `SUM() OVER ()`).
4. **Taka Copilot AI & Maskot Interaktif (`POST /api/v1/ai/copilot`)**
   - Terintegrasi langsung di kolom pencarian pill header (`Ctrl+K`) dengan maskot SVG **Taka** (biji/daun hijau hutan bertimbangan seimbang yang ekspresinya berubah mengikuti status margin: `happy`, `calm`, `thinking`, `alert`, `panic`).
   - Memahami skenario simulasi bahasa natural (*"Simulasi ayam naik 25% dan cabai +80%"*) lengkap dengan tombol 1-klik membuka slider di Simulator, serta menerapkan isolasi RBAC ketat (akun `STAFF` hanya bisa bertanya batch scaling & SOP dapur tanpa pernah menyentuh data HPP/margin).

### Skema 7 Tabel PostgreSQL
`workspaces` · `users` · `sessions` · `ingredients` · `ingredient_price_logs` · `recipes` · `recipe_items`

### Dokumentasi Lengkap Proyek (`docs/`)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arsitektur end-to-end, ERD 7 tabel PostgreSQL, rumus matematika presisi, kontrak 19 endpoint REST API, dan optimasi Neon Serverless.
- [docs/UI_UX_GUIDE.md](docs/UI_UX_GUIDE.md) — Sitemap 8 halaman, Design System **Botanical Bento** (Light + Dark Mode), Maskot Taka, Taka Copilot, dan koreografi demo 30 detik.
- [docs/SECURITY.md](docs/SECURITY.md) — Peta Bukti Keamanan untuk Juri (< 30 detik/item verifikasi).
- [docs/TECHNICAL_DECISIONS.md](docs/TECHNICAL_DECISIONS.md) — Architecture Decision Records (trade-off stack) & 15 FAQ teknis bedah kode.

---

## Menjalankan Pengujian & Pengecekan Kualitas Kode
```bash
# Unit test Go (4 skenario angka terverifikasi + edge cases + CSRF + Rate Limiter + bcrypt)
cd backend && go vet ./... && go test -v ./...

# Pengecekan format, lint, typecheck, dan production build Frontend
cd frontend && npm run format:check && npm run lint && npm run typecheck && npm run build
```
