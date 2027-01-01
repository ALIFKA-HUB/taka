# Taka

**Intelijen HPP Resep (BOM Costing), Normalisasi Susut Masak (*Yield-Loss*), Simulator *What-If* Price-Shock, & Hybrid AI Copilot untuk UMKM Kuliner dan Teaching Factory (TEFA) SMK**

> **Live Demo Produksi:** **[https://taka-murex.vercel.app](https://taka-murex.vercel.app)**
> Langsung klik **"Coba Demo Pemilik (1 Klik)"** di halaman utama tanpa perlu isi form, atau klik **"Buat Usaha Baru"** untuk memulai ruang kerja kosong dari nol.

Dibangun untuk **Traspac Competition 2027** (Kategori Web/Mobile Apps — Sub-tema **Keuangan**) dengan **Go (Gin + GORM + Raw SQL `pgx` + `shopspring/decimal`)**, **PostgreSQL** (lokal Docker & **Neon Serverless**), **Hybrid Taka Copilot AI** (failover 3 lapis `Gemini -> Groq -> Analitik DB Lokal`), dan **React (Vite + TypeScript + Tailwind CSS + Recharts + Motion + Three.js + Zod)**.

---

## Masalah yang Diselesaikan
Banyak UMKM kuliner dan unit Teaching Factory (TEFA) SMK mengalami fenomena *"jualan ramai tetapi kas habis"* akibat dua kebocoran struktural:
1. **Salah hitung modal tanpa susut masak (*yield loss*):** Menghitung modal dari berat mentah (*As Purchased*) alih-alih berat bersih layak saji (*Edible Portion* termasuk susut kupas & pemasakan 15%–30%), sehingga modal per porsi meleset diam-diam.
2. **Keterlambatan respons saat harga bahan pokok melonjak:** Spreadsheet manual tidak mampu merambatkan kenaikan harga ayam/cabai/minyak ke seluruh katalog resep secara serentak untuk mengevaluasi titik impas (**BEP**) dan rekomendasi harga jual.

---

## Tangkapan Layar Aplikasi (Live Production)

> Dokumentasi pengujian **End-to-End & Audit POV Juri (25 screenshot live)** tersedia di **[docs/e2e-roles/index.html](docs/e2e-roles/index.html)**.

| Landing Page, Maskot 3D & Pratinjau Riil (`/`) | Dasbor Kesehatan Margin & Sensitivitas (`/dashboard`) |
|---|---|
| ![Landing Hero Taka](docs/e2e-roles/screenshots/fix-1.png) | ![Dasbor Kesehatan Margin](docs/e2e-roles/screenshots/10.png) |

| Simulator Price-Shock (Ayam +25% & Cabai +80%) | Rekomendasi Aksi Opsi A (Bulat Rp500) & Opsi B |
|---|---|
| ![Simulator Price-Shock](docs/e2e-roles/screenshots/14.png) | ![Rekomendasi Aksi Simulator](docs/e2e-roles/screenshots/15.png) |

| Detail Resep BOM & Penalti Susut Masak | Taka Copilot AI (Multi-Turn, Failover & 1-Klik Aksi) |
|---|---|
| ![Detail Resep BOM](docs/e2e-roles/screenshots/13.png) | ![Taka Copilot AI](docs/e2e-roles/screenshots/16.png) |

| Daftar Usaha Baru 4 Langkah & Validasi Ketat | Tur Panduan Interaktif 6 Langkah (Auto-Scroll) |
|---|---|
| ![Daftar Usaha Baru](docs/e2e-roles/screenshots/3.png) | ![Tur Panduan Interaktif](docs/e2e-roles/screenshots/5.png) |

| Mode Dapur STAFF (Batch Scaling · 0% Bocor HPP) | Tampilan Mobile Responsif (`0px` Overflow) |
|---|---|
| ![Mode Dapur Staff](docs/e2e-roles/screenshots/19.png) | ![Tampilan Mobile Live](docs/e2e-roles/screenshots/21.png) |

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
> Migrasi skema 7 tabel (`001_init_schema.sql` dengan `pg_advisory_xact_lock`) dan seeder idempoten *"TEFA Kuliner & Kedai Nusantara"* berjalan otomatis saat server start (`AUTO_SEED=true` atau flag `-seed`).
>
> **Taka Copilot AI (Hybrid 3-Layer):** Isi `GEMINI_API_KEY` dan/atau `GROQ_API_KEY` pada `backend/.env` untuk mengaktifkan dual-provider failover otomatis (`Gemini -> Groq -> Analitik DB Lokal`, prioritas dapat dibalik via `AI_PRIMARY_PROVIDER=groq`, dan `GROQ_BASE_URL` juga kompatibel dengan Ollama lokal). Jika dibiarkan kosong, Taka Copilot tetap berjalan 100% memakai mesin analitik PostgreSQL lokal.

### 4. Jalankan Frontend React di terminal kedua
```bash
cd frontend && npm ci && npm run dev
```

Buka **`http://localhost:5173`** *(gunakan `localhost`, bukan `127.0.0.1`, agar cookie sesi `HttpOnly` konsisten)*.
Health check API: **`http://localhost:8080/api/v1/health`**.

> *Catatan deploy Vercel:* Pada lingkungan build Git Vercel, pastikan `GOFLAGS=-buildvcs=false` terpasang di environment variables agar kompilasi Go Serverless tidak terkendala stamping VCS Git.

---

## Akun Demo Siap Pakai & Daftar Usaha Baru

Workspace demo: **TEFA Kuliner & Kedai Nusantara** (`monthly_fixed_cost_idr = Rp 4.500.000/bulan`, 8 bahan baku terkalibrasi, 5 menu aktif, 6 entri Riwayat Harga).

| Mode / Peran | Akses / Kredensial (Demo) | Cakupan Akses |
|---|---|---|
| **Demo Pemilik (`OWNER`)** | `owner@takarmargin.id` / `TakarDemo2027!` *(atau klik 1 tombol di `/` & `/login`)* | Akses penuh: Dasbor Margin, Simulator Harga, Resep & Takaran (BOM), Daftar Bahan, Riwayat Harga, Pengaturan Biaya Tetap, & Kelola Tim Dapur |
| **Demo Staf (`STAFF`)** | `staff@takarmargin.id` / `TakarDemo2027!` *(tombol 1-klik di `/login`)* | Mode Dapur *Read-Only* (`/recipes`): Kalkulator *Batch Scaling* (1×–500×) & Checklist Timbangan dengan **0% akses HPP, margin, atau harga bahan** |
| **Buat Usaha Baru** | Tab **"Buat Usaha Baru"** di `/login?mode=register` | Registrasi 4 langkah (*Email & Kata Sandi* → 3 wawancara singkat + opsional buat akun Staf Dapur) yang langsung menyiapkan ruang usaha kosong terisolasi + **Tur Panduan 6 Langkah** |

> *Catatan produksi: Nonaktifkan `AUTO_SEED=false` dan ganti kredensial demo sebelum deployment publik.*

---

## Fitur Inti & Keunggulan Teknis

1. **Master Bahan Baku, Estimasi Rendemen AI & Recipe BOM Builder**
   - Mengonversi harga beli mentah (*As Purchased*) ke biaya efektif layak saji (*Edible Portion*) menggunakan `shopspring/decimal` + `BIGINT` Rupiah + PostgreSQL `NUMERIC` (bebas galat `float64` IEEE-754).
   - Tombol **"Estimasi Taka"** (`POST /api/v1/ai/estimate-yield`) menyarankan rendemen berbasis standar masak USDA (memasukkan trimming + *cooking loss* penguapan air 20%–30% untuk protein mentah) lengkap dengan **Culinary Bounds Sanity Guard** agar jawaban AI tidak melenceng ke raw-trimming-only.
2. **Simulator *What-If* Price-Shock & Mesin Rekomendasi Menu**
   - Mengevaluasi dampak lonjakan multi-bahan lintas seluruh katalog resep dalam **1 round-trip PostgreSQL** memakai Raw SQL **CTE + `jsonb_to_recordset` + `ROW_NUMBER()`**.
   - Menampilkan perbandingan HPP, margin, BEP bulanan (`CEIL(FixedCost / Margin)`), **Opsi A** (kenaikan harga dibulatkan *ceiling* ke kelipatan **Rp 500** terdekat + tombol terapkan 1-klik), dan **Opsi B** (efisiensi gramasi bahan dominan ≤ 40%).
   - Optimasi UI 60fps: `useDeferredValue` + debounce 120 ms + `AbortController` + Recharts `isAnimationActive={false}`.
3. **Riwayat Harga (Price Ledger ACID) & Dasbor Sensitivitas**
   - Transaksi ACID dengan `SELECT ... ORDER BY id ASC FOR UPDATE` menjamin setiap perubahan harga bahan tercatat otomatis ke `ingredient_price_logs` tanpa *lost update* maupun *deadlock*.
   - Peringkat sensitivitas bahan baku dihitung langsung di database memakai PostgreSQL Window Functions (`DENSE_RANK() OVER` dan `SUM() OVER ()`).
4. **Taka Copilot AI (Hybrid 3-Layer + Guardrail 3 Lapis)**
   - Terintegrasi di kolom pencarian header (`Ctrl+K`) dengan riwayat percakapan **multi-turn**, failover otomatis `Gemini -> Groq -> Analitik DB Lokal`, serta **kartu konfirmasi aksi 1-klik (*Human-in-the-Loop*)** untuk membantu input bahan baru, update harga, ubah biaya tetap, atau membuat draft resep.
   - Dilengkapi **guardrail anti-abuse 3 lapis** (memblokir prompt coding, out-of-topic, & prompt injection di 0 ms sebelum menyentuh DB/LLM) serta isolasi RBAC ketat (akun `STAFF` hanya bisa menghitung *batch scaling* & SOP dapur tanpa pernah membocorkan data finansial).
5. **Onboarding Multi-Tenant, Manajemen Tim Dapur & Pengalaman Interaktif**
   - Registrasi usaha baru 4 langkah dengan validasi email & checklist kekuatan kata sandi live, modal **Kelola Tim Dapur** oleh Owner, **Tur Panduan Interaktif 6 Langkah** (auto-scroll + sorotan sidebar + tombol `Lewati Tur`), **Maskot 3D Taka** interaktif (Three.js prosedural ringan `~9.8 kB` dengan 5 trik klik & 4 tingkah idle), animasi scroll `#tantangan` acak-acakan → rapih, serta dukungan Light/Dark Mode penuh dan responsif (`0px` overflow di mobile, tablet, & desktop).

### Skema 7 Tabel PostgreSQL
`workspaces` · `users` · `sessions` · `ingredients` · `ingredient_price_logs` · `recipes` · `recipe_items`

### Dokumentasi Lengkap Proyek (`docs/`)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arsitektur end-to-end, ERD 7 tabel PostgreSQL, rumus matematika presisi, kontrak **26 endpoint REST API**, arsitektur Hybrid AI Copilot, dan optimasi Neon Serverless.
- [docs/UI_UX_GUIDE.md](docs/UI_UX_GUIDE.md) — Sitemap **10 rute**, Design System **Botanical Bento** (Light + Dark Mode), Maskot 3D Taka, Tur 6 Langkah, dan koreografi demo 30 detik.
- [docs/SECURITY.md](docs/SECURITY.md) — Peta Bukti Keamanan untuk Juri (`< 30 detik/item` verifikasi).
- [docs/TECHNICAL_DECISIONS.md](docs/TECHNICAL_DECISIONS.md) — Architecture Decision Records (trade-off stack) & 16 FAQ teknis bedah kode.
- [docs/e2e-roles/index.html](docs/e2e-roles/index.html) — Laporan Pengujian End-to-End & Audit POV Juri (25 tangkapan layar live produksi).

---

## Menjalankan Pengujian & Pengecekan Kualitas Kode
```bash
# Unit test & vet Go (pricing engine, RBAC 19 route OWNER, CSRF, Rate Limiter, Copilot 3-layer guardrail & USDA yield guard)
cd backend && go vet ./... && go test -v ./...

# Pengecekan format, lint, typecheck, dan production build Frontend
cd frontend && npm run format:check && npm run lint && npm run typecheck && npm run build
```
