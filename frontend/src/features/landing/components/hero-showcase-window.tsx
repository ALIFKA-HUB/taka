import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  ChefHat,
  CircleDollarSign,
  LayoutDashboard,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { TakaLogoMark, TakaMascot } from '@/components/brand/taka-mascot';
import { formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface HeroShowcaseWindowProps {
  onLaunchOwnerDemo: () => void;
  demoLoading: boolean;
}

const ease = [0.22, 1, 0.36, 1] as const;
const hairline = 'inset-ring inset-ring-[#08140f]/8 dark:inset-ring-[#e7eee9]/12';
const panel = cn(hairline, 'rounded-[18px] bg-white dark:bg-[#172019]');
const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08a35b] dark:focus-visible:outline-[#19c46e]';
const softInk = 'text-[#47564f] dark:text-[#9ba69f]';
const mint = 'bg-[#e5f7ec] text-[#05663a] dark:bg-[#153323] dark:text-[#19c46e]';
const stats = [
  { icon: CircleDollarSign, value: 'Rp 6.144', label: 'Laba / Porsi', note: '+Rp 1.204 susut' },
  { icon: Target, value: '733', label: 'Target BEP / Bln', note: 'Rp 4,5jt tetap' },
  { icon: ShieldCheck, value: '0%', label: 'Ekspos HPP Staff', note: 'RBAC Aktif' },
];

function MarginSummary() {
  const reduce = useReducedMotion();
  const circumference = 2 * Math.PI * 21;
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 @[43rem]:grid-cols-[1.25fr_1fr_1fr_1fr]">
      <div className="flex flex-col justify-between gap-3 rounded-[18px] bg-[radial-gradient(rgba(255,255,255,0.24)_1px,transparent_1px),linear-gradient(155deg,#08a35b,#05663a)] [background-size:16px_16px,100%_100%] p-3 text-white sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] font-medium sm:text-[11px]">
          <div className="flex items-center gap-2">
            <div
              className="relative grid size-10 place-items-center sm:size-12"
              role="img"
              aria-label="3 dari 5 menu sehat, 60%"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                fill="none"
                strokeWidth="4"
                className="absolute inset-0 -rotate-90"
              >
                <circle cx="24" cy="24" r="21" stroke="white" strokeOpacity=".24" />
                <motion.circle
                  cx="24"
                  cy="24"
                  r="21"
                  stroke="#c9f25b"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={reduce ? false : { strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: circumference * 0.4 }}
                  transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.42, ease }}
                />
              </svg>
              3/5
            </div>
            <span aria-hidden className="hidden font-sans text-xs font-semibold @[55rem]:inline">
              Menu sehat
            </span>
          </div>
          <span className="rounded-full bg-white/20 px-1.5 py-1 sm:px-2.5">Target 30%</span>
        </div>
        <div>
          <div className="font-mono text-[23px] leading-none font-medium tracking-[-0.045em] sm:text-[30px]">
            29,35%
          </div>
          <div className="mt-1 text-[11px] font-semibold sm:text-xs">Rata-rata Margin</div>
        </div>
      </div>
      {stats.map(({ icon: Icon, value, label, note }) => (
        <div
          key={label}
          className={cn(panel, 'flex min-w-0 flex-col justify-between gap-3 p-3 sm:p-4')}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="grid size-8 place-items-center rounded-[12px] bg-[#08a35b] text-white sm:size-9 dark:bg-[#19c46e] dark:text-[#04291a]">
              <Icon aria-hidden size={18} />
            </span>
            <span
              className={cn(
                mint,
                'rounded-full px-2 py-1 font-mono text-[10px] font-medium @[56rem]:text-[11px]'
              )}
            >
              {note}
            </span>
          </div>
          <div>
            <div className="font-mono text-[20px] leading-none font-medium tracking-[-0.045em] sm:text-[26px]">
              {value}
            </div>
            <div className={cn(softInk, 'mt-1 text-[11px] font-semibold sm:text-xs')}>{label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

type ChartMode = 'normal' | 'shock';

// Snapshot of the demo recipes. A catalog-wide shock only changes ingredient costs.
const menus = [
  { label: 'Es Kopi', price: 18000, ingredients: 6919, fixed: 2300 },
  { label: 'Geprek', price: 17500, ingredients: 11365, fixed: 2200 },
  { label: 'Bowl', price: 24000, ingredients: 11619, fixed: 2400 },
  { label: 'Jumbo', price: 22000, ingredients: 9338, fixed: 2700 },
  { label: 'Paket', price: 17000, ingredients: 16238, fixed: 2700 },
].map(({ label, price, ingredients, fixed }) => {
  const margin = (factor: number) =>
    ((price - fixed - Math.round(ingredients * factor)) / price) * 100;
  return { label, normal: margin(1), shock: margin(1.25) };
});

function MenuProjection({
  mode,
  onChange,
}: {
  mode: ChartMode;
  onChange: (value: ChartMode) => void;
}) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  return (
    <div className={cn(panel, 'flex min-w-0 flex-col p-3.5 sm:p-5 lg:col-span-7')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-bold tracking-[-0.02em]">Proyeksi Margin per Menu</h3>
        <div
          role="group"
          aria-label="Perubahan harga semua bahan"
          className="flex rounded-full bg-[#f4f6f3] p-1 dark:bg-[#111712]"
        >
          {(['normal', 'shock'] as const).map(value => (
            <button
              type="button"
              key={value}
              aria-pressed={mode === value}
              onClick={() => onChange(value)}
              className={cn(
                focus,
                'cursor-pointer rounded-full px-3 py-2 text-[11px] font-semibold',
                mode === value
                  ? cn(hairline, 'bg-white shadow-[0_2px_5px_rgba(8,20,15,0.08)] dark:bg-[#172019]')
                  : softInk
              )}
            >
              {value === 'normal' ? (
                'Normal'
              ) : (
                <>
                  Shock <span className="font-mono font-medium">+25%</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>
      <div
        className={cn(
          softInk,
          'mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium'
        )}
      >
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-[#b9e8cc]" />
          Awal
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-[3px] bg-[linear-gradient(90deg,#08a35b_33%,#b06d0a_33%_67%,#ef4444_67%)] dark:bg-[linear-gradient(90deg,#19c46e_33%,#f0b45a_33%_67%,#f39191_67%)]" />
          {mode === 'normal' ? (
            'Saat ini'
          ) : (
            <>
              Bahan <span className="font-mono">+25%</span>
            </>
          )}
        </span>
      </div>
      {/* The shared axis spans +60 to -40 percentage points, with the zero line at 60%. */}
      <div className="relative mt-5 mb-6 ml-7 grid min-h-36 flex-1 grid-cols-5 font-mono text-[10px] sm:ml-9 sm:text-[11px]">
        {[60, 40, 20, 0, -20, -40].map(tick => (
          <div
            key={tick}
            aria-hidden
            className={cn(
              'pointer-events-none absolute inset-x-0 border-t',
              tick === 0
                ? 'border-[#7f8d86]/50'
                : 'border-dashed border-[#08140f]/8 dark:border-[#e7eee9]/12'
            )}
            style={{ top: 60 - tick + '%' }}
          >
            <span className={cn(softInk, 'absolute right-full -translate-y-1/2 pr-1 sm:pr-2')}>
              {tick}%
            </span>
          </div>
        ))}
        {menus.map(({ label, normal, shock }, i) => {
          const value = mode === 'normal' ? normal : shock;
          const color =
            value < 15
              ? 'bg-[#ef4444] dark:bg-[#f39191]'
              : value < 30
                ? 'bg-[#b06d0a] dark:bg-[#f0b45a]'
                : 'bg-[#08a35b] dark:bg-[#19c46e]';
          return (
            <div
              key={label}
              role="img"
              tabIndex={0}
              aria-label={label + ', awal ' + formatPct(normal) + ', proyeksi ' + formatPct(value)}
              onPointerEnter={() => setActive(label)}
              onPointerLeave={event => {
                if (!event.currentTarget.matches(':focus-visible')) setActive(null);
              }}
              onFocus={() => setActive(label)}
              onBlur={() => setActive(null)}
              onKeyDown={event => {
                if (event.key === 'Escape') setActive(null);
              }}
              className={cn(
                focus,
                'relative flex cursor-help justify-center gap-[3px] rounded-lg hover:bg-[#08a35b]/5 focus-visible:bg-[#08a35b]/5'
              )}
            >
              {[normal, value].map((pct, index) => (
                <motion.span
                  key={index}
                  className={cn(
                    'relative h-full w-[28%] max-w-5',
                    pct < 0
                      ? 'top-[60%] origin-top rounded-b-[6px]'
                      : 'bottom-[40%] origin-bottom rounded-t-[6px]',
                    index === 0 ? 'bg-[#b9e8cc]' : color
                  )}
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: Math.abs(pct) / 100 }}
                  transition={{ duration: reduce ? 0 : 0.5, ease }}
                />
              ))}
              <span className={cn(softInk, 'absolute top-full mt-2 whitespace-nowrap')}>
                {label}
              </span>
              {active === label && (
                <motion.span
                  aria-hidden
                  initial={reduce ? false : { opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduce ? 0 : 0.15 }}
                  className={cn(
                    'pointer-events-none absolute z-10 rounded-lg bg-[#04291a] px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap text-white shadow-[0_8px_20px_-6px_rgba(8,20,15,0.35)] dark:inset-ring dark:inset-ring-white/20',
                    i === 0 && 'left-0',
                    i === menus.length - 1 && 'right-0'
                  )}
                  style={{ bottom: Math.max(42, 42 + normal) + '%' }}
                >
                  {label} · {formatPct(value)}
                </motion.span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HeroShowcaseWindow({ onLaunchOwnerDemo, demoLoading }: HeroShowcaseWindowProps) {
  const reduce = useReducedMotion();
  const [chartMode, setChartMode] = useState<ChartMode>('normal');
  return (
    <div className="relative isolate mx-auto w-full max-w-[1200px] text-left font-sans text-[#08140f] lining-nums tabular-nums [perspective:1400px] dark:text-[#e7eee9]">
      <div
        aria-hidden
        className="pointer-events-none absolute top-[5%] left-0 -z-10 h-3/5 w-2/5 rounded-full bg-[#08a35b]/25 blur-[76px] dark:bg-[#19c46e]/12"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-[5%] -z-10 h-3/5 w-2/5 rounded-full bg-[#7bd93a]/25 blur-[76px] dark:bg-[#19c46e]/10"
      />
      <motion.div
        initial={reduce ? false : { rotateX: 8, y: 24, opacity: 0 }}
        animate={{ rotateX: 0, y: 0, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { duration: 0.7, delay: 0.14, ease }}
        className={cn(
          hairline,
          'flex gap-4 rounded-[26px] bg-white p-2.5 shadow-[0_30px_60px_-32px_rgba(8,20,15,0.4),0_8px_24px_-16px_rgba(8,20,15,0.15)] md:pr-5 dark:bg-[#172019] dark:shadow-[0_30px_60px_-32px_rgba(4,10,7,0.8)]'
        )}
      >
        <div
          aria-hidden
          className="hidden w-14 shrink-0 flex-col items-center gap-3 rounded-[18px] bg-[linear-gradient(180deg,#08a35b,#05663a)] py-4 text-white md:flex"
        >
          <TakaLogoMark onDark size={32} className="mb-3" />
          {[LayoutDashboard, BookOpen, SlidersHorizontal, ChartNoAxesCombined].map((Icon, i) => (
            <span
              key={i}
              className={cn(
                'relative grid size-9 place-items-center rounded-[12px]',
                i === 0 ? 'bg-white/25 inset-ring inset-ring-white/35' : 'bg-white/10'
              )}
            >
              {i === 0 && (
                <span className="absolute -left-2.5 h-4 w-[3px] rounded-r-full bg-[#c9f25b]" />
              )}
              <Icon size={18} />
            </span>
          ))}
        </div>
        <div className="@container min-w-0 flex-1 space-y-3 md:py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-1">
            <h2 className="text-[15px] font-bold tracking-[-0.025em] sm:text-[18px]">
              Dasbor Kesehatan Margin
            </h2>
            <div
              className={cn(
                hairline,
                softInk,
                'flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[11px] font-medium'
              )}
            >
              <span className="relative size-2 rounded-full bg-[#08a35b] dark:bg-[#19c46e]">
                <span className="absolute inset-0 rounded-full bg-inherit opacity-60 motion-safe:animate-ping" />
              </span>
              TEFA Kuliner · 5 Menu Aktif
            </div>
          </div>
          <MarginSummary />
          <div className="grid gap-3 lg:grid-cols-12">
            <MenuProjection mode={chartMode} onChange={setChartMode} />
            <div className={cn(panel, 'flex flex-col gap-3 p-3.5 sm:p-5 lg:col-span-5')}>
              <h3 className="text-[14px] font-bold tracking-[-0.02em]">
                Taka Copilot &amp; Antrean Live
              </h3>
              <div className="flex flex-1 flex-col items-center justify-center gap-3 @[24rem]:flex-row">
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={onLaunchOwnerDemo}
                  aria-label="Buka demo dasbor pemilik bersama Taka"
                  className={cn(
                    focus,
                    'shrink-0 cursor-pointer rounded-[22px] disabled:opacity-60'
                  )}
                >
                  <TakaMascot
                    size={68}
                    mood={chartMode === 'shock' ? 'alert' : 'happy'}
                    label="Status Taka Copilot"
                  />
                </button>
                <ul className="w-full min-w-0 space-y-1.5 text-[11.5px] leading-[1.45] font-medium [&>li]:flex [&>li]:items-center [&>li]:gap-2 [&>li]:rounded-[12px] [&>li]:bg-[#fafbfa] [&>li]:px-2.5 [&>li]:py-2 dark:[&>li]:bg-[#111712] [&_svg]:shrink-0">
                  <li>
                    <TrendingUp
                      aria-hidden
                      size={15}
                      className="text-[#b06d0a] dark:text-[#f0b45a]"
                    />
                    <span>
                      Dada Ayam <span className="font-mono">+25%</span> → HPP Geprek naik{' '}
                      <span className="font-mono whitespace-nowrap">Rp 1.575</span>
                    </span>
                  </li>
                  <li>
                    <Sparkles
                      aria-hidden
                      size={15}
                      className="text-[#08a35b] dark:text-[#19c46e]"
                    />
                    <span>
                      Saran Opsi A: naikkan jual ke{' '}
                      <span className="font-mono whitespace-nowrap">Rp 19.000</span>
                    </span>
                  </li>
                  <li>
                    <ChefHat aria-hidden size={15} className="text-[#08a35b] dark:text-[#19c46e]" />
                    <span>
                      Mode Dapur Staff: <span className="font-mono">10</span> porsi terkalibrasi
                    </span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onLaunchOwnerDemo}
                disabled={demoLoading}
                aria-busy={demoLoading}
                className={cn(
                  focus,
                  'group flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#08a35b] text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(8,163,91,0.7),inset_0_1px_0_rgba(255,255,255,0.25)] hover:bg-[#079352] disabled:cursor-wait disabled:opacity-60 motion-safe:transition-transform motion-safe:active:scale-[0.98] dark:bg-[#19c46e] dark:text-[#04291a] dark:hover:bg-[#7bd93a]'
                )}
              >
                {demoLoading ? 'Membuka dasbor…' : 'Buka Dasbor Live'}
                <span className="grid size-8 place-items-center rounded-full bg-white/20 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:rotate-45">
                  <ArrowUpRight aria-hidden size={17} />
                </span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
