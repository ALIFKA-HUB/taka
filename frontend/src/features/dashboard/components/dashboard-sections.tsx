import { Link } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  History,
  Package,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { TakaMascot } from '@/components/brand/taka-mascot';
import { AnimatedNumber } from '@/components/ui/animated-number';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/input';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import { PillBarChart, type PillBarItem } from '@/components/ui/pill-bar-chart';
import { SemiRingGauge } from '@/components/ui/semi-ring-gauge';
import { formatDateTimeID, formatIDR, formatInt, formatPct } from '@/lib/format';
import type { MarginStatus, PriceLog, RecipeSummary, SensitivityItem } from '@/types/api';

const STATUS_TABS: Array<{ key: 'ALL' | MarginStatus; label: string }> = [
  { key: 'ALL', label: 'Semua' },
  { key: 'SEHAT', label: 'Sehat' },
  { key: 'WASPADA', label: 'Waspada' },
  { key: 'KRITIS', label: 'Kritis' },
  { key: 'RUGI', label: 'Rugi' },
];

const PASTEL_SWATCHES = ['#f4c9b4', '#cdeccf', '#cfd6f7', '#f5deb3', '#d5eae2'];
export const BENTO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface DashboardKpis {
  total: number;
  avgMarginPct: number;
  avgMarginIDR: number;
  avgYieldPenalty: number;
  fixedCost: number;
  catalogBEP: number | null;
  sehat: number;
  waspada: number;
  kritisRugi: number;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();
}

function buildCardEnter(prefersReduced: boolean | null, delay: number) {
  if (prefersReduced) return {};
  return {
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.52, delay, ease: BENTO_EASE },
  };
}

function sensitivityToneClass(idx: number): string {
  if (idx === 0) return 'text-[var(--fy-rose)] bg-[var(--fy-rose-bg)]';
  if (idx === 1) return 'text-[var(--fy-amber)] bg-[var(--fy-amber-bg)]';
  return 'text-[var(--fy-accent-ink)] bg-[var(--fy-100)]';
}

function priceDeltaToneClass(delta: number): string {
  if (delta > 0) return 'text-[var(--fy-rose)] bg-[var(--fy-rose-bg)]';
  if (delta < 0) return 'text-[var(--fy-accent-ink)] bg-[var(--fy-100)]';
  return 'text-[var(--muted-foreground)] bg-[var(--muted)]';
}

export function DashboardQuickStartCard({
  workspaceName,
  prefersReduced,
  onOpenTour,
  onOpenFixedCost,
}: {
  workspaceName?: string;
  prefersReduced: boolean | null;
  onOpenTour: () => void;
  onOpenFixedCost: () => void;
}) {
  return (
    <m.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: BENTO_EASE }}
    >
      <Card className="p-5 sm:p-6 bg-gradient-to-br from-[var(--fy-100)]/65 via-[var(--card)] to-[var(--card)] ring-1 ring-[#1d7347]/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3.5">
            <TakaMascot mood="happy" size={54} label="Taka menyambut usaha baru" />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--fy-100)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--fy-accent-ink)]">
                <Sparkles className="h-3 w-3" />
                Usaha Baru Siap Diisi
              </span>
              <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.025em] text-[var(--foreground)]">
                Mulai dalam 3 Langkah Simpel untuk {workspaceName}
              </h2>
              <p className="text-[13.5px] text-[var(--muted-foreground)] mt-0.5">
                Ikuti urutan ini biar modal, untung bersih, dan target balik modal langsung
                terhitung otomatis.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onOpenTour}>
            <HelpCircle className="h-4 w-4" />
            Lihat Tur Dasbor
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="rounded-[18px] bg-[var(--card)] p-4 shadow-[inset_0_0_0_1px_var(--border)] flex flex-col justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--fy-accent-ink)]">
                <Package className="h-4 w-4" />
                Langkah 1 · Wajib
              </span>
              <h3 className="mt-2 text-[15.5px] font-semibold text-[var(--foreground)]">
                Catat Bahan Belanja
              </h3>
              <p className="mt-1 text-[12.5px] text-[var(--muted-foreground)] leading-relaxed">
                Masukkan harga bahan mentah di pasar dan perkiraan susutnya saat dibersihkan atau
                dimasak.
              </p>
            </div>
            <Link to="/ingredients">
              <Button size="sm" className="w-full">
                Tambah Bahan Pertama
              </Button>
            </Link>
          </div>

          <div className="rounded-[18px] bg-[var(--card)] p-4 shadow-[inset_0_0_0_1px_var(--border)] flex flex-col justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--fy-accent-ink)]">
                <UtensilsCrossed className="h-4 w-4" />
                Langkah 2 · Wajib
              </span>
              <h3 className="mt-2 text-[15.5px] font-semibold text-[var(--foreground)]">
                Susun Resep &amp; Harga Jual
              </h3>
              <p className="mt-1 text-[12.5px] text-[var(--muted-foreground)] leading-relaxed">
                Pilih takaran bahan per porsi, biaya kemasan, dan harga jual agar untung bersih
                langsung terlihat.
              </p>
            </div>
            <Link to="/recipes/new">
              <Button variant="outline" size="sm" className="w-full">
                Buat Resep Pertama
              </Button>
            </Link>
          </div>

          <div className="rounded-[18px] bg-[var(--card)] p-4 shadow-[inset_0_0_0_1px_var(--border)] flex flex-col justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted-foreground)]">
                <Users className="h-4 w-4" />
                Langkah 3 · Opsional
              </span>
              <h3 className="mt-2 text-[15.5px] font-semibold text-[var(--foreground)]">
                Biaya Tetap &amp; Tim Dapur
              </h3>
              <p className="mt-1 text-[12.5px] text-[var(--muted-foreground)] leading-relaxed">
                Isi biaya sewa/listrik bulanan untuk hitung balik modal, atau buat akun Staf Dapur
                tanpa akses modal.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={onOpenFixedCost}>
                Biaya Tetap
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.dispatchEvent(new CustomEvent('taka:open-staff-modal'))}
              >
                Tim Dapur
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </m.div>
  );
}

export function DashboardKpiGrid({
  kpis,
  loading,
  prefersReduced,
  onOpenFixedCost,
}: {
  kpis: DashboardKpis;
  loading: boolean;
  prefersReduced: boolean | null;
  onOpenFixedCost: () => void;
}) {
  const showBepNumber = kpis.total > 0 && kpis.catalogBEP !== null;

  return (
    <div data-tour="kpi-cards">
      <AnimatePresence mode="wait">
        {loading ? (
          <m.div
            key="kpi-skeleton"
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-[162px] w-full" />
            ))}
          </m.div>
        ) : (
          <m.div key="kpi-live" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <m.div {...buildCardEnter(prefersReduced, 0)} className="h-full">
              <Card variant="hero" lift className="h-full p-5 flex flex-col justify-between">
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <h2 className="text-[16.5px] font-medium leading-[1.45] tracking-[-0.015em] text-[#f1f8f3]">
                    Rata-rata Untung
                  </h2>
                  <Link
                    to="/simulator"
                    aria-label="Buka Simulasi Harga"
                    className="fy-arrow-btn on-hero"
                  >
                    <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2} />
                  </Link>
                </div>
                <p className="relative z-10 my-4 text-[42px] xl:text-[46px] font-semibold leading-none tracking-[-0.04em] text-[#f1f8f3] num-tabular">
                  <AnimatedNumber value={kpis.avgMarginPct} formatter={formatPct} delay={0.08} />
                </p>
                <p className="relative z-10 flex items-center gap-2 text-[13px] text-[#b9e6cb] num-tabular">
                  <span className="inline-flex items-center gap-0.5 rounded-[5px] px-1.5 text-[10.5px] leading-4 shadow-[inset_0_0_0_1px_currentColor]">
                    30%
                    <ChevronUp className="h-2.5 w-2.5" strokeWidth={2.5} />
                  </span>
                  Target margin sehat
                </p>
              </Card>
            </m.div>

            <m.div {...buildCardEnter(prefersReduced, 0.06)} className="h-full">
              <Card lift className="h-full p-5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[16.5px] font-medium leading-[1.45] tracking-[-0.015em] text-[var(--foreground)]">
                    Untung / Porsi
                  </h2>
                  <Link
                    to="/recipes"
                    aria-label="Buka Resep dan Takaran"
                    className="fy-arrow-btn on-light"
                  >
                    <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2} />
                  </Link>
                </div>
                <p className="my-4 text-[34px] xl:text-[38px] font-semibold leading-none tracking-[-0.04em] text-[var(--foreground)] num-tabular">
                  <AnimatedNumber
                    value={kpis.avgMarginIDR}
                    formatter={n => formatIDR(Math.round(n))}
                    delay={0.14}
                  />
                </p>
                <p className="flex items-center gap-2 text-[13px] text-[var(--muted-foreground)] num-tabular">
                  <span className="inline-flex items-center rounded-[5px] px-1.5 text-[10.5px] leading-4 text-[var(--fy-amber)] bg-[var(--fy-amber-bg)] shadow-[inset_0_0_0_1px_currentColor]">
                    +{formatIDR(kpis.avgYieldPenalty)}
                  </span>
                  Biaya susut masak
                </p>
              </Card>
            </m.div>

            <m.div {...buildCardEnter(prefersReduced, 0.12)} className="h-full">
              <Card lift className="h-full p-5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[16.5px] font-medium leading-[1.45] tracking-[-0.015em] text-[var(--foreground)]">
                    Target Balik Modal
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenFixedCost}
                    aria-label="Ubah biaya tetap bulanan"
                    title="Ubah Biaya Tetap Bulanan"
                    className="fy-arrow-btn on-light"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.9} />
                  </button>
                </div>
                <div className="my-4 flex items-baseline gap-2 num-tabular">
                  <span className="text-[42px] xl:text-[46px] font-semibold leading-none tracking-[-0.04em] text-[var(--foreground)]">
                    {showBepNumber ? (
                      <AnimatedNumber
                        value={kpis.catalogBEP!}
                        formatter={n => formatInt(Math.round(n))}
                        delay={0.2}
                      />
                    ) : kpis.total === 0 ? (
                      '—'
                    ) : (
                      '∞'
                    )}
                  </span>
                  {showBepNumber && (
                    <span className="text-[15px] font-medium text-[var(--muted-foreground)]">
                      porsi/bln
                    </span>
                  )}
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)] num-tabular truncate">
                  Biaya tetap {formatIDR(kpis.fixedCost)}/bln (BEP)
                </p>
              </Card>
            </m.div>

            <m.div {...buildCardEnter(prefersReduced, 0.18)} className="h-full">
              <Card lift className="h-full p-5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[16.5px] font-medium leading-[1.45] tracking-[-0.015em] text-[var(--foreground)]">
                    Menu Sehat
                  </h2>
                  <Link
                    to="/ingredients"
                    aria-label="Buka Daftar Bahan Baku"
                    className="fy-arrow-btn on-light"
                  >
                    <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2} />
                  </Link>
                </div>
                <div className="my-4 flex items-baseline gap-1.5 num-tabular">
                  <span className="text-[42px] xl:text-[46px] font-semibold leading-none tracking-[-0.04em] text-[var(--foreground)]">
                    <AnimatedNumber
                      value={kpis.sehat}
                      formatter={n => String(Math.round(n))}
                      duration={0.62}
                      delay={0.26}
                    />
                  </span>
                  <span className="text-[20px] font-medium text-[var(--muted-foreground)]">
                    / {kpis.total}
                  </span>
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)] num-tabular">
                  {kpis.waspada} Waspada · {kpis.kritisRugi} Kritis/Rugi
                </p>
              </Card>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DashboardAnalyticsRow({
  loading,
  pillChartItems,
  topSensitivity,
  prefersReduced,
  onSelectRecipe,
}: {
  loading: boolean;
  pillChartItems: PillBarItem[];
  topSensitivity: SensitivityItem[];
  prefersReduced: boolean | null;
  onSelectRecipe: (id: number) => void;
}) {
  return (
    <div data-tour="analytics-row" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <m.div {...buildCardEnter(prefersReduced, 0.22)} className="lg:col-span-5 flex flex-col">
        <Card className="flex-1 flex flex-col justify-between">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-1">
            <div>
              <CardTitle>Perbandingan Untung Menu</CardTitle>
              <CardDescription>
                Batang berarsir menandakan untung masih di bawah batas aman 30%.
              </CardDescription>
            </div>
            <Link to="/recipes">
              <Button variant="chip">Katalog</Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            {loading ? (
              <Skeleton className="h-[245px] w-full" />
            ) : pillChartItems.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="Belum ada menu aktif"
                description="Buat resep pertama Anda untuk melihat perbandingan margin."
              />
            ) : (
              <PillBarChart items={pillChartItems} onSelect={item => onSelectRecipe(item.id)} />
            )}
          </CardContent>
        </Card>
      </m.div>

      <m.div {...buildCardEnter(prefersReduced, 0.28)} className="lg:col-span-4 flex flex-col">
        <Card className="flex-1 flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
            <div>
              <CardTitle>Top 5 Bahan Sensitif</CardTitle>
              <CardDescription>Gerusan laba per porsi saat harga naik +10%.</CardDescription>
            </div>
            <Link to="/simulator">
              <Button variant="chip">Uji Shock</Button>
            </Link>
          </CardHeader>
          <CardContent className="flex-1 pt-1">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map(i => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            ) : topSensitivity.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="Belum ada data sensitivitas"
                description="Tambahkan bahan baku ke resep aktif untuk memetakan risiko harga."
              />
            ) : (
              <ul className="space-y-3">
                {topSensitivity.map((item, idx) => (
                  <m.li
                    key={item.ingredient_id}
                    initial={prefersReduced ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.42, delay: 0.34 + idx * 0.055, ease: BENTO_EASE }}
                    className="flex items-center gap-3"
                  >
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold text-[#131a15]/80 num-tabular"
                      style={{ backgroundColor: PASTEL_SWATCHES[idx % PASTEL_SWATCHES.length] }}
                    >
                      #{item.sensitivity_rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-medium text-[var(--foreground)] truncate">
                        {item.ingredient_name}
                      </p>
                      <p className="text-[12px] text-[var(--fy-faint)] truncate num-tabular">
                        {item.affected_recipes_count} menu ·{' '}
                        <strong className="font-medium text-[var(--foreground)]">
                          {formatPct(item.impact_share_pct)}
                        </strong>{' '}
                        pangsa risiko
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-[6px] px-2 py-0.5 text-[11px] font-medium num-tabular shadow-[inset_0_0_0_1px_currentColor] ${sensitivityToneClass(idx)}`}
                    >
                      -{formatIDR(item.margin_erosion_idr)}
                    </span>
                  </m.li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </m.div>

      <m.div {...buildCardEnter(prefersReduced, 0.34)} className="lg:col-span-3 flex flex-col">
        <Card variant="swirl" className="flex-1 p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-[18px] font-medium leading-[1.45] tracking-[-0.02em] text-[#eef6f1]">
              Skenario Pasar
            </h2>
            <p className="mt-1 text-[13px] text-[#b9d4c3] leading-relaxed">
              Uji instan Ayam +25% &amp; Cabai +80% ke seluruh katalog.
            </p>
          </div>

          <div className="my-5 text-center">
            <p className="text-[12px] uppercase tracking-[0.06em] text-[#b9d4c3]">
              Risiko #1 Katalog
            </p>
            <p className="mt-1.5 text-[30px] xl:text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#eef6f1] num-tabular">
              {topSensitivity[0] ? (
                <AnimatedNumber
                  value={topSensitivity[0].margin_erosion_idr}
                  formatter={n => `-${formatIDR(Math.round(n))}`}
                  delay={0.4}
                />
              ) : (
                'Rp 0'
              )}
            </p>
            <p className="mt-1 text-[12.5px] text-[#b9e6cb] truncate">
              {topSensitivity[0]?.ingredient_name ?? 'Siap simulasi'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3.5">
            <Link
              to="/simulator?preset=ayam-cabai"
              aria-label="Jalankan preset Ayam +25% dan Cabai +80%"
              title="Jalankan Preset Ayam & Cabai"
              className="grid h-[50px] w-[50px] place-items-center rounded-full bg-[#f1f8f3] text-[#0d3521] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.07] active:scale-[0.94] focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_#071d12,0_0_0_5px_#f1f8f3]"
            >
              <Play className="h-[18px] w-[18px] fill-current ml-0.5" />
            </Link>
            <Link
              to="/simulator"
              aria-label="Atur slider simulasi kustom"
              title="Buka Slider Kustom"
              className="grid h-[50px] w-[50px] place-items-center rounded-full bg-[#165736] text-[#eef6f1] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#1d7347] hover:scale-[1.07] active:scale-[0.94] focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_#071d12,0_0_0_5px_#f1f8f3]"
            >
              <Sliders className="h-[18px] w-[18px]" />
            </Link>
          </div>
        </Card>
      </m.div>
    </div>
  );
}

export function DashboardLedgerHealthRow({
  loading,
  recentLogs,
  kpis,
  prefersReduced,
}: {
  loading: boolean;
  recentLogs: PriceLog[];
  kpis: DashboardKpis;
  prefersReduced: boolean | null;
}) {
  return (
    <div data-tour="ledger-row" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <m.div
        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.52, ease: BENTO_EASE }}
        className="lg:col-span-7 flex flex-col"
      >
        <Card className="flex-1 flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
            <div>
              <CardTitle>Riwayat Harga Terbaru</CardTitle>
              <CardDescription>
                Catatan otomatis setiap kali kamu mengubah harga beli bahan.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link to="/ingredients">
                <Button variant="chip">
                  <Plus className="h-3.5 w-3.5" />
                  Bahan
                </Button>
              </Link>
              <Link to="/ledger">
                <Button variant="ghost" size="sm">
                  Semua
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex-1 pt-2">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map(i => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : recentLogs.length === 0 ? (
              <EmptyState
                icon={History}
                title="Belum ada riwayat perubahan harga"
                description="Setiap pembaruan harga bahan baku di Master Bahan otomatis tercatat di sini."
              />
            ) : (
              <ul className="space-y-3.5">
                {recentLogs.map((log, idx) => (
                  <m.li
                    key={log.id}
                    initial={prefersReduced ? false : { opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.38, delay: idx * 0.045, ease: BENTO_EASE }}
                    className="flex items-center gap-3.5"
                  >
                    <span
                      className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full text-[13px] font-semibold tracking-[0.02em] text-[#131a15]/80"
                      style={{ backgroundColor: PASTEL_SWATCHES[idx % PASTEL_SWATCHES.length] }}
                    >
                      {getInitials(log.ingredient_name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium leading-[1.35] text-[var(--foreground)] truncate">
                        {log.ingredient_name}
                      </p>
                      <p className="text-[12.5px] text-[var(--fy-faint)] truncate num-tabular">
                        {log.old_price_idr ? `${formatIDR(log.old_price_idr)} → ` : 'Harga awal: '}
                        <strong className="font-semibold text-[var(--foreground)]">
                          {formatIDR(log.new_price_idr)}
                        </strong>
                        /{log.purchase_unit} · {formatDateTimeID(log.changed_at)}
                      </p>
                    </div>
                    {log.delta_pct !== null ? (
                      <span
                        className={`shrink-0 rounded-[6px] px-2 py-0.5 text-[11px] font-medium num-tabular shadow-[inset_0_0_0_1px_currentColor] ${priceDeltaToneClass(log.delta_idr ?? 0)}`}
                      >
                        {(log.delta_idr ?? 0) > 0 ? '+' : ''}
                        {formatPct(log.delta_pct)}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-[6px] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] bg-[var(--fy-100)] shadow-[inset_0_0_0_1px_currentColor]">
                        Awal
                      </span>
                    )}
                  </m.li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </m.div>

      <m.div
        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.52, delay: 0.08, ease: BENTO_EASE }}
        className="lg:col-span-5 flex flex-col"
      >
        <Card className="flex-1 flex flex-col justify-between">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-1">
            <div>
              <CardTitle>Kesehatan Katalog</CardTitle>
              <CardDescription>
                Proporsi menu dengan margin bersih di atas target sehat 30%.
              </CardDescription>
            </div>
            <m.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.88 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: 0.16, ease: BENTO_EASE }}
            >
              <TakaMascot
                mood={kpis.kritisRugi > 0 ? 'alert' : 'happy'}
                size={50}
                label="Ekspresi status margin Taka"
              />
            </m.div>
          </CardHeader>
          <CardContent className="pt-2">
            {loading ? (
              <Skeleton className="h-[220px] w-full" />
            ) : (
              <SemiRingGauge
                healthyCount={kpis.sehat}
                warningCount={kpis.waspada}
                criticalCount={kpis.kritisRugi}
                subtitle="Menu Sehat"
              />
            )}
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}

function emptyTableCopy(totalRecipes: number, statusFilter: 'ALL' | MarginStatus) {
  if (totalRecipes === 0) {
    return {
      title: 'Belum ada resep menu',
      description:
        'Mulai dengan mencatat bahan belanja di Daftar Bahan, lalu buat resep pertamamu untuk menghitung modal & untung.',
      ctaTo: '/ingredients',
      ctaLabel: 'Tambah Bahan Pertama',
    };
  }
  if (statusFilter === 'KRITIS' || statusFilter === 'RUGI') {
    return {
      title: 'Tidak ada menu dalam kondisi ini',
      description:
        'Coba uji ketahanan menumu saat harga ayam atau cabai naik di menu Simulasi Harga.',
      ctaTo: '/simulator',
      ctaLabel: 'Uji di Simulasi Harga',
    };
  }
  return {
    title: 'Tidak ada menu yang cocok',
    description: 'Ubah kata kunci pencarian atau tambahkan resep baru.',
    ctaTo: '/simulator',
    ctaLabel: 'Uji di Simulasi Harga',
  };
}

export function DashboardMenuTable({
  loading,
  totalRecipes,
  filteredRecipes,
  search,
  statusFilter,
  prefersReduced,
  onSearchChange,
  onStatusFilterChange,
}: {
  loading: boolean;
  totalRecipes: number;
  filteredRecipes: RecipeSummary[];
  search: string;
  statusFilter: 'ALL' | MarginStatus;
  prefersReduced: boolean | null;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (next: 'ALL' | MarginStatus) => void;
}) {
  const emptyCopy = emptyTableCopy(totalRecipes, statusFilter);

  return (
    <m.div
      data-tour="menu-table"
      initial={prefersReduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.52, ease: BENTO_EASE }}
    >
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <CardTitle>Rincian Modal &amp; Untung per Menu</CardTitle>
              <CardDescription>
                Semua angka otomatis terhitung dari harga bahan terbaru termasuk biaya susut masak.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-56">
                <label htmlFor="dashboard-menu-search" className="sr-only">
                  Cari menu atau kategori
                </label>
                <Search className="h-4 w-4 text-[var(--fy-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="dashboard-menu-search"
                  type="search"
                  aria-label="Cari menu atau kategori"
                  value={search}
                  onChange={e => onSearchChange(e.target.value)}
                  placeholder="Cari menu atau kategori..."
                  className="h-10 w-full rounded-full border-0 bg-[var(--muted)] pl-10 pr-4 text-[13.5px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none focus-visible:shadow-[0_0_0_2px_#43865f]"
                />
              </div>

              <div
                role="group"
                aria-label="Filter status margin"
                className="inline-flex max-w-full overflow-x-auto items-center gap-0.5 rounded-full bg-[var(--muted)] p-1"
              >
                {STATUS_TABS.map(tab => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onStatusFilterChange(tab.key)}
                      className={`relative h-8 shrink-0 rounded-full px-2.5 sm:px-3.5 text-[12.5px] sm:text-[13px] font-medium transition-colors duration-200 cursor-pointer fy-focus-inset ${
                        active
                          ? 'text-[#f2f8f4]'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {active && (
                        <m.span
                          layoutId="dashboard-filter-pill"
                          transition={{ duration: 0.3, ease: BENTO_EASE }}
                          className="absolute inset-0 rounded-full fy-btn-primary"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredRecipes.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title={emptyCopy.title}
              description={emptyCopy.description}
              action={
                <Link to={emptyCopy.ctaTo}>
                  <Button size="sm">{emptyCopy.ctaLabel}</Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-[var(--border)] text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--fy-faint)]">
                    <th className="py-3 px-3">Nama Menu</th>
                    <th className="py-3 px-3 text-right">Harga Jual</th>
                    <th className="py-3 px-3 text-right">Modal (HPP)</th>
                    <th className="py-3 px-3 text-right">Susut Masak</th>
                    <th className="py-3 px-3 text-right">Untung / Porsi</th>
                    <th className="py-3 px-3 text-right">Untung (%)</th>
                    <th className="py-3 px-3 text-right">Balik Modal</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[14px]">
                  {filteredRecipes.map((rec, idx) => (
                    <m.tr
                      key={rec.recipe_id}
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.1 }}
                      transition={{
                        duration: 0.34,
                        delay: Math.min(idx * 0.04, 0.24),
                        ease: BENTO_EASE,
                      }}
                      className="group hover:bg-[var(--muted)]/60 transition-colors"
                    >
                      <td className="py-3.5 px-3">
                        <div className="font-medium text-[var(--foreground)]">{rec.name}</div>
                        <div className="text-[12.5px] text-[var(--muted-foreground)] mt-0.5">
                          {rec.category} · {rec.item_count} bahan (Target{' '}
                          <span className="num-tabular">{formatPct(rec.target_margin_pct)}</span>)
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] text-[var(--muted-foreground)] whitespace-nowrap num-tabular">
                        {formatIDR(rec.selling_price_idr)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] font-medium text-[var(--foreground)] whitespace-nowrap num-tabular">
                        {formatIDR(rec.hpp_total_idr)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] font-medium text-[var(--fy-amber)] whitespace-nowrap num-tabular">
                        +{formatIDR(rec.yield_loss_penalty_idr)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right text-[13.5px] font-medium whitespace-nowrap num-tabular ${
                          rec.margin_idr <= 0
                            ? 'text-[var(--fy-rose)]'
                            : 'text-[var(--foreground)]'
                        }`}
                      >
                        {formatIDR(rec.margin_idr)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[14px] font-semibold text-[var(--foreground)] whitespace-nowrap num-tabular">
                        {formatPct(rec.margin_pct)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] text-[var(--muted-foreground)] whitespace-nowrap num-tabular">
                        {rec.bep_infinite || rec.bep_monthly_units === null
                          ? '∞ (Rugi)'
                          : `${formatInt(rec.bep_monthly_units)} porsi`}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <MarginStatusBadge status={rec.margin_status} />
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <Link
                          to={`/recipes/${rec.recipe_id}`}
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[var(--fy-accent-ink)] hover:bg-[var(--fy-100)] transition-colors whitespace-nowrap"
                        >
                          Edit Resep
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </m.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </m.div>
  );
}
