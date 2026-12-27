# Panduan Desain UI/UX, Maskot & Koreografi Demo — Taka

Dokumen ini merangkum sistem desain antarmuka **Taka** berbasis **Botanical Bento** (tiga lapisan warna batu bersemu hijau lembut, aksen hijau hutan pekat, tombol pill 9999px, tipografi tunggal `Plus Jakarta Sans` dengan `tabular-nums`, maskot SVG ekspresif, **Taka Copilot AI** terintegrasi di search bar header, dan dukungan Light/Dark Mode penuh) yang dioptimalkan untuk keterbacaan tinggi di layar proyektor maupun desktop, serta alur *"30-Second Aha! Moment"*.

---

## 1. Sitemap & Isolasi Peran (`OWNER` vs `STAFF`)

| Rute | Halaman | OWNER | STAFF | Tujuan Utama |
|---|---|---|---|---|
| `/login` | Gerbang Masuk & Demo Cepat | Publik | Publik | Panel concentric-ring forest + form login & tombol 1-klik **Demo Owner** & **Demo Staff** |
| `/dashboard` | Dasbor Margin (12-Col Bento) | Penuh | Redirect → `/recipes` | 4 KPI (Hero gradient + 3 kartu lift), Analitik Pill-Bar, Top 5 Bahan Sensitif, Kartu Skenario Swirl, Price Ledger, Semi-Ring Gauge, & tabel menu |
| `/simulator` | Simulator Price-Shock | Penuh | 403 / Redirect | Split-view slider, 3 preset instan, dukungan `?preset=ayam-cabai`, grafik Normal vs Simulasi, Sheet Rekomendasi |
| `/recipes` | Katalog Resep / Mode Dapur | Katalog BOM | **Mode Dapur** | OWNER kelola BOM; STAFF memakai **Batch Scaling** & **Checklist Timbangan** |
| `/recipes/:id` | Recipe BOM Builder | Penuh | Redirect | Rakit BOM dengan live receipt swirl HPP, pill meter HPP vs Laba, penalti yield loss, dan saran harga ideal |
| `/ingredients` | Master Bahan Baku | Penuh | 403 / Redirect | Kelola harga AP & rendemen %, pratinjau EP live, tautan langsung ke Price Ledger |
| `/ledger` | Buku Besar Harga | Penuh | 403 / Redirect | Jejak audit kronologis perubahan harga dengan filter per bahan |
| `/guide` | Panduan & Rumus In-App | Penuh | Mode Dapur | Dokumentasi rumus, alur kerja, & arsitektur langsung di dalam aplikasi |

---

## 2. Design System (Botanical Bento · Light Default + Dark Mode)

| Peran Token | Light Mode | Dark Mode | Catatan Penerapan |
|---|---|---|---|
| Outer Ground (`--background`) | `#E9EBE9` | `#0A0E0B` | Latar terluar dengan margin 14px membingkai sidebar, header, dan panel utama |
| Bento Well (`--muted`) | `#F5F6F5` | `#111712` | Permukaan sidebar, top bar, dan panel utama (`rounded-[26px]`) |
| Card Surface (`--card`) | `#FDFDFC` | `#172019` | Kartu tanpa border kasar (`rounded-[20px]`), dipisahkan lewat tonal & soft shadow |
| Teks Primer / Sekunder (`--foreground` / `--muted-foreground`) | `#131A15` / `#646D67` | `#E7EEE9` / `#9BA69F` | Tinta bersemu hijau hutan; tidak pernah menggunakan hitam `#000` atau putih `#FFF` murni |
| Aksen Forest Ramp (`--fy-700` → `--fy-950`) | `#1D7347` → `#0D3521` | `#1D7347` / `#7DAA8D` | Gradien vertikal tombol utama, garis navigasi aktif 5px, dan hero card 135deg |
| Dark Swirl Surface (`--fy-deep`) | `#071D12` | `#071D12` | Kartu aksen cincin konsentris pada sidebar, panel Login, Skenario Pasar, & live HPP |
| Diagonal Hatch (`--fy-hatch`) | `#8D9A92` | `#5F6D65` | Pola arsir `-45deg` untuk bar di bawah ambang sehat, segmen Kritis/Rugi pada gauge, dan proporsi laba |
| Semantik `Sehat` (`6px` inset badge) | `#165736` / `#E2ECE5` | `#7DAA8D` / `#1C3224` | Margin `≥ 30%` + ikon `CheckCircle2` |
| Semantik `Waspada` (`6px` inset badge) | `#B06D0A` / `#FDF3E2` | `#F0B45A` / `rgba(240,180,90,0.12)` | Margin `15%–29,99%` + ikon `AlertTriangle` |
| Semantik `Kritis` & `Rugi` (`6px` inset badge) | `#C23B3B` / `#FDECEB` | `#F39191` / `rgba(243,145,145,0.12)` | Margin `< 15%` / `≤ 0%` + ikon `TrendingDown` / `AlertOctagon` |

### Tipografi, Bentuk & Motion
- **Tipografi Tunggal:** `Plus Jakarta Sans` bobot `400`, `500`, dan `600` (tanpa bobot `700+`) dengan `font-variant-numeric: tabular-nums lining-nums` di seluruh tampilan agar angka Rupiah, persentase, gramasi, dan BEP sejajar vertikal tanpa bergetar.
- **Hierarki Radius:** `26px` (shell panel) → `20px` (kartu & dialog) → `14px` (input form & blok list) → `6px` (status badge) → `9999px` (tombol, chip, search bar, segmented filter, pill bar).
- **Motion:** Kurva `cubic-bezier(0.22, 1, 0.36, 1)` tanpa pantulan berlebih, menghormati `<MotionConfig reducedMotion="user">`; grafik Simulator tetap `isAnimationActive={false}` agar 60fps saat drag slider.

---

## 3. Koreografi Demo "30-Second Aha! Moment"

1. **Detik 00–05 (`/login` → `/dashboard`):** Klik **Demo Owner** lalu **Masuk**. 4 kartu KPI (dengan Hero card 135deg), Analitik Margin Pill-Bar, Top 5 Bahan Sensitif, Kartu Skenario Pasar Swirl, dan Semi-Ring Gauge langsung terlihat.
2. **Detik 05–12 (`/simulator`):** Klik tombol **Play** di kartu *Skenario Pasar* (atau buka **Simulator** lalu klik preset **"Lonjakan Ayam (+25%) & Cabai (+80%)"**).
3. **Detik 12–22 (Visual Shock):** Grafik langsung bergerak mulus 60fps tanpa flicker. *Nasi Ayam Geprek Sambal Rawit* anjlok dari `Waspada (22,49%)` ke `Kritis (4,14%)` dan BEP melonjak **5,4×** dari `1.144` menjadi `6.216 porsi/bulan`.
4. **Detik 22–30 (Solusi Terukur & Isolasi Dapur):** Klik **"Rekomendasi"** → Opsi A menawarkan naik harga ke **Rp 24.000** (margin pulih ke **30,10%**) dengan tombol 1-klik **"Terapkan Harga Rp 24.000"**, sedangkan Opsi B otomatis ditandai *Tidak Disarankan*. Lalu uji tombol **Mode Gelap** di header dan login sebagai **Demo Staff** untuk membuktikan Mode Dapur Batch Scaling dengan 0% kebocoran data finansial di tab Network.

---

## 4. Galeri Tangkapan Layar Lengkap (9 Layar)

### 1. Gerbang Masuk & Akses Demo Cepat (`/login`)
![Halaman Login Taka](screenshots/01-login.png)

### 2. Dasbor Kesehatan Margin & Top 5 Bahan Sensitif (`/dashboard`)
![Dasbor Kesehatan Margin](screenshots/02-dashboard.png)

### 3. Simulator What-If Price-Shock — Preset Ayam +25% & Cabai +80% (`/simulator`)
![Simulator Price-Shock](screenshots/03-simulator-shock.png)

### 4. Panel Sheet Rekomendasi Opsi A (Ceiling Rp500) & Opsi B (Gramasi)
![Rekomendasi Simulator](screenshots/04-simulator-recommendation.png)

### 5. Recipe BOM Builder & Live Receipt Penalti Yield-Loss (`/recipes/2`)
![Recipe BOM Builder](screenshots/05-recipe-bom.png)

### 6. Master Bahan Baku & Konversi Biaya Efektif EP (`/ingredients`)
![Master Bahan Baku](screenshots/06-ingredients.png)

### 7. Buku Besar Riwayat Harga — Audit Trail ACID (`/ledger`)
![Price Ledger](screenshots/07-price-ledger.png)

### 8. Mode Dapur STAFF — Batch Scaling 10 Porsi & Checklist Timbangan (`/recipes`)
![Mode Dapur Staff](screenshots/08-staff-kitchen.png)

### 9. Dokumentasi & Transparansi Rumus In-App (`/guide`)
![Panduan In-App](screenshots/09-guide.png)
