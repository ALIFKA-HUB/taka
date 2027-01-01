# Keputusan Rekayasa & FAQ Teknis — Taka (ADR)

Dokumen ini mendokumentasikan alasan teknis (*why* & *trade-off*) di balik pilihan arsitektur **Taka** (modul Go `takarmargin`) sebagai referensi audit kode dan pemahaman fundamental.

---

## 1. Ringkasan Trade-Off Pilihan Stack

| Lapisan | Pilihan Teknis | Masalah yang Diselesaikan | Trade-Off yang Disadari |
|---|---|---|---|
| **Backend Runtime** | Go + Gin + `context.Context` | Kompilasi native cepat & propagasi pembatalan klien ke query PostgreSQL via `c.Request.Context()`. | Disiplin tidak mengoper `*gin.Context` ke service/goroutine karena didaur ulang `sync.Pool`. |
| **Akses Database** | GORM CRUD + 5 Raw SQL `pgx` | CRUD cepat sekaligus kendali penuh CTE, Window Function, `jsonb_to_recordset`, dan `FOR UPDATE`. | Dua gaya query dalam satu repo; seluruh Raw SQL wajib diparameterisasi `$1, $2` di `repository/`. |
| **Neon Serverless Pool** | `-pooler` + `PreferSimpleProtocol: true` | Stabil menghadapi PgBouncer transaction mode & compute restart tanpa galat `42P05`. | Tanpa plan cache & binary encoding di server; migrasi DDL memprioritaskan `DIRECT_DATABASE_URL`. |
| **Presisi Finansial** | `shopspring/decimal` + `BIGINT` + `NUMERIC` | Menghilangkan galat biner IEEE-754 (`float64`) pada yield loss, HPP, dan batas pembulatan Rp 500. | Lebih berat dibanding `float64` native CPU, namun mutlak untuk konsistensi akuntansi Go ↔ SQL. |
| **Autentikasi & Sesi** | `bcrypt` (cost 10) + 256-bit `crypto/rand` + `SHA-256` + Cookie `HttpOnly` | Melindungi password & menutup pencurian token via `document.cookie` saat XSS. | Cookie mewajibkan proteksi CSRF berlapis (`Sec-Fetch-Site` + exact Origin allowlist). |
| **Isolasi Multi-Tenant** | `workspace_id` dari session context + RBAC middleware | Menutup celah IDOR lintas workspace & manipulasi endpoint via Postman/curl oleh STAFF. | Setiap query repository wajib menyaring `workspace_id` secara eksplisit (mengembalikan `404`). |
| **Simulator 60fps** | `useDeferredValue` + `debounce(120ms)` + `AbortController` + `isAnimationActive={false}` | Slider responsif, hemat HTTP, anti race-condition respons basi, dan grafik bebas lag. | Pengelolaan `useEffect` + cleanup harus teliti (memfilter `AbortError` agar tidak muncul toast palsu). |
| **Hybrid AI Copilot & Yield Guard** | Failover `Gemini -> Groq -> Local Go` + Guardrail 3 Lapis + USDA Cooked-Yield Bounds | Tetap hidup meski kuota/provider bermasalah, kebal abuse coding/jailbreak, dan tidak melenceng ke *raw-trimming-only*. | Membutuhkan disiplin pemisahan `systemInstruction`, sanitasi *history*, dan batas `minPct`–`maxPct` kuliner. |
| **Maskot 3D Prosedural** | Three.js procedural primitives (`~9.8 kB` chunk) + `IntersectionObserver` pause | Tanpa download `.glb` besar, interaktif 5 trik klik, hemat GPU saat off-screen. | Detail organik lebih sederhana dibanding mesh sculpted eksternal, namun ideal untuk karakter bergaya *tactile*. |

---

## 2. Daftar 16 Pertanyaan Bedah Kode & Penjelasan Inti

1. **Mengapa handler Gin mengoper `c.Request.Context()` ke service/repository, bukan `*gin.Context`?**
   Gin mendaur ulang `*gin.Context` menggunakan `sync.Pool` segera setelah handler selesai. Mengopernya keluar siklus HTTP berisiko memicu data race/korupsi antar-request dan mengikat logika domain pada framework HTTP. Dengan `context.Context`, pembatalan koneksi klien otomatis diteruskan hingga membatalkan query `pgx`.

2. **Mengapa memakai `shopspring/decimal` + `BIGINT` Rupiah, bukan `float64`?**
   `float64` memakai biner IEEE-754 sehingga pecahan desimal seperti `0.1 + 0.2` menjadi `0.30000000000000004`. Contoh nyata pada domain TakarMargin: Susu UHT Rp 21.000/L naik +15% untuk 10 ml bernilai eksak `241,50` (wajib dibulatkan menjadi `242`), namun dalam `float64` menjadi `241.49999999999994` dan keliru dibulatkan turun ke `241`.

3. **Di mana pembulatan dilakukan dan mengapa Opsi A memakai *ceiling* Rp 500?**
   Seluruh biaya per baris resep dijumlahkan pada presisi desimal penuh terlebih dahulu lalu dibulatkan sekali di tingkat total bahan (`Round(0)` half away from zero, sinkron dengan `ROUND(numeric)` PostgreSQL) guna mencegah *early rounding drift*. Opsi A memakai pembulatan ke atas (*ceiling*) ke kelipatan Rp 500 agar margin aktual tidak pernah jatuh di bawah `target_margin_pct` (misal HPP Rp 18.938 target 30% → mentah Rp 27.054,29 → Rp 27.000 gagal di 29,86%, sedangkan Rp 27.500 terjamin di 31,13%).

4. **Mengapa pembaruan harga bahan memakai `SELECT ... ORDER BY id ASC FOR UPDATE`?**
   Di bawah isolasi default PostgreSQL `READ COMMITTED`, dua pembaruan serentak tanpa penguncian baris berisiko memicu *lost update* sehingga `old_price_idr` di `ingredient_price_logs` tidak akurat. `FOR UPDATE` mengunci baris hingga `COMMIT`/`ROLLBACK`, sedangkan `ORDER BY id ASC` mencegah siklus *lock inversion* (deadlock `SQLSTATE 40P01`) pada pembaruan multi-baris.

5. **Mengapa `workspace_id` diletakkan di kolom paling depan pada composite index?**
   B-Tree PostgreSQL bekerja berdasarkan *leftmost prefix* (kaidah ESR: Equality → Sort → Range). Mendefinisikan `(workspace_id, changed_at DESC)` memungkinkan planner melompat langsung ke partisi tenant terkait lalu membaca urutan waktu terbaru tanpa *filesort*. Kolom `INCLUDE (...)` pada `idx_ingredients_workspace_id` juga mendukung *Index-Only Scan*.

6. **Mengapa `PreferSimpleProtocol: true` & `PrepareStmt: false` aktif untuk Neon, dan apa jebakan `[]byte`?**
   Meskipun PgBouncer 1.22+ di Neon mendukung protocol-level prepared statements, mode simple protocol meniadakan state prepared statement lintas koneksi pooler dan saat compute restart (bebas `SQLSTATE 42P05`), serta mengizinkan eksekusi skrip migrasi multi-statement. Jebakannya: pada simple protocol, `pgx` mengkodekan Go `[]byte` sebagai `bytea` hex sehingga parameter ke `jsonb_to_recordset($2::jsonb)` **wajib** dikirim sebagai `string`.

7. **Mengapa `SetConnMaxIdleTime(2 * time.Minute)` dipilih untuk Neon Serverless?**
   Neon Free tier menerapkan *scale-to-zero* otomatis setelah 5 menit idle. Menutup koneksi idle pada menit ke-2 memastikan pool Go tidak menyimpan koneksi basi (*stale*) saat demo berlangsung, dilengkapi *exponential retry* pada operasi baca idempoten.

8. **Apakah penggunaan GORM + Raw SQL otomatis kebal SQL Injection?**
   Tidak otomatis—parameterized query (`$1, $2` pada `pgx`, `?` pada GORM) hanya mengamankan nilai data. Celah tetap muncul jika menyusun string query manual atau menyisipkan nama kolom/`ORDER BY` langsung dari input klien tanpa allowlist statis.

9. **Mengapa session token disimpan di cookie `HttpOnly` dibanding `localStorage`?**
   Token di `localStorage` dapat dibaca JavaScript mana pun saat terjadi XSS sehingga mudah dieksfiltrasi offline. `HttpOnly` menutup akses `document.cookie`, meski tetap membutuhkan proteksi CSRF karena browser mengirim cookie otomatis pada request lintas situs.

10. **Bagaimana arsitektur CSRF bekerja pada SPA lintas-port (`localhost:5173 → localhost:8080`)?**
    `SameSite=Lax` hanyalah *defense-in-depth* (tidak melindungi subdomain bersama atau mutasi keliru pada GET). Middleware `CSRFProtection` menolak metode mutasi (`POST/PUT/PATCH/DELETE`) jika `Sec-Fetch-Site: cross-site`, `Origin: null`, atau `Origin`/`Referer` tidak cocok dengan exact allowlist `ALLOWED_ORIGINS`, sekaligus memastikan tidak ada endpoint GET yang mengubah state.

11. **Mengapa password memakai `bcrypt`, sedangkan session token di DB cukup `SHA-256`?**
    Password manusia berentropi rendah sehingga memerlukan fungsi hashing lambat bergaram unik (`bcrypt` cost 10–14 dengan batas 72 byte; Argon2id merupakan opsi modern untuk ekspansi produksi). Sebaliknya, session token dibangkitkan dari 32-byte `crypto/rand` (256 bit entropi, 4× lantai OWASP 64 bit), sehingga brute-force offline terhadap digest `SHA-256` mustahil sembari menjaga lookup per-request tetap ringan.

12. **Bagaimana mencegah *user enumeration* dan *brute-force* pada endpoint login?**
    Endpoint login mengembalikan status `401` dengan pesan generik identik untuk email tak terdaftar, password salah, maupun akun nonaktif; saat email tidak ditemukan, server tetap menjalankan `bcrypt.CompareHashAndPassword` terhadap *dummy hash* ber-cost sama agar waktu respons CPU seimbang. Lapisan depan dijaga token-bucket `IPRateLimiter` (`x/time/rate`, 5 req/menit, status `429` + `Retry-After`) dengan `SetTrustedProxies(nil)` agar `X-Forwarded-For` tak dapat dipalsukan dan goroutine janitor agar map IP bebas kebocoran memori.

13. **Bagaimana menjamin akun `STAFF` tidak bisa membaca HPP/margin lewat Postman atau DevTools?**
    Otorisasi ditegakkan di server (bukan sekadar menyembunyikan sidebar di React): seluruh endpoint finansial dipagari `RequireRole("OWNER")` (`403 Forbidden`), `GET /api/v1/auth/me` mengosongkan `monthly_fixed_cost_idr` untuk STAFF, dan `GET /api/v1/staff/recipes` memproyeksikan kolom dapur saja langsung dari SQL ke struct `StaffRecipeDTO` yang secara fisik tidak memiliki field HPP/margin.

14. **Bagaimana mencegah kebocoran IDOR lintas workspace?**
    `workspace_id` tidak pernah dibaca dari request body atau URL klien, melainkan mutlak dari sesi terverifikasi di `gin.Context`. Setiap query menyertakan `WHERE workspace_id = $1`, dan akses ke ID milik tenant lain mengembalikan `404 Not Found` (bukan `403`) agar keberadaan ID tidak bocor. Selain itu `DecodeStrictJSON` mengaktifkan `DisallowUnknownFields()` untuk menutup *mass assignment*.

15. **Mengapa Simulator Price-Shock menggabungkan `useDeferredValue`, `debounce`, `AbortController`, dan `isAnimationActive={false}`?**
    Keempatnya memecahkan lapisan berbeda: `useDeferredValue` menjaga kelancaran slider di main thread tanpa menahan request; `debounce(120ms)` menekan volume HTTP saat geser terus-menerus; `AbortController` + guard `isActive` membatalkan request lama agar respons lambat tidak menimpa hasil terbaru; dan `isAnimationActive={false}` mematikan ulang animasi masuk Recharts sehingga perubahan grafik langsung responsif < 100 ms.

16. **Bagaimana Taka Copilot mencegah halusinasi rendemen, penyalahgunaan out-of-topic (coding/jailbreak), dan ketergantungan pada satu provider AI?**
    Backend memakai rantai failover 3 lapis (`Gemini -> Groq -> Local Analytics Go`, timeout 6 detik/provider) sehingga fitur tetap berfungsi penuh bahkan tanpa API key atau saat satu provider terkena rate-limit 429. Untuk keamanan, diterapkan guardrail 3 lapis: (1) filter deterministik 0 ms memblokir prompt coding/out-of-topic/jailbreak sebelum menyentuh DB/LLM, (2) isolasi RBAC ketat (`STAFF` hanya memuat `ListStaff` tanpa data finansial), dan (3) output guard yang menyaring blok kode, nominal finansial pada sesi `STAFF`, serta memvalidasi payload aksi 1-klik (*Human-in-the-Loop*). Khusus `EstimateYield`, prompt mewajibkan perhitungan *cooking loss* USDA dan dipagari *deterministic bounds guard* (`minPct`–`maxPct`) agar jawaban AI yang hanya menghitung *raw trimming* (misal 95% untuk dada ayam fillet) otomatis ditolak dan diganti benchmark matang terverifikasi (`78%`, `70%–80%`).
