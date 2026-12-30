import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { TakaLogoMark, type TakaMood } from '@/components/brand/taka-mascot';
import { TakaMascot3D, type TakaTrick } from '@/components/brand/taka-mascot-3d';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import { formatDeltaPP, formatIDR, formatPct, formatSignedIDR } from '@/lib/format';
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

function classifyMargin(pct: number): MarginStatus {
  if (pct <= 0) return 'RUGI';
  if (pct < 15) return 'KRITIS';
  if (pct < 30) return 'WASPADA';
  return 'SEHAT';
}

function sliderColorFor(pct: number): string {
  if (pct >= 50) return 'var(--lp-danger)';
  if (pct >= 20) return 'var(--lp-amber)';
  return 'var(--lp-primary)';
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

  const calc = useMemo(() => {
    const chickenCost = BASE_CHICKEN_COST * (1 + ayamShock / 100);
    const chiliCost = BASE_CHILI_COST * (1 + cabaiShock / 100);
    const simHPP = Math.round(chickenCost + chiliCost + BASE_OTHER_COST);
    const deltaHPP = simHPP - BASE_HPP;
    const simMarginIDR = MENU_SELLING_PRICE - simHPP;
    const simMarginPct = (simMarginIDR / MENU_SELLING_PRICE) * 100;
    const deltaPP = simMarginPct - BASE_MARGIN_PCT;
    const status = classifyMargin(simMarginPct);

    // Ceiling Rp500 formula identical to Go backend simulator_service.go
    const idealPrice = simHPP / (1 - TARGET_MARGIN_PCT / 100);
    const recommendedPrice = Math.max(MENU_SELLING_PRICE, Math.ceil(idealPrice / 500) * 500);
    const priceIncrease = recommendedPrice - MENU_SELLING_PRICE;
    const recoveredMarginPct = ((recommendedPrice - simHPP) / recommendedPrice) * 100;

    // Option B: chicken portion efficiency capped at 20% culinary quality floor
    const requiredCostCut = Math.max(
      0,
      simHPP - MENU_SELLING_PRICE * (1 - TARGET_MARGIN_PCT / 100)
    );
    const reductionRatio = chickenCost > 0 ? requiredCostCut / chickenCost : 0;
    const gramasiFeasible = requiredCostCut > 0 && reductionRatio <= 0.2;
    const recommendedChickenGrams = Math.round(120 * (1 - reductionRatio));

    const mood: TakaMood =
      status === 'RUGI' || status === 'KRITIS' ? 'panic' : status === 'WASPADA' ? 'alert' : 'happy';

    const copilotTip =
      status === 'SEHAT'
        ? 'Margin Nasi Ayam Geprek masih aman di atas target 30%. Belum perlu penyesuaian harga.'
        : gramasiFeasible
          ? deltaPP < -0.05
            ? `Margin turun ${Math.abs(deltaPP).toFixed(1)} pp. Naikkan harga ke ${formatIDR(recommendedPrice)} atau kurangi fillet ayam ke ${recommendedChickenGrams} g.`
            : `Pada harga pasar saat ini (ayam Rp 48.000/kg), margin masih di bawah target 30%. Naikkan harga ke ${formatIDR(recommendedPrice)} atau efisienkan fillet ke ${recommendedChickenGrams} g.`
          : `Lonjakan terlalu tinggi untuk dipangkas lewat porsi saja. Disarankan Opsi A: sesuaikan harga jual ke ${formatIDR(recommendedPrice)} (+${formatIDR(priceIncrease)}).`;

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
      gramasiFeasible,
      recommendedChickenGrams,
      mood,
      copilotTip,
    };
  }, [ayamShock, cabaiShock]);

  const ayamTrackPct = `${(ayamShock / 60) * 100}%`;
  const cabaiTrackPct = `${(cabaiShock / 100) * 100}%`;

  return (
    <div className="rounded-[26px] bg-[var(--lp-bg)] p-3 sm:p-5 shadow-[var(--lp-shadow-elevated)]">
      {/* Window Top Bar */}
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
            onClick={() => {
              setAyamShock(0);
              setCabaiShock(0);
              nudgeMascot('double-bounce');
            }}
            className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-[var(--lp-fg-soft)] hover:bg-[var(--lp-muted)] hover:text-[var(--lp-fg)] transition-colors cursor-pointer fy-focus-ring"
          >
            Normal
          </button>
          <button
            type="button"
            onClick={() => {
              setAyamShock(25);
              setCabaiShock(80);
              nudgeMascot('weigh-check');
            }}
            className="rounded-full bg-[var(--lp-mint-soft)] px-3 py-1.5 text-[12px] font-semibold text-[#05663a] dark:text-[#7bd93a] hover:brightness-95 transition-[filter] cursor-pointer fy-focus-ring"
          >
            Ayam +25% · Cabai +80%
          </button>
          <button
            type="button"
            onClick={() => {
              setAyamShock(45);
              setCabaiShock(85);
              nudgeMascot('wave-balance');
            }}
            className="rounded-full bg-[var(--lp-danger-soft)] px-3 py-1.5 text-[12px] font-semibold text-[var(--lp-danger)] hover:brightness-95 transition-[filter] cursor-pointer fy-focus-ring"
          >
            Ekstrem Lebaran
          </button>
        </div>
      </div>

      {/* Interactive Split: Left Sliders + Right Dot-Grid Economics Stage */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Interactive Shock Sliders */}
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
              {/* Slider 1: Dada Ayam Fillet */}
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <div>
                    <label
                      htmlFor="landing-shock-ayam"
                      className="text-[14px] font-semibold text-[var(--lp-fg)]"
                    >
                      Dada Ayam Fillet
                    </label>
                    <span className="ml-2 font-mono text-[11px] text-[var(--lp-fg-faint)]">
                      YIELD 80% · 120g EP
                    </span>
                  </div>
                  <span
                    className="font-mono text-[14px] font-medium num-tabular"
                    style={{ color: sliderColorFor(ayamShock) }}
                  >
                    +{ayamShock}%
                  </span>
                </div>
                <input
                  id="landing-shock-ayam"
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={ayamShock}
                  onChange={e => setAyamShock(Number(e.target.value))}
                  style={
                    {
                      '--slider-pct': ayamTrackPct,
                      '--slider-color': sliderColorFor(ayamShock),
                    } as React.CSSProperties
                  }
                  className="takar-slider w-full"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[var(--lp-fg-faint)] num-tabular">
                  <span>Rp 48.000/kg</span>
                  <span>
                    Simulasi:{' '}
                    {formatIDR(Math.round(BASE_CHICKEN_PRICE_PER_KG * (1 + ayamShock / 100)))}
                    /kg
                  </span>
                </div>
              </div>

              {/* Slider 2: Cabai Rawit Merah */}
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <div>
                    <label
                      htmlFor="landing-shock-cabai"
                      className="text-[14px] font-semibold text-[var(--lp-fg)]"
                    >
                      Cabai Rawit Merah
                    </label>
                    <span className="ml-2 font-mono text-[11px] text-[var(--lp-fg-faint)]">
                      YIELD 85% · 25g EP
                    </span>
                  </div>
                  <span
                    className="font-mono text-[14px] font-medium num-tabular"
                    style={{ color: sliderColorFor(cabaiShock) }}
                  >
                    +{cabaiShock}%
                  </span>
                </div>
                <input
                  id="landing-shock-cabai"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={cabaiShock}
                  onChange={e => setCabaiShock(Number(e.target.value))}
                  style={
                    {
                      '--slider-pct': cabaiTrackPct,
                      '--slider-color': sliderColorFor(cabaiShock),
                    } as React.CSSProperties
                  }
                  className="takar-slider w-full"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[var(--lp-fg-faint)] num-tabular">
                  <span>Rp 60.000/kg</span>
                  <span>Simulasi: {formatIDR(Math.round(60000 * (1 + cabaiShock / 100)))}/kg</span>
                </div>
              </div>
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

        {/* Right: Dot-Grid Economics Stage + Lime Bar Copilot Verdict */}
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

            {/* 3 KPI Stat Cards matching Tallywise application aesthetic */}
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
                  style={{
                    color:
                      calc.status === 'SEHAT'
                        ? 'var(--lp-primary)'
                        : calc.status === 'WASPADA'
                          ? 'var(--lp-amber)'
                          : 'var(--lp-danger)',
                  }}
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

            {/* Composition Ratio Bar */}
            <div className="mt-4">
              <div className="flex justify-between font-mono text-[11px] text-[var(--lp-fg-soft)] mb-1.5 num-tabular">
                <span>HPP ({formatPct((calc.simHPP / MENU_SELLING_PRICE) * 100)})</span>
                <span>Laba Bersih ({formatIDR(calc.simMarginIDR)})</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--lp-muted)] flex">
                <div
                  className="h-full rounded-l-full transition-[width,background-color] duration-200"
                  style={{
                    width: `${Math.min(100, Math.max(0, (calc.simHPP / MENU_SELLING_PRICE) * 100))}%`,
                    backgroundColor:
                      calc.status === 'SEHAT'
                        ? '#08a35b'
                        : calc.status === 'WASPADA'
                          ? '#b06d0a'
                          : '#ef4444',
                  }}
                />
                <div className="h-full flex-1 bg-[#c9f25b]/70" />
              </div>
            </div>
          </div>

          {/* Live 3D Taka Copilot Verdict Card with Signature 3px Lime Bar + Rotating Arrow Pill CTA */}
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
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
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
      </div>
    </div>
  );
}
