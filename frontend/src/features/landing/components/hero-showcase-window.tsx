import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  ChevronUp,
  History,
  LayoutDashboard,
  Package,
  Pencil,
  Play,
  Sliders,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { TakaLogoMark } from '@/components/brand/taka-mascot';
import { formatIDR, formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface HeroShowcaseWindowProps {
  onLaunchOwnerDemo: () => void;
  demoLoading: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d7347] dark:focus-visible:outline-[#19c46e]';

type PreviewMode = 'normal' | 'shock';

interface PreviewRecipe {
  id: number;
  label: string;
  shortLabel: string;
  sellingPriceIDR: number;
  baseHppIDR: number;
  shockDeltaIDR: number; // Live Neon DB delta for Dada Ayam Fillet +25%
}

// 100% calibrated to live Neon PostgreSQL seeded workspace ("TEFA Kuliner & Kedai Nusantara").
const LIVE_RECIPES: PreviewRecipe[] = [
  {
    id: 3,
    label: 'Paket Hemat Geprek + Telur Promo',
    shortLabel: 'Paket',
    sellingPriceIDR: 17000,
    baseHppIDR: 18938,
    shockDeltaIDR: 2250,
  },
  {
    id: 2,
    label: 'Nasi Ayam Geprek Sambal Rawit',
    shortLabel: 'Geprek',
    sellingPriceIDR: 17500,
    baseHppIDR: 13565,
    shockDeltaIDR: 1800,
  },
  {
    id: 4,
    label: 'Rice Bowl Ayam Sambal Matah',
    shortLabel: 'Rice Bowl',
    sellingPriceIDR: 24000,
    baseHppIDR: 14019,
    shockDeltaIDR: 1500,
  },
  {
    id: 5,
    label: 'Kopi Susu Creamy Jumbo 350ml',
    shortLabel: 'Kopi Susu',
    sellingPriceIDR: 22000,
    baseHppIDR: 12038,
    shockDeltaIDR: 0,
  },
  {
    id: 1,
    label: 'Es Kopi Susu Gula Aren 250ml',
    shortLabel: 'Es Kopi',
    sellingPriceIDR: 18000,
    baseHppIDR: 9219,
    shockDeltaIDR: 0,
  },
];

// Exact Top 5 Sensitivity (+10%) from GET /api/v1/analytics/sensitivity?shock_pct=10
const TOP_SENSITIVITY = [
  {
    rank: 1,
    name: 'Dada Ayam Fillet',
    menus: 3,
    share: '40,02%',
    erosion: '-Rp 2.220',
    swatch: '#f4c9b4',
    tone: 'text-[var(--fy-rose)] bg-[var(--fy-rose-bg)]',
  },
  {
    rank: 2,
    name: 'Biji Kopi Espresso',
    menus: 2,
    share: '13,66%',
    erosion: '-Rp 758',
    swatch: '#cdeccf',
    tone: 'text-[var(--fy-amber)] bg-[var(--fy-amber-bg)]',
  },
  {
    rank: 3,
    name: 'Susu UHT Full Cream',
    menus: 2,
    share: '11,59%',
    erosion: '-Rp 643',
    swatch: '#cfd6f7',
    tone: 'text-[var(--fy-accent-ink)] bg-[var(--fy-100)]',
  },
  {
    rank: 4,
    name: 'Beras Pandan Wangi',
    menus: 3,
    share: '9,52%',
    erosion: '-Rp 528',
    swatch: '#f5deb3',
    tone: 'text-[var(--fy-accent-ink)] bg-[var(--fy-100)]',
  },
];

const SIDEBAR_MAIN = [
  { label: 'Dasbor Utama', icon: LayoutDashboard, active: true },
  { label: 'Simulasi Harga', icon: Activity, active: false },
  { label: 'Resep & Takaran', icon: UtensilsCrossed, active: false },
  { label: 'Daftar Bahan', icon: Package, active: false },
];

const SIDEBAR_GENERAL = [
  { label: 'Riwayat Harga', icon: History },
  { label: 'Panduan & Istilah', icon: BookOpen },
];

/**
 * Authentic interactive preview mirroring the real AppShell + DashboardPage (/dashboard)
 * with exact live Neon PostgreSQL workspace KPIs, Botanical Bento cards, Pill-Bar chart,
 * Top Sensitivity list, and dark concentric-ring Skenario Pasar launcher.
 */
export function HeroShowcaseWindow({ onLaunchOwnerDemo, demoLoading }: HeroShowcaseWindowProps) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<PreviewMode>('normal');
  const [selectedIdx, setSelectedIdx] = useState<number>(4); // Es Kopi Susu (peak healthy)

  const computed = useMemo(() => {
    const items = LIVE_RECIPES.map(r => {
      const hppIDR = mode === 'shock' ? r.baseHppIDR + r.shockDeltaIDR : r.baseHppIDR;
      const marginIDR = r.sellingPriceIDR - hppIDR;
      const marginPct = (marginIDR / r.sellingPriceIDR) * 100;
      const isHealthy = marginPct >= 30;
      const isCriticalOrLoss = marginPct < 15;
      return { ...r, hppIDR, marginIDR, marginPct, isHealthy, isCriticalOrLoss };
    });

    const avgMarginPct = items.reduce((s, x) => s + x.marginPct, 0) / items.length;
    const avgMarginIDR = Math.round(items.reduce((s, x) => s + x.marginIDR, 0) / items.length);
    const catalogBEP = avgMarginIDR > 0 ? Math.ceil(4500000 / avgMarginIDR) : null;
    const sehatCount = items.filter(x => x.isHealthy).length;
    const kritisCount = items.filter(x => x.isCriticalOrLoss).length;
    const waspadaCount = items.length - sehatCount - kritisCount;

    return { items, avgMarginPct, avgMarginIDR, catalogBEP, sehatCount, waspadaCount, kritisCount };
  }, [mode]);

  const activeItem = computed.items[selectedIdx] ?? computed.items[0];

  return (
    <div className="relative isolate mx-auto w-full max-w-[1200px] text-left font-sans text-[var(--foreground)] lining-nums tabular-nums [perspective:1400px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[6%] left-0 -z-10 h-3/5 w-2/5 rounded-full bg-[#1d7347]/20 blur-[76px] dark:bg-[#19c46e]/12"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-[6%] -z-10 h-3/5 w-2/5 rounded-full bg-[#7bd93a]/20 blur-[76px] dark:bg-[#19c46e]/10"
      />

      <motion.div
        initial={reduce ? false : { rotateX: 6, y: 20, opacity: 0 }}
        animate={{ rotateX: 0, y: 0, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { duration: 0.65, delay: 0.14, ease: EASE }}
        className="rounded-[26px] bg-[var(--background)] p-2.5 sm:p-3.5 shadow-[0_30px_60px_-32px_rgba(8,20,15,0.42),0_8px_24px_-16px_rgba(8,20,15,0.16),inset_0_0_0_1px_var(--border)] dark:shadow-[0_30px_60px_-32px_rgba(4,10,7,0.85),inset_0_0_0_1px_var(--border)]"
      >
        <div className="flex gap-3.5">
          {/* Authentic AppShell Sidebar Mirror */}
          <aside
            aria-hidden="true"
            className="hidden lg:flex w-[190px] shrink-0 flex-col justify-between rounded-[20px] bg-[var(--card)] p-3.5 shadow-[inset_0_0_0_1px_var(--border)]"
          >
            <div>
              <div className="flex items-center gap-2.5 px-1.5 pb-4">
                <TakaLogoMark size={28} />
                <span className="text-[17px] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
                  Taka
                </span>
              </div>

              <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--fy-faint)]">
                Menu
              </p>
              <ul className="space-y-1">
                {SIDEBAR_MAIN.map(({ label, icon: Icon, active }) => (
                  <li
                    key={label}
                    className={cn(
                      'relative flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-[12.5px] font-medium',
                      active
                        ? 'bg-[var(--muted)] text-[var(--foreground)] font-semibold'
                        : 'text-[var(--muted-foreground)]'
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3.5px] rounded-r-full bg-[#1d7347] dark:bg-[#7daa8d]" />
                    )}
                    <Icon
                      size={15}
                      className={
                        active ? 'text-[#1d7347] dark:text-[#7daa8d]' : 'text-[var(--fy-faint)]'
                      }
                    />
                    <span className="truncate">{label}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-4 px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--fy-faint)]">
                Umum
              </p>
              <ul className="space-y-1">
                {SIDEBAR_GENERAL.map(({ label, icon: Icon }) => (
                  <li
                    key={label}
                    className="flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-[12.5px] font-medium text-[var(--muted-foreground)]"
                  >
                    <Icon size={15} className="text-[var(--fy-faint)]" />
                    <span className="truncate">{label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchOwnerDemo}
              disabled={demoLoading}
              className={cn(
                FOCUS,
                'mt-4 flex w-full items-center justify-between gap-2 rounded-[14px] bg-[var(--muted)] px-3 py-2 text-[11.5px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] transition-colors cursor-pointer disabled:opacity-60'
              )}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Sparkles size={13} className="text-[#1d7347] dark:text-[#7daa8d]" />
                Tanya Taka
              </span>
              <span className="font-mono text-[10px] text-[var(--fy-faint)]">Ctrl+K</span>
            </button>
          </aside>

          {/* Main Dashboard Stage mirroring /dashboard */}
          <div className="min-w-0 flex-1 rounded-[20px] bg-[var(--muted)] p-3.5 sm:p-5 space-y-3.5">
            {/* Dashboard Page Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[19px] sm:text-[22px] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
                    Dasbor Utama
                  </h2>
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[var(--muted-foreground)] shadow-[inset_0_0_0_1px_var(--border)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1d7347] dark:bg-[#19c46e]" />
                    TEFA Kuliner · 5 Menu Aktif
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                  Pratinjau langsung data katalog Neon PostgreSQL · klik tombol untuk masuk akun
                  demo.
                </p>
              </div>

              <button
                type="button"
                onClick={onLaunchOwnerDemo}
                disabled={demoLoading}
                aria-busy={demoLoading}
                className={cn(
                  FOCUS,
                  'group inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[linear-gradient(135deg,#1d7347,#0d3521)] pl-4 pr-1.5 text-[13px] font-semibold text-[#f2f8f4] shadow-[0_10px_22px_-10px_rgba(13,53,33,0.65)] hover:brightness-110 transition-[filter] disabled:opacity-60'
                )}
              >
                <span>{demoLoading ? 'Membuka dasbor…' : 'Buka Dasbor Live'}</span>
                <span className="grid size-7 place-items-center rounded-full bg-white/18 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:rotate-45">
                  <ArrowUpRight aria-hidden="true" size={14} />
                </span>
              </button>
            </div>

            {/* Row 1: Exact 4 Botanical Bento KPI Cards */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
              {/* Card 1: Hero 135deg Forest Gradient */}
              <div className="rounded-[18px] bg-[linear-gradient(135deg,#1d7347,#0d3521)] p-3.5 sm:p-4 text-[#f1f8f3] flex flex-col justify-between gap-2.5 shadow-[0_16px_30px_-20px_rgba(13,53,33,0.75)]">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12.5px] sm:text-[13.5px] font-medium text-[#f1f8f3]/95">
                    Rata-rata Untung
                  </span>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/16 text-[#f1f8f3]">
                    <ArrowUpRight size={14} />
                  </span>
                </div>
                <p className="text-[26px] sm:text-[32px] font-semibold leading-none tracking-[-0.04em] num-tabular">
                  {formatPct(computed.avgMarginPct)}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] text-[#b9e6cb]">
                  <span className="inline-flex items-center gap-0.5 rounded-[5px] px-1.5 text-[10px] leading-4 shadow-[inset_0_0_0_1px_currentColor]">
                    30%
                    <ChevronUp size={10} strokeWidth={2.5} />
                  </span>
                  <span className="truncate">Target sehat UMKM</span>
                </p>
              </div>

              {/* Card 2: Laba / Porsi */}
              <div className="rounded-[18px] bg-[var(--card)] p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 shadow-[inset_0_0_0_1px_var(--border)]">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12.5px] sm:text-[13.5px] font-medium text-[var(--foreground)]">
                    Untung / Porsi
                  </span>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
                    <ArrowUpRight size={14} />
                  </span>
                </div>
                <p className="text-[24px] sm:text-[28px] font-semibold leading-none tracking-[-0.04em] text-[var(--foreground)] num-tabular">
                  {formatIDR(computed.avgMarginIDR)}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] num-tabular">
                  <span className="inline-flex items-center rounded-[5px] px-1.5 text-[10px] leading-4 text-[var(--fy-amber)] bg-[var(--fy-amber-bg)] shadow-[inset_0_0_0_1px_currentColor]">
                    +Rp 1.204
                  </span>
                  <span className="truncate">Penalti yield</span>
                </p>
              </div>

              {/* Card 3: Target BEP / Bln */}
              <div className="rounded-[18px] bg-[var(--card)] p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 shadow-[inset_0_0_0_1px_var(--border)]">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12.5px] sm:text-[13.5px] font-medium text-[var(--foreground)]">
                    Target Balik Modal
                  </span>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
                    <Pencil size={13} />
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 num-tabular">
                  <span className="text-[26px] sm:text-[32px] font-semibold leading-none tracking-[-0.04em] text-[var(--foreground)]">
                    {computed.catalogBEP ?? '∞'}
                  </span>
                  <span className="text-[12px] font-medium text-[var(--muted-foreground)]">
                    porsi
                  </span>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)] truncate num-tabular">
                  Biaya tetap Rp 4.500.000/bln
                </p>
              </div>

              {/* Card 4: Menu Sehat */}
              <div className="rounded-[18px] bg-[var(--card)] p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 shadow-[inset_0_0_0_1px_var(--border)]">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12.5px] sm:text-[13.5px] font-medium text-[var(--foreground)]">
                    Menu Sehat
                  </span>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
                    <ArrowUpRight size={14} />
                  </span>
                </div>
                <div className="flex items-baseline gap-1 num-tabular">
                  <span className="text-[26px] sm:text-[32px] font-semibold leading-none tracking-[-0.04em] text-[var(--foreground)]">
                    {computed.sehatCount}
                  </span>
                  <span className="text-[16px] font-medium text-[var(--muted-foreground)]">
                    / 5
                  </span>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)] truncate num-tabular">
                  {computed.waspadaCount} Waspada · {computed.kritisCount} Kritis/Rugi
                </p>
              </div>
            </div>

            {/* Row 2: 12-Col Bento Analytics matching DashboardPage */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              {/* Left (5 cols): Analitik Margin Menu (Pill-Bar Chart) */}
              <div className="md:col-span-5 rounded-[18px] bg-[var(--card)] p-4 shadow-[inset_0_0_0_1px_var(--border)] flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                      Analitik Margin Menu
                    </h3>
                    <p className="text-[11.5px] text-[var(--muted-foreground)]">
                      Bar berarsir = di bawah ambang sehat 30%.
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label="Mode skenario grafik"
                    className="flex rounded-full bg-[var(--muted)] p-0.5 text-[10.5px] font-semibold"
                  >
                    {(['normal', 'shock'] as const).map(val => (
                      <button
                        key={val}
                        type="button"
                        aria-pressed={mode === val}
                        onClick={() => setMode(val)}
                        className={cn(
                          FOCUS,
                          'cursor-pointer rounded-full px-2.5 py-1 transition-colors',
                          mode === val
                            ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                            : 'text-[var(--muted-foreground)]'
                        )}
                      >
                        {val === 'normal' ? 'Normal' : 'Ayam +25%'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pill Bars mirroring PillBarChart */}
                <ol className="grid grid-cols-5 gap-2.5 h-[142px] pt-4">
                  {computed.items.map((item, idx) => {
                    const isSelected = idx === selectedIdx;
                    const heightPct = Math.max(
                      24,
                      Math.min(100, Math.round((Math.max(0, item.marginPct) / 60) * 100))
                    );
                    const fillClass = !item.isHealthy
                      ? 'fy-hatch'
                      : isSelected
                        ? 'bg-[#7daa8d]'
                        : idx === 4
                          ? 'bg-[#0d3521] dark:bg-[#43865f]'
                          : 'bg-[#1d7347]';

                    return (
                      <li key={item.id} className="grid grid-rows-[1fr_auto] gap-2 min-w-0">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${item.label}: margin ${formatPct(item.marginPct)}`}
                          onClick={() => setSelectedIdx(idx)}
                          onPointerEnter={() => setSelectedIdx(idx)}
                          style={{ height: `${heightPct}%` }}
                          className={cn(
                            FOCUS,
                            'relative self-end w-full min-h-[30px] rounded-full overflow-hidden cursor-pointer'
                          )}
                        >
                          <motion.span
                            layout
                            transition={{ duration: reduce ? 0 : 0.38, ease: EASE }}
                            className={cn(
                              'block h-full w-full rounded-full transition-[filter] hover:brightness-105',
                              fillClass
                            )}
                          />
                        </button>
                        <span
                          className={cn(
                            'text-center text-[10.5px] truncate',
                            isSelected
                              ? 'font-semibold text-[var(--foreground)]'
                              : 'text-[var(--fy-faint)]'
                          )}
                        >
                          {item.shortLabel}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {/* Contextual Selected Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--muted)] px-3 py-2 text-[11.5px] num-tabular">
                  <span className="font-medium text-[var(--foreground)] truncate">
                    {activeItem.shortLabel} ·{' '}
                    <strong
                      className={
                        activeItem.isHealthy
                          ? 'text-[#1d7347] dark:text-[#7bd93a]'
                          : activeItem.isCriticalOrLoss
                            ? 'text-[var(--fy-rose)]'
                            : 'text-[var(--fy-amber)]'
                      }
                    >
                      {formatPct(activeItem.marginPct)}
                    </strong>
                  </span>
                  <span className="text-[var(--muted-foreground)] shrink-0">
                    HPP{' '}
                    <strong className="text-[var(--foreground)]">
                      {formatIDR(activeItem.hppIDR)}
                    </strong>{' '}
                    · Jual {formatIDR(activeItem.sellingPriceIDR)}
                  </span>
                </div>
              </div>

              {/* Middle (4 cols): Top Bahan Sensitif (+10%) */}
              <div className="md:col-span-4 rounded-[18px] bg-[var(--card)] p-4 shadow-[inset_0_0_0_1px_var(--border)] flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                    Top Bahan Sensitif
                  </h3>
                  <p className="text-[11.5px] text-[var(--muted-foreground)]">
                    Gerusan laba saat harga naik +10%.
                  </p>
                </div>
                <ul className="space-y-2.5">
                  {TOP_SENSITIVITY.map(item => (
                    <li key={item.rank} className="flex items-center gap-2.5">
                      <span
                        className="grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-[#131a15]/80 num-tabular"
                        style={{ backgroundColor: item.swatch }}
                      >
                        #{item.rank}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-medium text-[var(--foreground)] truncate">
                          {item.name}
                        </p>
                        <p className="text-[10.5px] text-[var(--fy-faint)] truncate num-tabular">
                          {item.menus} menu · {item.share} risiko
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-[6px] px-1.5 py-0.5 text-[10.5px] font-medium num-tabular shadow-[inset_0_0_0_1px_currentColor]',
                          item.tone
                        )}
                      >
                        {item.erosion}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right (3 cols): Dark Swirl Skenario Pasar Card */}
              <div className="md:col-span-3 fy-swirl !rounded-[18px] p-4 flex flex-col justify-between text-[#eef6f1]">
                <div>
                  <h3 className="text-[15px] font-medium tracking-[-0.02em] text-[#eef6f1]">
                    Skenario Pasar
                  </h3>
                  <p className="mt-1 text-[11.5px] text-[#b9d4c3] leading-relaxed">
                    Uji instan Ayam +25% &amp; Cabai +80% ke seluruh katalog.
                  </p>
                </div>

                <div className="my-4 text-center">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-[#b9d4c3]">
                    Risiko #1 Katalog
                  </p>
                  <p className="mt-1 text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#eef6f1] num-tabular">
                    -Rp 2.220
                  </p>
                  <p className="mt-1 text-[11.5px] text-[#b9e6cb]">Dada Ayam Fillet</p>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onLaunchOwnerDemo}
                    disabled={demoLoading}
                    aria-label="Jalankan simulasi preset di dasbor demo"
                    className={cn(
                      FOCUS,
                      'grid size-10 place-items-center rounded-full bg-[#f1f8f3] text-[#0d3521] hover:scale-105 transition-transform cursor-pointer disabled:opacity-60'
                    )}
                  >
                    <Play size={15} className="fill-current ml-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode(prev => (prev === 'normal' ? 'shock' : 'normal'))}
                    aria-label="Ubah pratinjau skenario Ayam +25%"
                    className={cn(
                      FOCUS,
                      'grid size-10 place-items-center rounded-full bg-[#165736] text-[#eef6f1] hover:bg-[#1d7347] hover:scale-105 transition-[transform,background-color] cursor-pointer'
                    )}
                  >
                    <Sliders size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
