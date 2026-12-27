import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  Calculator,
  ChefHat,
  Database,
  History,
  Layers,
  Package,
  Scale,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { TakaMascot } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';

/**
 * In-app documentation and formula transparency center tailored per user role.
 */
export function GuidePage() {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] md:text-[36px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--foreground)]">
            {isOwner ? 'Panduan, Rumus & Arsitektur' : 'Panduan Operasional Dapur'}
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5">
            {isOwner
              ? 'Referensi alur kerja, transparansi rumus HPP/Yield-Loss/BEP, serta ringkasan keamanan sistem.'
              : 'Panduan cepat penggunaan Buku Resep Dapur, Batch Scaling, dan Checklist Timbangan.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {isOwner ? (
            <>
              <Link to="/simulator">
                <Button size="md">
                  <Activity className="h-4 w-4" />
                  Buka Simulator
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/dashboard">
                <Button variant="outline" size="md">
                  Dasbor Margin
                </Button>
              </Link>
            </>
          ) : (
            <Link to="/recipes">
              <Button size="md">
                <ChefHat className="h-4 w-4" />
                Buku Resep Dapur
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* STAFF Kitchen SOP */}
      {!isOwner && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                Pilih Skala Produksi
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[14px] text-[var(--muted-foreground)] leading-relaxed">
              Pilih tombol{' '}
              <strong className="font-medium text-[var(--foreground)]">
                1, 5, 10, atau 25 Porsi
              </strong>{' '}
              maupun jumlah pesanan kustom. Seluruh takaran bahan otomatis terkalikan secara
              presisi.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                Berat Saji vs Berat Mentah
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[14px] text-[var(--muted-foreground)] leading-relaxed">
              Angka berwarna{' '}
              <strong className="font-medium text-[var(--fy-accent-ink)]">Hijau Hutan</strong>{' '}
              adalah takaran bersih siap saji (Edible Portion). Label{' '}
              <strong className="font-medium text-[var(--fy-amber)]">Amber</strong> menunjukkan
              berat mentah pengambilan gudang setelah memperhitungkan susut pembersihan dan masak.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                Checklist &amp; Privasi Data
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[14px] text-[var(--muted-foreground)] leading-relaxed">
              Centang setiap bahan setelah ditimbang agar konsistensi rasa terjaga. Akun{' '}
              <strong className="font-medium text-[var(--foreground)]">STAFF</strong> terisolasi
              penuh di level API tanpa menerima data HPP, biaya bahan, atau margin usaha.
            </CardContent>
          </Card>
        </div>
      )}

      {/* OWNER Full Documentation */}
      {isOwner && (
        <>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Alur Kerja Inti Taka &amp; Taka Copilot
                </CardTitle>
                <CardDescription>
                  Dirancang untuk menghentikan kebocoran kas pada UMKM kuliner dan Teaching Factory
                  (TEFA) SMK, dilengkapi asisten AI hybrid berbasis data aktual database.
                </CardDescription>
              </div>
              <TakaMascot mood="happy" size={44} label="Maskot Taka" className="hidden sm:block" />
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-[16px] bg-[var(--muted)] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[15px] font-medium text-[var(--foreground)]">
                  <Package className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Master Bahan &amp; Yield Loss
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                  Catat harga beli pasar (kg/L/pcs) beserta{' '}
                  <strong className="font-medium text-[var(--foreground)]">
                    persentase rendemen
                  </strong>{' '}
                  (mis. ayam fillet 80%). Sistem menghitung biaya efektif (EP) dan merekam setiap
                  perubahan harga ke{' '}
                  <strong className="font-medium text-[var(--foreground)]">Price Ledger</strong>{' '}
                  secara atomik.
                </p>
                <Link
                  to="/ingredients"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--fy-accent-ink)] hover:underline pt-1"
                >
                  Buka Master Bahan
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="rounded-[16px] bg-[var(--muted)] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[15px] font-medium text-[var(--foreground)]">
                  <UtensilsCrossed className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Recipe BOM Builder
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                  Rakit komposisi resep per porsi (g/ml/pcs) ditambah biaya kemasan dan overhead.
                  Lihat langsung berapa Rupiah{' '}
                  <strong className="font-medium text-[var(--foreground)]">
                    penalti yield loss
                  </strong>{' '}
                  yang sebelumnya tersembunyi dan cek saran harga idealnya.
                </p>
                <Link
                  to="/recipes"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--fy-accent-ink)] hover:underline pt-1"
                >
                  Buka Resep &amp; BOM
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="rounded-[16px] bg-[var(--muted)] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[15px] font-medium text-[var(--foreground)]">
                  <Activity className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Simulator Price-Shock
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                  Aktifkan preset pasar atau geser slider kenaikan harga beberapa bahan sekaligus.
                  Lihat dampak margin, lonjakan{' '}
                  <strong className="font-medium text-[var(--foreground)]">BEP bulanan</strong>,
                  serta terapkan rekomendasi kenaikan harga Rp500 dalam satu klik.
                </p>
                <Link
                  to="/simulator"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--fy-accent-ink)] hover:underline pt-1"
                >
                  Buka Simulator
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Transparansi Rumus Perhitungan Presisi
                </CardTitle>
                <CardDescription>
                  Kalkulasi dijalankan dengan <code className="font-mono">BIGINT</code> Rupiah,
                  PostgreSQL <code className="font-mono">NUMERIC</code>, dan Go{' '}
                  <code className="font-mono">shopspring/decimal</code>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-[13px] text-[var(--muted-foreground)]">
                <div className="rounded-[14px] bg-[var(--muted)] p-4 space-y-1.5">
                  <p className="font-medium text-[var(--foreground)]">
                    Biaya Efektif per Satuan Dasar (Edible Portion)
                  </p>
                  <p className="font-mono text-[12px] bg-[var(--card)] rounded-[10px] px-3 py-2 text-[var(--fy-accent-ink)]">
                    Biaya EP = (Harga Beli × (1 + Shock%/100)) ÷ (Qty Beli × Faktor × Yield%/100)
                  </p>
                  <p>
                    Contoh: Ayam Rp 48.000/kg dengan yield 80% menghasilkan berat layak saji 800 g,
                    sehingga biaya efektifnya{' '}
                    <strong className="font-medium text-[var(--foreground)] num-tabular">
                      Rp 60,00/g
                    </strong>
                    .
                  </p>
                </div>

                <div className="rounded-[14px] bg-[var(--muted)] p-4 space-y-1.5">
                  <p className="font-medium text-[var(--foreground)]">
                    HPP Total, Margin Kotor, dan BEP Bulanan
                  </p>
                  <p className="font-mono text-[12px] bg-[var(--card)] rounded-[10px] px-3 py-2 text-[var(--fy-accent-ink)]">
                    HPP = RoundHAZ(Σ Qty × Biaya EP) + Kemasan + Overhead
                    <br />
                    BEP (porsi) = CEIL(Biaya Tetap Bulanan ÷ (Harga Jual - HPP))
                  </p>
                  <p>
                    Jika Harga Jual ≤ HPP (laba ≤ Rp 0), pembagian nol dicegah dan BEP ditampilkan
                    sebagai{' '}
                    <strong className="font-medium text-[var(--foreground)]">∞ (Rugi)</strong>.
                  </p>
                </div>

                <div className="rounded-[14px] bg-[var(--muted)] p-4 space-y-1.5">
                  <p className="font-medium text-[var(--foreground)]">
                    Mesin Rekomendasi Opsi A (Harga) dan Opsi B (Gramasi)
                  </p>
                  <p className="font-mono text-[12px] bg-[var(--card)] rounded-[10px] px-3 py-2 text-[var(--fy-accent-ink)]">
                    Opsi A = CEIL((HPP ÷ (1 - TargetMargin/100)) ÷ 500) × 500
                    <br />
                    Opsi B = FLOOR(Qty Dominan - Selisih Biaya ÷ Biaya EP Dominan)
                  </p>
                  <p>
                    Pembulatan ceiling Rp 500 menjamin margin aktual ≥ target. Opsi B ditandai tidak
                    disarankan jika satuan <code className="font-mono">pcs</code> atau pemotongan
                    melebihi 40%.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Klasifikasi 4 Zona Kesehatan Margin
                </CardTitle>
                <CardDescription>
                  Konsisten antara query SQL CTE PostgreSQL dan unit test domain Golang.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--muted)] p-3.5">
                  <MarginStatusBadge status="SEHAT" />
                  <div className="text-right">
                    <div className="font-semibold text-[var(--foreground)] num-tabular">
                      Margin ≥ 30,00%
                    </div>
                    <div className="text-[12px] text-[var(--muted-foreground)]">
                      Aman menanggung biaya tetap
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--muted)] p-3.5">
                  <MarginStatusBadge status="WASPADA" />
                  <div className="text-right">
                    <div className="font-semibold text-[var(--foreground)] num-tabular">
                      15,00% - 29,99%
                    </div>
                    <div className="text-[12px] text-[var(--muted-foreground)]">
                      Rentan saat harga pasar naik
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--muted)] p-3.5">
                  <MarginStatusBadge status="KRITIS" />
                  <div className="text-right">
                    <div className="font-semibold text-[var(--foreground)] num-tabular">
                      0,01% - 14,99%
                    </div>
                    <div className="text-[12px] text-[var(--muted-foreground)]">
                      Laba tipis, BEP melonjak tajam
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--muted)] p-3.5">
                  <MarginStatusBadge status="RUGI" />
                  <div className="text-right">
                    <div className="font-semibold text-[var(--foreground)] num-tabular">
                      Margin ≤ 0,00%
                    </div>
                    <div className="text-[12px] text-[var(--muted-foreground)]">
                      Harga jual di bawah HPP, BEP ∞
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Ringkasan Database &amp; Performa
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                <p>
                  <strong className="font-medium text-[var(--foreground)]">
                    7 Tabel 3NF PostgreSQL:
                  </strong>{' '}
                  <code className="font-mono">workspaces</code>,{' '}
                  <code className="font-mono">users</code>,{' '}
                  <code className="font-mono">sessions</code>,{' '}
                  <code className="font-mono">ingredients</code>,{' '}
                  <code className="font-mono">ingredient_price_logs</code>,{' '}
                  <code className="font-mono">recipes</code>,{' '}
                  <code className="font-mono">recipe_items</code>.
                </p>
                <p>
                  <strong className="font-medium text-[var(--foreground)]">Zero N+1 Query:</strong>{' '}
                  Katalog memakai CTE agregasi, Simulator memakai CTE +{' '}
                  <code className="font-mono">jsonb_to_recordset</code> +{' '}
                  <code className="font-mono">ROW_NUMBER()</code> dalam 1 round-trip, dan
                  Sensitivitas memakai <code className="font-mono">DENSE_RANK()</code> dan{' '}
                  <code className="font-mono">SUM() OVER ()</code>.
                </p>
                <p>
                  <strong className="font-medium text-[var(--foreground)]">Transaksi ACID:</strong>{' '}
                  Update harga bahan mengunci baris lewat{' '}
                  <code className="font-mono">ORDER BY id ASC FOR UPDATE</code> sebelum mencatat
                  audit trail ke{' '}
                  <Link
                    to="/ledger"
                    className="text-[var(--fy-accent-ink)] font-medium hover:underline"
                  >
                    Price Ledger
                  </Link>
                  .
                </p>
                <p>
                  <strong className="font-medium text-[var(--foreground)]">
                    Dual-Mode Neon &amp; Docker:
                  </strong>{' '}
                  Migrasi dan seeder tertanam via <code className="font-mono">embed.FS</code> dengan{' '}
                  <code className="font-mono">PreferSimpleProtocol: true</code>.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  Ringkasan Keamanan Aplikasi
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                <p>
                  <strong className="font-medium text-[var(--foreground)]">
                    Session Cookie Hardened:
                  </strong>{' '}
                  Token acak 256-bit (<code className="font-mono">crypto/rand</code>) disimpan
                  sebagai hash <code className="font-mono">SHA-256</code>, dikirim lewat{' '}
                  <code className="font-mono">HttpOnly; SameSite=Lax</code> dengan idle timeout 30
                  menit dan batas absolut 8 jam.
                </p>
                <p>
                  <strong className="font-medium text-[var(--foreground)]">
                    Anti-Brute-Force &amp; Enumerasi:
                  </strong>{' '}
                  Password memakai <code className="font-mono">bcrypt</code> (batas 72 byte), dummy
                  hash penyeimbang waktu, dan <code className="font-mono">IPRateLimiter</code> (429
                  Too Many Requests).
                </p>
                <p>
                  <strong className="font-medium text-[var(--foreground)]">
                    CSRF, CORS &amp; Strict JSON:
                  </strong>{' '}
                  Middleware <code className="font-mono">Sec-Fetch-Site</code> + exact Origin
                  allowlist, <code className="font-mono">DisallowUnknownFields()</code>, dan
                  security headers OWASP.
                </p>
                <p>
                  <strong className="font-medium text-[var(--foreground)]">
                    RBAC &amp; Anti-IDOR (termasuk AI):
                  </strong>{' '}
                  <code className="font-mono">workspace_id</code> berasal mutlak dari sesi server
                  (lintas tenant mengembalikan 404),{' '}
                  <code className="font-mono">/staff/recipes</code> bebas kolom biaya atau margin,
                  dan <code className="font-mono">/ai/copilot</code> memblokir pertanyaan HPP/margin
                  untuk peran <code className="font-mono">STAFF</code> serta dilindungi{' '}
                  <code className="font-mono">IPRateLimiter</code>.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card variant="swirl" className="p-5">
            <div className="flex items-center gap-2 text-[18px] font-medium tracking-[-0.02em] text-[#eef6f1] mb-4">
              <History className="h-4 w-4 text-[#b9e6cb]" />
              Skenario Pengujian Cepat untuk Juri (30 Detik)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[13px] text-[#eef6f1]/90">
              <div className="rounded-[14px] bg-[#eef6f1]/10 p-3.5">
                <span className="font-semibold text-[#b9e6cb] block mb-1">1. Dasbor Margin</span>
                Amati 4 kartu KPI, Analitik Pill-Bar, Semi-Ring Gauge, dan Top 5 Bahan Sensitif.
              </div>
              <div className="rounded-[14px] bg-[#eef6f1]/10 p-3.5">
                <span className="font-semibold text-[#b9e6cb] block mb-1">2. Simulasi Shock</span>
                Klik Play di kartu Skenario Pasar atau preset Ayam (+25%) &amp; Cabai (+80%) di
                Simulator.
              </div>
              <div className="rounded-[14px] bg-[#eef6f1]/10 p-3.5">
                <span className="font-semibold text-[#b9e6cb] block mb-1">
                  3. Aksi &amp; Ledger
                </span>
                Terapkan Opsi A (Rp 24.000) atau ubah harga di Master Bahan untuk melihat log ACID.
              </div>
              <div className="rounded-[14px] bg-[#eef6f1]/10 p-3.5">
                <span className="font-semibold text-[#b9e6cb] block mb-1">4. Isolasi Staff</span>
                Masuk dengan Demo Staff, uji Batch Scaling 10 porsi, dan cek Network bebas HPP.
              </div>
            </div>
          </Card>
        </>
      )}
    </motion.div>
  );
}
