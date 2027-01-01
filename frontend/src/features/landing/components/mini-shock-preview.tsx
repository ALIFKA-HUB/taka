import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { TakaMiniIcon } from '@/components/brand/taka-mascot';
import { TakaLogoMark, type TakaMood } from '@/components/brand/taka-mascot';
import { TakaMascot3D, type TakaTrick } from '@/components/brand/taka-mascot-3d';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import {
  classifyMarginStatus,
  formatDeltaPP,
  formatIDR,
  formatPct,
  formatSignedIDR,
} from '@/lib/format';
import type { MarginStatus } from '@/types/api';

interface MiniShockPreviewProps {
  onTryOwnerDemo: () => void;
  demoLoading: boolean;
}

// Calibrated 100% to live Neon PostgreSQL seeded menu "Nasi Ayam Geprek Sambal Rawit" (Rp 17.500)
const MENU_SELLING_PRICE = 17500;
const TARGET_MARGIN_PCT = 30;
const BASE_CHICKEN_PRICE_PER_KG = 48000;
const BASE_CHILI_PRICE_PER_KG = 60000;
const BASE_CHICKEN_COST = (120 * BASE_CHICKEN_PRICE_PER_KG) / 800; // Rp 7.200 (120g EP @ Rp 48.000/kg, yield 80%)
const BASE_CHILI_COST = (25 * BASE_CHILI_PRICE_PER_KG) / 850; // Rp 1.764,71 (25g EP @ Rp 60.000/kg, yield 85%)
const BASE_OTHER_COST = 4600; // Beras 100g (Rp 1.600) + minyak 40ml (Rp 800) + kemasan (Rp 1.200) + overhead (Rp 1.000)
const BASE_HPP = Math.round(BASE_CHICKEN_COST + BASE_CHILI_COST + BASE_OTHER_COST); // Rp 13.565
const BASE_MARGIN_PCT = ((MENU_SELLING_PRICE - BASE_HPP) / MENU_SELLING_PRICE) * 100; // 22.49% (WASPADA)

function sliderColorFor(pct: number): string {
  if (pct >= 50) return 'var(--lp-danger)';
  if (pct >= 20) return 'var(--lp-amber)';
  return 'var(--lp-primary)';
}

function statusAccentColor(status: MarginStatus): string {
  if (status === 'SEHAT') return 'var(--lp-primary)';
  if (status === 'WASPADA') return 'var(--lp-amber)';
  return 'var(--lp-danger)';
}

function statusBarColor(status: MarginStatus): string {
  if (status === 'SEHAT') return '#08a35b';
  if (status === 'WASPADA') return '#b06d0a';
  return '#ef4444';
}

function buildCopilotTip(
  status: MarginStatus,
  gramasiFeasible: boolean,
  deltaPP: number,
  recommendedPrice: number,
  priceIncrease: number,
  recommendedChickenGrams: number
): string {
  if (status === 'SEHAT') {
    return 'Margin Nasi Ayam Geprek masih aman di atas target 30%. Belum perlu penyesuaian harga.';
  }
  if (gramasiFeasible) {
    if (deltaPP < -0.05) {
      return `Margin turun ${Math.abs(deltaPP).toFixed(1)} pp. Naikkan harga ke ${formatIDR(recommendedPrice)} atau kurangi fillet ayam ke ${recommendedChickenGrams} g.`;
    }
    return `Pada harga pasar saat ini (ayam Rp 48.000/kg), margin masih di bawah target 30%. Naikkan harga ke ${formatIDR(recommendedPrice)} atau efisienkan fillet ke ${recommendedChickenGrams} g.`;
  }
  return `Lonjakan terlalu tinggi untuk dipangkas lewat porsi saja. Disarankan Opsi A: sesuaikan harga jual ke ${formatIDR(recommendedPrice)} (+${formatIDR(priceIncrease)}).`;
}

interface MiniShockCalc {
  simHPP: number;
  deltaHPP: number;
  simMarginIDR: number;
  simMarginPct: number;
  deltaPP: number;
  status: MarginStatus;
  recommendedPrice: number;
  priceIncrease: number;
  recoveredMarginPct: number;
  mood: TakaMood;
  copilotTip: string;
}

function computeMiniShock(ayamShock: number, cabaiShock: number): MiniShockCalc {
  const chickenCost = BASE_CHICKEN_COST * (1 + ayamShock / 100);
  const chiliCost = BASE_CHILI_COST * (1 + cabaiShock / 100);
  const simHPP = Math.round(chickenCost + chiliCost + BASE_OTHER_COST);
  const deltaHPP = simHPP - BASE_HPP;
  const simMarginIDR = MENU_SELLING_PRICE - simHPP;
  const simMarginPct = (simMarginIDR / MENU_SELLING_PRICE) * 100;
  const deltaPP = simMarginPct - BASE_MARGIN_PCT;
  const status = classifyMarginStatus(simMarginPct);

  // Ceiling Rp500 formula identical to Go backend pricing.go
  const idealPrice = simHPP / (1 - TARGET_MARGIN_PCT / 100);
  const recommendedPrice = Math.max(MENU_SELLING_PRICE, Math.ceil(idealPrice / 500) * 500);
  const priceIncrease = recommendedPrice - MENU_SELLING_PRICE;
  const recoveredMarginPct = ((recommendedPrice - simHPP) / recommendedPrice) * 100;

  // Option B: chicken portion efficiency capped at 40% culinary quality floor (mirrors Go pricing.go)
  const requiredCostCut = Math.max(0, simHPP - MENU_SELLING_PRICE * (1 - TARGET_MARGIN_PCT / 100));
  const reductionRatio = chickenCost > 0 ? requiredCostCut / chickenCost : 0;
  const recommendedChickenGrams = Math.floor(120 * (1 - reductionRatio));
  const effectiveReductionPct = ((120 - recommendedChickenGrams) / 120) * 100;
  const gramasiFeasible =
    requiredCostCut > 0 && recommendedChickenGrams > 0 && effectiveReductionPct <= 40;

  const mood: TakaMood =
    status === 'RUGI' || status === 'KRITIS' ? 'panic' : status === 'WASPADA' ? 'alert' : 'happy';

  return {
    simHPP,
    deltaHPP,
    simMarginIDR,
    simMarginPct,
    deltaPP,
    status,
    recommendedPrice,
    priceIncrease,
    recoveredMarginPct,
    mood,
    copilotTip: buildCopilotTip(
      status,
      gramasiFeasible,
      deltaPP,
      recommendedPrice,
      priceIncrease,
      recommendedChickenGrams
    ),
  };
}

function ShockSliderField({
  id,
  label,
  meta,
  basePrice,
  max,
  value,
  onChange,
}: {
  id: string;
  label: string;
  meta: string;
  basePrice: number;
  max: number;
  value: number;
  onChange: (next: number) => void;
}) {
  const color = sliderColorFor(value);
  const trackPct = `${(value / max) * 100}%`;
  const simPrice = Math.round(basePrice * (1 + value / 100));

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <div>
          <label htmlFor={id} className="text-[14px] font-semibold text-[var(--lp-fg)]">
            {label}
          </label>
          <span className="ml-2 font-mono text-[11px] text-[var(--lp-fg-faint)]">{meta}</span>
        </div>
        <span className="font-mono text-[14px] font-medium num-tabular" style={{ color }}>
          +{value}%
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={5}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ '--slider-pct': trackPct, '--slider-color': color } as CSSProperties}
        className="takar-slider w-full"
      />
      <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[var(--lp-fg-faint)] num-tabular">
        <span>{formatIDR(basePrice)}/kg</span>
        <span>Simulasi: {formatIDR(simPrice)}/kg</span>
      </div>
    </div>
  );
}

function ShockEconomicsStage({
  calc,
  trickSignal,
  demoLoading,
  onTryOwnerDemo,
}: {
  calc: MiniShockCalc;
  trickSignal: { id: number; trick?: TakaTrick } | null;
  demoLoading: boolean;
  onTryOwnerDemo: () => void;
}) {
  const hppPct = (calc.simHPP / MENU_SELLING_PRICE) * 100;

  return (
    <div className="lg:col-span-7 flex flex-col gap-4">
      <div className="rounded-[20px] bg-[var(--lp-subtle)] lp-dot-grid-sm p-5 shadow-[inset_0_0_0_1px_var(--lp-border)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--lp-fg-faint)]">
              SAMPEL MENU KATALOG · TARGET 30%
            </p>
            <h4 className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[var(--lp-fg)]">
              Nasi Ayam Geprek Sambal Rawit
            </h4>
          </div>
          <MarginStatusBadge status={calc.status} />
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-[14px] bg-[var(--lp-bg)] p-3.5 shadow-[inset_0_0_0_1px_var(--lp-border)]">
            <p className="font-mono text-[10.5px] uppercase text-[var(--lp-fg-faint)]">
              HPP RIIL / PORSI
            </p>
            <p className="mt-1.5 text-[22px] font-extrabold tracking-[-0.035em] text-[var(--lp-fg)] num-tabular">
              {formatIDR(calc.simHPP)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--lp-danger)] num-tabular">
              {calc.deltaHPP === 0 ? 'Sesuai baseline' : formatSignedIDR(calc.deltaHPP)}
            </p>
          </div>

          <div className="rounded-[14px] bg-[var(--lp-bg)] p-3.5 shadow-[inset_0_0_0_1px_var(--lp-border)]">
            <p className="font-mono text-[10.5px] uppercase text-[var(--lp-fg-faint)]">
              MARGIN BERSIH
            </p>
            <p
              className="mt-1.5 text-[22px] font-extrabold tracking-[-0.035em] num-tabular"
              style={{ color: statusAccentColor(calc.status) }}
            >
              {formatPct(calc.simMarginPct)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--lp-fg-faint)] num-tabular">
              {Math.abs(calc.deltaPP) < 0.05
                ? 'Sesuai katalog DB (Waspada)'
                : formatDeltaPP(calc.deltaPP)}
            </p>
          </div>

          <div className="rounded-[14px] lp-dot-grid-emerald p-3.5 text-white">
            <p className="font-mono text-[10.5px] uppercase text-white/80">
              OPSI A · CEILING RP500
            </p>
            <p className="mt-1.5 text-[22px] font-extrabold tracking-[-0.035em] text-white num-tabular">
              {formatIDR(calc.recommendedPrice)}
            </p>
            <p className="mt-1 font-mono text-[11px] font-medium text-[#c9f25b] num-tabular">
              {calc.priceIncrease > 0
                ? `+${formatIDR(calc.priceIncrease)} → ${formatPct(calc.recoveredMarginPct)}`
                : 'Harga jual optimal'}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between font-mono text-[11px] text-[var(--lp-fg-soft)] mb-1.5 num-tabular">
            <span>HPP ({formatPct(hppPct)})</span>
            <span>Laba Bersih ({formatIDR(calc.simMarginIDR)})</span>
          </div>
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#c9f25b]/70">
            <div
              className="absolute inset-0 origin-left rounded-l-full transition-[transform,background-color] duration-150"
              style={{
                transform: `scaleX(${Math.min(1, Math.max(0, hppPct / 100))})`,
                backgroundColor: statusBarColor(calc.status),
              }}
            />
          </div>
        </div>
      </div>

      <div className="rounded-[20px] bg-[var(--lp-bg)] px-4 py-3.5 sm:px-5 sm:py-4 shadow-[var(--lp-shadow-card)] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-center sm:items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <TakaMascot3D
              mood={calc.mood}
              size={112}
              width={122}
              trickSignal={trickSignal}
              label="Reaksi 3D Taka terhadap simulasi harga"
            />
          </div>
          <div className="min-w-0 border-l-[3px] border-[#c9f25b] pl-3.5 text-left">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase text-[#05663a] dark:text-[#7bd93a]">
              <TakaMiniIcon className="h-4 w-4 shrink-0" />
              <span>Reaksi Live Taka · Klik Maskot</span>
            </div>
            <p className="mt-1 text-[13.5px] leading-[1.55] text-[var(--lp-fg-soft)]">
              {calc.copilotTip}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={demoLoading}
          onClick={onTryOwnerDemo}
          className="lp-pill-primary shrink-0 cursor-pointer disabled:opacity-60 fy-focus-ring"
        >
          <span>Buka Simulator</span>
          <span className="lp-pill-bubble bg-white/20 text-white">
            <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
          </span>
        </button>
      </div>
    </div>
  );
}

export function MiniShockPreview({ onTryOwnerDemo, demoLoading }: MiniShockPreviewProps) {
  const [ayamShock, setAyamShock] = useState(25);
  const [cabaiShock, setCabaiShock] = useState(80);
  const [trickSignal, setTrickSignal] = useState<{ id: number; trick?: TakaTrick } | null>(null);
  const trickSeq = useRef(0);

  const nudgeMascot = (trick: TakaTrick) => {
    trickSeq.current += 1;
    setTrickSignal({ id: trickSeq.current, trick });
  };

  const applyPreset = (ayam: number, cabai: number, trick: TakaTrick) => {
    setAyamShock(ayam);
    setCabaiShock(cabai);
    nudgeMascot(trick);
  };

  const calc = useMemo(() => computeMiniShock(ayamShock, cabaiShock), [ayamShock, cabaiShock]);

  return (
    <div className="rounded-[26px] bg-[var(--lp-bg)] p-3 sm:p-5 shadow-[var(--lp-shadow-elevated)]">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--lp-subtle)] px-4 py-3 shadow-[inset_0_0_0_1px_var(--lp-border)]">
        <div className="flex items-center gap-2.5">
          <TakaLogoMark size={24} />
          <span className="text-[14px] font-bold tracking-[-0.02em] text-[var(--lp-fg)]">
            Taka Price-Shock Workbench
          </span>
          <span className="hidden sm:inline-flex items-center rounded-full bg-[var(--lp-mint-soft)] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#05663a] dark:text-[#7bd93a]">
            INTERAKTIF
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset(0, 0, 'double-bounce')}
            className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-[var(--lp-fg-soft)] hover:bg-[var(--lp-muted)] hover:text-[var(--lp-fg)] transition-colors cursor-pointer fy-focus-ring"
          >
            Normal
          </button>
          <button
            type="button"
            onClick={() => applyPreset(25, 80, 'weigh-check')}
            className="rounded-full bg-[var(--lp-mint-soft)] px-3 py-1.5 text-[12px] font-semibold text-[#05663a] dark:text-[#7bd93a] hover:brightness-95 transition-[filter] cursor-pointer fy-focus-ring"
          >
            Ayam +25% · Cabai +80%
          </button>
          <button
            type="button"
            onClick={() => applyPreset(45, 85, 'wave-balance')}
            className="rounded-full bg-[var(--lp-danger-soft)] px-3 py-1.5 text-[12px] font-semibold text-[var(--lp-danger)] hover:brightness-95 transition-[filter] cursor-pointer fy-focus-ring"
          >
            Ekstrem Lebaran
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-[20px] bg-[var(--lp-subtle)] p-5 shadow-[inset_0_0_0_1px_var(--lp-border)] flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#08a35b] text-white">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
                <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--lp-fg)]">
                  Geser Lonjakan Pasar
                </h3>
              </div>
              {(ayamShock > 0 || cabaiShock > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setAyamShock(0);
                    setCabaiShock(0);
                  }}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--lp-fg-soft)] hover:text-[var(--lp-fg)] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <p className="mt-2 text-[13.5px] leading-[1.55] text-[var(--lp-fg-soft)]">
              Geser persentase kenaikan dua bahan dominan untuk melihat konversi susut AP → EP dan
              rekomendasi harga jual instan.
            </p>

            <div className="mt-6 space-y-6">
              <ShockSliderField
                id="landing-shock-ayam"
                label="Dada Ayam Fillet"
                meta="YIELD 80% · 120g EP"
                basePrice={BASE_CHICKEN_PRICE_PER_KG}
                max={60}
                value={ayamShock}
                onChange={setAyamShock}
              />
              <ShockSliderField
                id="landing-shock-cabai"
                label="Cabai Rawit Merah"
                meta="YIELD 85% · 25g EP"
                basePrice={BASE_CHILI_PRICE_PER_KG}
                max={100}
                value={cabaiShock}
                onChange={setCabaiShock}
              />
            </div>
          </div>

          <div className="rounded-[12px] bg-[var(--lp-bg)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--lp-border)] flex items-center justify-between gap-2">
            <span className="font-mono text-[11.5px] text-[var(--lp-fg-faint)]">
              HARGA KATALOG SAAT INI
            </span>
            <span className="font-mono text-[13px] font-medium text-[var(--lp-fg)] num-tabular">
              {formatIDR(MENU_SELLING_PRICE)} / porsi
            </span>
          </div>
        </div>

        <ShockEconomicsStage
          calc={calc}
          trickSignal={trickSignal}
          demoLoading={demoLoading}
          onTryOwnerDemo={onTryOwnerDemo}
        />
      </div>
    </div>
  );
}
