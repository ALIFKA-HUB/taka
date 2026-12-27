import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { TakaLogoMark, TakaMascot, type TakaMood } from '@/components/brand/taka-mascot';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import { formatDeltaPP, formatIDR, formatPct, formatSignedIDR } from '@/lib/format';
import type { MarginStatus } from '@/types/api';

interface MiniShockPreviewProps {
  onTryOwnerDemo: () => void;
  demoLoading: boolean;
}

// Calibrated to the live seeded menu "Nasi Ayam Geprek Sambal Rawit" (Rp 17.500)
const MENU_SELLING_PRICE = 17500;
const TARGET_MARGIN_PCT = 30;
const BASE_CHICKEN_COST = 6300; // 120g EP @ Rp 42.000/kg, yield 80% -> 150g AP
const BASE_CHILI_COST = 1765; // 25g EP @ Rp 60.000/kg, yield 85% -> 29.4g AP
const BASE_OTHER_COST = 4150; // Beras 100g + minyak 40ml + kemasan + overhead
const BASE_HPP = BASE_CHICKEN_COST + BASE_CHILI_COST + BASE_OTHER_COST; // Rp 12.215
const BASE_MARGIN_PCT = ((MENU_SELLING_PRICE - BASE_HPP) / MENU_SELLING_PRICE) * 100; // 30.2%

function classifyMargin(pct: number): MarginStatus {
  if (pct <= 0) return 'RUGI';
  if (pct < 15) return 'KRITIS';
  if (pct < 30) return 'WASPADA';
  return 'SEHAT';
}

function sliderColorFor(pct: number): string {
  if (pct >= 50) return 'var(--fy-rose)';
  if (pct >= 20) return 'var(--fy-amber)';
  return 'var(--fy-700)';
}

export function MiniShockPreview({ onTryOwnerDemo, demoLoading }: MiniShockPreviewProps) {
  const [ayamShock, setAyamShock] = useState(25);
  const [cabaiShock, setCabaiShock] = useState(40);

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
          ? `Margin turun ${Math.abs(deltaPP).toFixed(1)} pp. Naikkan harga ke ${formatIDR(recommendedPrice)} atau kurangi fillet ayam ke ${recommendedChickenGrams} g.`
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
    <div className="rounded-[26px] bg-gradient-to-br from-[#e2ece5] via-[#eef3ef] to-[#d9e7dd] dark:from-[#13261b] dark:via-[#111b15] dark:to-[#0f2217] p-3 sm:p-5 md:p-7 shadow-[var(--shadow-card)]">
      {/* Elevated Taka Application Frame */}
      <div className="rounded-[20px] bg-[var(--muted)] p-3 sm:p-4 shadow-[var(--shadow-overlay)]">
        {/* Mini Window Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--card)] px-4 py-2.5 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-2.5">
            <TakaLogoMark size={24} />
            <span className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
              Taka Simulator
            </span>
            <span className="hidden sm:inline-flex items-center rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)]">
              Interaktif Langsung
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAyamShock(0);
                setCabaiShock(0);
              }}
              className="rounded-full px-3 py-1 text-[11.5px] font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors cursor-pointer fy-focus-ring"
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => {
                setAyamShock(25);
                setCabaiShock(40);
              }}
              className="rounded-full bg-[var(--fy-100)] px-3 py-1 text-[11.5px] font-medium text-[var(--fy-accent-ink)] hover:brightness-95 transition-[filter] cursor-pointer fy-focus-ring"
            >
              Ayam +25% · Cabai +40%
            </button>
            <button
              type="button"
              onClick={() => {
                setAyamShock(45);
                setCabaiShock(85);
              }}
              className="rounded-full bg-[var(--fy-rose-bg)] px-3 py-1 text-[11.5px] font-medium text-[var(--fy-rose)] hover:brightness-95 transition-[filter] cursor-pointer fy-focus-ring"
            >
              Ekstrem Lebaran
            </button>
          </div>
        </div>

        {/* Workspace Split: Sliders on Left, Live Economics + Taka Copilot on Right */}
        <div className="mt-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Left: Interactive Shock Sliders */}
          <div className="lg:col-span-5 fy-card p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                  <h3 className="text-[15.5px] font-medium tracking-[-0.02em] text-[var(--foreground)]">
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
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
              <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">
                Uji langsung bagaimana kenaikan bahan baku menekan HPP dan margin per porsi.
              </p>

              <div className="mt-5 space-y-5">
                {/* Slider 1: Dada Ayam Fillet */}
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <div>
                      <label
                        htmlFor="landing-shock-ayam"
                        className="text-[13.5px] font-medium text-[var(--foreground)]"
                      >
                        Dada Ayam Fillet
                      </label>
                      <span className="ml-2 text-[11.5px] text-[var(--fy-faint)]">
                        Yield 80% · 120g EP
                      </span>
                    </div>
                    <span
                      className="text-[14px] font-semibold num-tabular"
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
                  <div className="mt-1.5 flex justify-between text-[11.5px] text-[var(--fy-faint)] num-tabular">
                    <span>Rp 42.000/kg</span>
                    <span>Simulasi: {formatIDR(Math.round(42000 * (1 + ayamShock / 100)))}/kg</span>
                  </div>
                </div>

                {/* Slider 2: Cabai Rawit Merah */}
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <div>
                      <label
                        htmlFor="landing-shock-cabai"
                        className="text-[13.5px] font-medium text-[var(--foreground)]"
                      >
                        Cabai Rawit Merah
                      </label>
                      <span className="ml-2 text-[11.5px] text-[var(--fy-faint)]">
                        Yield 85% · 25g EP
                      </span>
                    </div>
                    <span
                      className="text-[14px] font-semibold num-tabular"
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
                  <div className="mt-1.5 flex justify-between text-[11.5px] text-[var(--fy-faint)] num-tabular">
                    <span>Rp 60.000/kg</span>
                    <span>
                      Simulasi: {formatIDR(Math.round(60000 * (1 + cabaiShock / 100)))}/kg
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[14px] bg-[var(--muted)] px-3.5 py-2.5 text-[12px] text-[var(--muted-foreground)] flex items-center justify-between gap-2 num-tabular">
              <span>Harga jual katalog</span>
              <span className="font-semibold text-[var(--foreground)]">
                {formatIDR(MENU_SELLING_PRICE)} / porsi
              </span>
            </div>
          </div>

          {/* Right: Reactive Menu Economics & Taka Copilot Verdict */}
          <div className="lg:col-span-7 flex flex-col gap-3.5">
            {/* Live Metric Card */}
            <div className="fy-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                    Dampak Langsung Menu Sampel
                  </p>
                  <h4 className="mt-1 text-[18px] font-medium tracking-[-0.02em] text-[var(--foreground)]">
                    Nasi Ayam Geprek Sambal Rawit
                  </h4>
                </div>
                <MarginStatusBadge status={calc.status} />
              </div>

              {/* 3 KPI Strip */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-[14px] bg-[var(--muted)] p-3.5">
                  <p className="text-[11.5px] text-[var(--muted-foreground)]">HPP Riil / Porsi</p>
                  <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[var(--foreground)] num-tabular">
                    {formatIDR(calc.simHPP)}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--fy-faint)] num-tabular">
                    {calc.deltaHPP === 0
                      ? 'Sesuai baseline'
                      : `${formatSignedIDR(calc.deltaHPP)} dari awal`}
                  </p>
                </div>

                <div className="rounded-[14px] bg-[var(--muted)] p-3.5">
                  <p className="text-[11.5px] text-[var(--muted-foreground)]">Margin Bersih</p>
                  <p
                    className="mt-1 text-[22px] font-semibold tracking-[-0.03em] num-tabular"
                    style={{
                      color:
                        calc.status === 'SEHAT'
                          ? 'var(--fy-accent-ink)'
                          : calc.status === 'WASPADA'
                            ? 'var(--fy-amber)'
                            : 'var(--fy-rose)',
                    }}
                  >
                    {formatPct(calc.simMarginPct)}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--fy-faint)] num-tabular">
                    {calc.deltaPP === 0 ? 'Target 30,0% terpenuhi' : formatDeltaPP(calc.deltaPP)}
                  </p>
                </div>

                <div className="rounded-[14px] bg-[var(--fy-100)] p-3.5">
                  <p className="text-[11.5px] font-medium text-[var(--fy-accent-ink)]">
                    Opsi A (Ceiling Rp500)
                  </p>
                  <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[var(--fy-accent-ink)] num-tabular">
                    {formatIDR(calc.recommendedPrice)}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--fy-accent-ink)]/85 num-tabular">
                    {calc.priceIncrease > 0
                      ? `+${formatIDR(calc.priceIncrease)} → ${formatPct(calc.recoveredMarginPct)}`
                      : 'Harga jual sudah optimal'}
                  </p>
                </div>
              </div>

              {/* Margin Composition Bar */}
              <div className="mt-4">
                <div className="flex justify-between text-[11.5px] text-[var(--muted-foreground)] mb-1.5 num-tabular">
                  <span>Komposisi HPP ({formatPct((calc.simHPP / MENU_SELLING_PRICE) * 100)})</span>
                  <span>Laba ({formatIDR(calc.simMarginIDR)})</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--muted)] flex">
                  <div
                    className="h-full rounded-l-full transition-[width,background-color] duration-200"
                    style={{
                      width: `${Math.min(100, Math.max(0, (calc.simHPP / MENU_SELLING_PRICE) * 100))}%`,
                      backgroundColor:
                        calc.status === 'SEHAT'
                          ? 'var(--fy-700)'
                          : calc.status === 'WASPADA'
                            ? 'var(--fy-amber)'
                            : 'var(--fy-rose)',
                    }}
                  />
                  <div className="h-full flex-1 fy-hatch" />
                </div>
              </div>
            </div>

            {/* Live Taka Copilot Verdict Strip */}
            <div className="fy-swirl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <TakaMascot mood={calc.mood} size={50} onDark label="Reaksi Taka Copilot" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#b9e6cb]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>Saran Taka Copilot</span>
                  </div>
                  <p className="mt-1 text-[13.5px] leading-[1.45] text-[#eef6f1]">
                    {calc.copilotTip}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={demoLoading}
                onClick={onTryOwnerDemo}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#f1f8f3] px-4 py-2.5 text-[13px] font-semibold text-[#0d3521] hover:bg-[#e2ece5] transition-colors cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                <span>Buka Simulator Penuh</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
