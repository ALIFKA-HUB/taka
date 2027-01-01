# Panduan Desain UI/UX, Maskot 3D & Koreografi Demo — Taka

Dokumen ini merangkum sistem desain antarmuka **Taka** berbasis **Botanical Bento** (tiga lapisan warna batu bersemu hijau lembut, aksen hijau hutan pekat, tombol pill `9999px`, tipografi tunggal `Plus Jakarta Sans` dengan `tabular-nums`, **Maskot 3D Taka** interaktif + ikon vektor `TakaMiniIcon`, **Taka Copilot AI** multi-turn di header `Ctrl+K`, **Tur Panduan 6 Langkah**, dan dukungan Light/Dark Mode penuh) yang dioptimalkan untuk keterbacaan tinggi di proyektor, desktop, tablet, maupun mobile (`0px` horizontal overflow).

---

## 1. Sitemap (10 Rute) & Isolasi Peran (`OWNER` vs `STAFF`)

| Rute | Halaman | OWNER | STAFF | Tujuan Utama |
|---|---|---|---|---|
| `/` | Landing Page Publik | Publik | Publik | Hero Maskot 3D Taka (5 trik klik), tombol **Coba Demo Pemilik (1 Klik)**, animasi scroll `#tantangan` acak→rapih, pratinjau dasbor riil, Mini Simulator *Price-Shock*, keamanan, & FAQ |
| `/login` | Masuk & Daftar Usaha Baru | Publik | Publik | Tab **Masuk** (1-klik Demo Owner & Demo Staff) + Tab **Buat Usaha Baru** (wizard 4 langkah: *Email & Sandi* → 3 wawancara singkat + opsional buat akun Staf Dapur) |
| `/dashboard` | Dasbor Utama (12-Col Bento) | Penuh | Redirect → `/recipes` | 4 KPI (Hero gradient + 3 kartu), Analitik Margin, Top 5 Bahan Sensitif, Skenario Pasar, Riwayat Harga, Semi-Ring Gauge, tabel menu, **Tur Panduan 6 Langkah**, & modal **Kelola Tim Dapur** |
| `/simulator` | Simulasi Harga (*Price-Shock*) | Penuh | 403 / Redirect | Split-view slider, 3 preset instan, dukungan `?preset=ayam-cabai` & `?shocks=...`, grafik Normal vs Simulasi, & Sheet Rekomendasi (Opsi A Bulat Rp500 & Opsi B Gramasi) |
| `/recipes` | Resep & Takaran / Mode Dapur | Katalog BOM | **Mode Dapur** | OWNER kelola katalog BOM; STAFF memakai **Kalkulator Batch Scaling** (1×–500×) & **Checklist Timbangan** (0% info modal) |
| `/recipes/new` | Buat Resep Baru | Penuh | Redirect | Rakit resep baru dari nol atau dari *draft* 1-klik Taka Copilot |
| `/recipes/:id` | Editor Detail Resep BOM | Penuh | Redirect | Rakit BOM dengan live receipt HPP, penalti susut masak (AP → EP), dropdown bahan lebar, & saran harga ideal |
| `/ingredients` | Daftar Bahan Baku | Penuh | 403 / Redirect | Kelola harga beli (AP) & rendemen %, tombol **Estimasi Taka** (basis siap saji USDA), pratinjau EP live, & tautan ke Riwayat Harga |
| `/ledger` | Riwayat Harga (*Price Ledger*) | Penuh | 403 / Redirect | Jejak audit kronologis perubahan harga dengan filter per bahan |
| `/guide` | Panduan & Istilah In-App | Penuh | Mode Dapur | Penjelasan rumus AP → EP, alur kerja, & arsitektur langsung di dalam aplikasi |

---

## 2. Design System (Botanical Bento · Light Default + Dark Mode)

| Peran Token | Light Mode | Dark Mode | Catatan Penerapan |
|---|---|---|---|
| Outer Ground (`--background`) | `#E9EBE9` | `#0A0E0B` | Latar terluar membingkai sidebar, header, dan panel utama |
| Bento Well (`--muted`) | `#F5F6F5` | `#111712` | Permukaan sidebar, top bar, dan panel utama (`rounded-[26px]`) |
| Card Surface (`--card`) | `#FDFDFC` | `#172019` | Kartu tanpa border kasar (`rounded-[20px]`), dipisahkan lewat tonal & soft shadow |
| Teks Primer / Sekunder (`--foreground` / `--muted-foreground`) | `#131A15` / `#646D67` | `#E7EEE9` / `#9BA69F` | Tinta bersemu hijau hutan; tidak pernah menggunakan hitam `#000` atau putih `#FFF` murni |
| Aksen Forest Ramp (`--fy-700` → `--fy-950`) | `#1D7347` → `#0D3521` | `#1D7347` / `#7DAA8D` | Gradien tombol utama, indikator navigasi aktif, dan hero card 135deg |
| Dark Swirl Surface (`--fy-deep`) | `#071D12` | `#071D12` | Kartu aksen cincin konsentris pada panel Login, Skenario Pasar, & live HPP |
| Diagonal Hatch (`--fy-hatch`) | `#8D9A92` | `#5F6D65` | Pola arsir `-45deg` untuk bar di bawah ambang sehat & segmen Kritis/Rugi pada gauge |
| Semantik `Sehat` (`6px` inset badge) | `#165736` / `#E2ECE5` | `#7DAA8D` / `#1C3224` | Margin `≥ 30%` + ikon `CheckCircle2` |
| Semantik `Waspada` (`6px` inset badge) | `#945A06` / `#FDF3E2` | `#F0B45A` / `rgba(240,180,90,0.12)` | Margin `15%–29,99%` + ikon `AlertTriangle` |
| Semantik `Kritis` & `Rugi` (`6px` inset badge) | `#C23B3B` / `#FDECEB` | `#F39191` / `rgba(243,145,145,0.12)` | Margin `< 15%` / `≤ 0%` + ikon `TrendingDown` / `AlertOctagon` |

### Tipografi, Maskot 3D, Motion & Responsivitas
- **Tipografi Tunggal:** `Plus Jakarta Sans` dengan `font-variant-numeric: tabular-nums lining-nums` agar angka Rupiah, persentase, gramasi, dan BEP sejajar vertikal tanpa bergetar.
- **Maskot 3D Taka & `TakaMiniIcon`:** Dibangun dengan Three.js prosedural tanpa file `.glb` eksternal (`taka-stage` ~9,8 kB), memiliki **5 trik klik acak** (`spin-hop`, `wave-balance`, `double-bounce`, `peek-wink`, `weigh-check`), **4 tingkah idle spontan**, drag putar 360°, auto-pause saat di luar layar, dan ikon vektor mini `TakaMiniIcon` menggantikan seluruh ikon sparkle generik.
- **Motion:** Kurva `cubic-bezier(0.22, 1, 0.36, 1)`, animasi scroll `#tantangan` (*acak-acakan* saat masuk layar → *rapih sejajar* saat di tengah section dengan `overflow-x-clip`), menghormati `prefers-reduced-motion`; grafik Simulator tetap `isAnimationActive={false}` agar 60fps.
- **Responsif Terverifikasi (`0px` Overflow):** Lulus verifikasi di `390×844` (Mobile), `768×1024` (Tablet), `1024×768` (Laptop kecil), dan `1440×900` (Desktop).

---

## 3. Koreografi Demo "30-Second Aha! Moment"

1. **Detik 00–05 (`/` → `/dashboard`):** Dari Landing Page (tunjukkan Maskot 3D Taka & animasi `#tantangan` acak→rapih), klik **"Coba Demo Pemilik (1 Klik)"** langsung masuk ke Dasbor Kesehatan Margin tanpa isi form.
2. **Detik 05–12 (`/simulator`):** Klik kartu *Skenario Pasar* atau buka **Simulasi Harga** → pilih preset **"Ayam +25% & Cabai +80%"**.
3. **Detik 12–22 (Visual Shock & Solusi Terukur):** *Nasi Ayam Geprek Sambal Rawit* langsung anjlok dari `Waspada (22,49%)` ke `Kritis (4,14%)` dan BEP melonjak **5,4×** (`1.144 → 6.216 porsi/bulan`). Klik **"Lihat Rekomendasi"** → Opsi A menawarkan naik harga ke **Rp 24.000** (Bulat Rp500, margin pulih ke **30,10%**) dengan 1-klik terapkan.
4. **Detik 22–30 (Taka Copilot & Mode Dapur STAFF):** Tekan `Ctrl+K` untuk mengetes **Taka Copilot AI** (multi-turn, kartu aksi 1-klik, & guardrail blokir kode Python di 0 ms), lalu masuk **Demo Staf** untuk membuktikan Mode Dapur *Batch Scaling* (`10 Porsi`) dengan 0% kebocoran modal di UI maupun Network.

---

## 4. Bukti Visual & Laporan E2E Lengkap (25 Tangkapan Layar Live)

Seluruh alur dari POV Pemilik Baru, Pemilik Demo, Staf Dapur, Mobile, hingga audit juri terdokumentasi interaktif pada **[docs/e2e-roles/index.html](e2e-roles/index.html)**.

| Cuplikan Layar Live | Cuplikan Layar Live |
|---|---|
| ![Landing Hero & Maskot 3D](e2e-roles/screenshots/fix-1.png) | ![Dasbor Utama Pemilik](e2e-roles/screenshots/10.png) |
| ![Simulator Price-Shock](e2e-roles/screenshots/14.png) | ![Rekomendasi Bulat Rp500](e2e-roles/screenshots/15.png) |
| ![Taka Copilot Multi-Turn](e2e-roles/screenshots/16.png) | ![Guardrail Anti-Abuse 0ms](e2e-roles/screenshots/17.png) |
| ![Mode Dapur Staff 10 Porsi](e2e-roles/screenshots/19.png) | ![Mobile 390x844 Live](e2e-roles/screenshots/21.png) |
