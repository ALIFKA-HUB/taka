import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { m } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Flame,
  Loader2,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchIngredients } from '@/features/ingredients/api/ingredients-api';
import { askTakaCopilot } from '@/features/copilot/api/copilot-api';
import { patchRecipeSellingPrice } from '@/features/recipes/api/recipes-api';
import { fetchIngredientSensitivity } from '@/features/simulator/api/simulator-api';
import { usePriceShock } from '@/features/simulator/hooks/use-price-shock';

const ShockImpactChart = lazy(() =>
  import('@/features/simulator/components/shock-impact-chart').then(mod => ({
    default: mod.ShockImpactChart,
  }))
);
import { ApiError } from '@/lib/api-client';
import { formatDeltaPP, formatIDR, formatInt, formatPct, formatSignedIDR } from '@/lib/format';
import type { CopilotResponse, Ingredient, SensitivityItem, SimulatedRecipe } from '@/types/api';
import { TakaMascot } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/input';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import { ModalOverlay } from '@/components/ui/modal-overlay';

export function SimulatorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loadingIngredients, setLoadingIngredients] = useState(true);
  const [sensitivity, setSensitivity] = useState<SensitivityItem[]>([]);
  const [shockMap, setShockMap] = useState<Record<number, number>>({});
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedRecipe, setSelectedRecipe] = useState<SimulatedRecipe | null>(null);
  const [applyingPrice, setApplyingPrice] = useState(false);
  const [copilotAdvice, setCopilotAdvice] = useState<CopilotResponse | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);
  const appliedPresetRef = useRef(false);

  useEffect(() => {
    setLoadingIngredients(true);
    Promise.all([fetchIngredients(), fetchIngredientSensitivity(10)])
      .then(([ings, sens]) => {
        setIngredients(ings);
        setSensitivity(sens);
      })
      .catch(err => {
        toast.error(err instanceof ApiError ? err.message : 'Gagal memuat daftar bahan baku.');
      })
      .finally(() => {
        setLoadingIngredients(false);
      });
  }, []);

  useEffect(() => {
    const presetParam = searchParams.get('preset');
    const shocksParam = searchParams.get('shocks');
    if (ingredients.length === 0) return;

    if (shocksParam) {
      const next: Record<number, number> = {};
      for (const token of shocksParam.split(',')) {
        const [idRaw, pctRaw] = token.split(':');
        const idNum = Number(idRaw);
        const pctNum = Number(pctRaw);
        if (
          Number.isInteger(idNum) &&
          idNum > 0 &&
          Number.isFinite(pctNum) &&
          pctNum >= -20 &&
          pctNum <= 100 &&
          pctNum !== 0
        ) {
          next[idNum] = pctNum;
        }
      }
      if (Object.keys(next).length > 0) {
        setShockMap(next);
        setSearchParams({}, { replace: true });
        toast.success('Skenario dari Taka Copilot diterapkan ke Simulator.');
      }
      return;
    }

    if (presetParam === 'ayam-cabai' && !appliedPresetRef.current) {
      appliedPresetRef.current = true;
      const next: Record<number, number> = {};
      const ayam = ingredients.find(i => i.name.toLowerCase().includes('ayam'));
      const cabai = ingredients.find(i => i.name.toLowerCase().includes('cabai'));
      if (ayam) next[ayam.id] = 25;
      if (cabai) next[cabai.id] = 80;
      setShockMap(next);
      setSearchParams({}, { replace: true });
      toast.success('Skenario "Lonjakan Ayam +25% & Cabai +80%" diaktifkan.');
    }
  }, [ingredients, searchParams, setSearchParams]);

  const orderedIngredients = useMemo(() => {
    const rankMap = new Map(sensitivity.map(s => [s.ingredient_id, s.sensitivity_rank]));
    return [...ingredients].sort((a, b) => {
      const ra = rankMap.get(a.id) ?? 999;
      const rb = rankMap.get(b.id) ?? 999;
      return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
    });
  }, [ingredients, sensitivity]);

  const { data, activeShocks, isInitialLoading, isSyncing, error } = usePriceShock(
    shockMap,
    refreshTick
  );

  const deferredData = useDeferredValue(data);
  const isStaleRender = data !== deferredData;

  const setIngredientShock = (id: number, pct: number) => {
    setShockMap(prev => {
      if (pct === 0) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: pct };
    });
  };

  const resetSimulation = () => {
    setShockMap({});
    toast.info('Simulasi dikembalikan ke harga bahan aktual.');
  };

  const applyPresetByNames = (label: string, rules: Array<{ keyword: string; pct: number }>) => {
    const next: Record<number, number> = {};
    for (const rule of rules) {
      const match = ingredients.find(i =>
        i.name.toLowerCase().includes(rule.keyword.toLowerCase())
      );
      if (match) next[match.id] = rule.pct;
    }
    setShockMap(next);
    toast.success(`Skenario "${label}" diaktifkan.`);
  };

  const handleApplyRecommendedPrice = async (rec: SimulatedRecipe) => {
    const recPrice = rec.recommendations.price_option?.recommended_price_idr;
    if (!recPrice) return;
    setApplyingPrice(true);
    try {
      await patchRecipeSellingPrice(rec.recipe_id, recPrice);
      setSelectedRecipe(null);
      setRefreshTick(t => t + 1);
      toast.success(
        `Harga jual "${rec.recipe_name}" diperbarui ke ${formatIDR(recPrice)}. Katalog disegarkan.`
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui harga jual resep.');
    } finally {
      setApplyingPrice(false);
    }
  };

  const openRecommendationSheet = (rec: SimulatedRecipe) => {
    setSelectedRecipe(rec);
    setCopilotAdvice(null);
  };

  const handleAskCopilotStrategy = async (rec: SimulatedRecipe) => {
    setLoadingAdvice(true);
    try {
      const res = await askTakaCopilot({
        query: `Berikan strategi bisnis dan bundling terbaik untuk ${rec.recipe_name} pada skenario simulasi saat ini`,
        context_page: 'simulator',
        active_shocks: activeShocks,
        recipe_id: rec.recipe_id,
      });
      setCopilotAdvice(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memuat saran Taka Copilot.');
    } finally {
      setLoadingAdvice(false);
    }
  };

  const summary = deferredData?.summary;
  const recipes = deferredData?.recipes ?? [];

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5 pb-20 lg:pb-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] md:text-[36px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--foreground)]">
            Simulasi Kenaikan Harga
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5">
            Geser kenaikan harga bahan di pasar untuk melihat dampaknya ke untung menu dan saran
            harga jual baru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(isSyncing || isStaleRender) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--fy-100)] px-3.5 py-1.5 text-[12.5px] font-medium text-[var(--fy-accent-ink)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Menyinkronkan...
            </span>
          )}
          <span className="rounded-full bg-[var(--card)] px-3.5 py-1.5 text-[12.5px] font-medium text-[var(--muted-foreground)] shadow-[var(--shadow-card)] num-tabular">
            {activeShocks.length} bahan disimulasikan
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={resetSimulation}
            disabled={activeShocks.length === 0}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Simulasi
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-[14px] bg-[var(--fy-rose-bg)] px-4 py-3 text-[13.5px] text-[var(--fy-rose)] shadow-[inset_0_0_0_1px_currentColor]">
          {error}
        </div>
      )}

      {/* Split-View Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Sticky Panel: Presets + Sliders */}
        <Card className="lg:col-span-4 lg:sticky lg:top-[88px]">
          <CardHeader className="pb-3 border-b border-[var(--border)]">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                Kontrol Shock Harga
              </CardTitle>
              {activeShocks.length > 0 && (
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="text-[12.5px] font-medium text-[var(--fy-accent-ink)] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
            <CardDescription>
              Pilih skenario pasar instan atau geser slider per bahan baku.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4 space-y-5">
            {/* Instant Presets */}
            <div className="space-y-2">
              <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                Preset Skenario Pasar
              </p>
              <button
                type="button"
                onClick={() =>
                  applyPresetByNames('Lonjakan Ayam +25% & Cabai +80%', [
                    { keyword: 'ayam', pct: 25 },
                    { keyword: 'cabai', pct: 80 },
                  ])
                }
                className="w-full flex items-center gap-2.5 rounded-[14px] bg-[var(--fy-amber-bg)] px-3.5 py-2.5 text-left text-[13px] font-medium text-[var(--fy-amber)] shadow-[inset_0_0_0_1px_currentColor] hover:brightness-95 transition-[filter,transform] cursor-pointer active:scale-[0.98]"
              >
                <Flame className="h-4 w-4 shrink-0" />
                <span>Lonjakan Ayam (+25%) &amp; Cabai (+80%)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPresetByNames('Kenaikan Ayam +25% & Minyak +20%', [
                    { keyword: 'ayam', pct: 25 },
                    { keyword: 'minyak', pct: 20 },
                  ])
                }
                className="w-full flex items-center gap-2.5 rounded-[14px] bg-[var(--muted)] px-3.5 py-2.5 text-left text-[13px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] transition-[background-color,transform] cursor-pointer active:scale-[0.98]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                <span>Ayam (+25%) &amp; Minyak Goreng (+20%)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPresetByNames('Inflasi Kopi +20% & Susu +15%', [
                    { keyword: 'kopi', pct: 20 },
                    { keyword: 'susu', pct: 15 },
                  ])
                }
                className="w-full flex items-center gap-2.5 rounded-[14px] bg-[var(--muted)] px-3.5 py-2.5 text-left text-[13px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] transition-[background-color,transform] cursor-pointer active:scale-[0.98]"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--fy-accent-ink)]" />
                <span>Biji Kopi (+20%) &amp; Susu UHT (+15%)</span>
              </button>
            </div>

            <div className="border-t border-[var(--border)] pt-4 space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
              {loadingIngredients ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map(i => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : orderedIngredients.length === 0 ? (
                <div className="rounded-[14px] bg-[var(--muted)] p-4 text-center space-y-2.5">
                  <p className="text-[13.5px] font-medium text-[var(--foreground)]">
                    Belum ada bahan baku untuk disimulasikan
                  </p>
                  <p className="text-[12px] text-[var(--muted-foreground)]">
                    Tambahkan bahan belanja dan resep dulu, lalu balik ke sini untuk uji kenaikan
                    harga pasar.
                  </p>
                  <Link to="/ingredients" className="inline-block pt-1">
                    <Button size="sm">Tambah Bahan Pertama</Button>
                  </Link>
                </div>
              ) : (
                orderedIngredients.map(ing => {
                  const pct = shockMap[ing.id] ?? 0;
                  const simPrice = Math.round(ing.current_price_idr * (1 + pct / 100));
                  const isActive = pct !== 0;
                  const sliderFillPct = ((pct - -20) / (100 - -20)) * 100;
                  const sliderColor =
                    pct >= 40 ? '#c23b3b' : pct > 0 ? '#b06d0a' : pct < 0 ? '#1d7347' : '#43865f';

                  return (
                    <div
                      key={ing.id}
                      className={`rounded-[14px] p-3.5 transition-colors ${
                        isActive
                          ? 'bg-[var(--fy-100)]/75 shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                          : 'bg-[var(--muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`slider-${ing.id}`}
                          className="text-[13.5px] font-medium text-[var(--foreground)] truncate"
                        >
                          {ing.name}
                        </label>
                        <span
                          className={`rounded-[6px] px-2 py-0.5 text-[11px] font-medium num-tabular shadow-[inset_0_0_0_1px_currentColor] ${
                            pct > 0
                              ? 'bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]'
                              : pct < 0
                                ? 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
                                : 'bg-[var(--card)] text-[var(--muted-foreground)] shadow-none'
                          }`}
                        >
                          {pct > 0 ? `+${pct}%` : `${pct}%`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[12px] text-[var(--muted-foreground)] mt-1 num-tabular">
                        <span>
                          {formatIDR(ing.current_price_idr)} →{' '}
                          <strong className="font-medium text-[var(--foreground)]">
                            {formatIDR(simPrice)}
                          </strong>
                          /{ing.purchase_unit}
                        </span>
                        <span>Yield {formatPct(ing.yield_pct)}</span>
                      </div>

                      <input
                        id={`slider-${ing.id}`}
                        type="range"
                        min={-20}
                        max={100}
                        step={5}
                        value={pct}
                        style={
                          {
                            '--slider-pct': `${sliderFillPct}%`,
                            '--slider-color': sliderColor,
                          } as CSSProperties
                        }
                        onChange={e => setIngredientShock(ing.id, Number(e.target.value))}
                        className="takar-slider w-full mt-2.5"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Right Panel: 3 Bento KPI Cards + Chart + Menu Impact Surface */}
        <div
          id="simulator-results"
          className={`lg:col-span-8 space-y-4 transition-opacity ${
            isSyncing && !isInitialLoading ? 'opacity-90' : 'opacity-100'
          }`}
        >
          {/* 3 Bento Delta KPI Cards */}
          {isInitialLoading || !summary ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-[132px] w-full" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card variant="hero" className="p-5 flex flex-col justify-between">
                <p className="relative z-10 text-[14px] font-medium text-[#f1f8f3]">
                  Rata-rata Untung
                </p>
                <div className="relative z-10 my-2.5 flex items-baseline gap-2 num-tabular">
                  <span className="text-[14px] text-[#b9e6cb]/75 line-through">
                    {formatPct(summary.avg_base_margin_pct)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#b9e6cb]" />
                  <span className="text-[32px] font-semibold leading-none tracking-[-0.035em] text-[#f1f8f3]">
                    {formatPct(summary.avg_sim_margin_pct)}
                  </span>
                </div>
                <p className="relative z-10 text-[12.5px] text-[#b9e6cb] num-tabular">
                  Perubahan: {formatDeltaPP(summary.delta_avg_margin_pct)}
                </p>
              </Card>

              <Card className="p-5 flex flex-col justify-between">
                <p className="text-[14px] font-medium text-[var(--muted-foreground)]">
                  Target Balik Modal / Bln
                </p>
                <div className="my-2.5 flex items-baseline gap-2 num-tabular">
                  <span className="text-[14px] text-[var(--fy-faint)]">
                    {summary.base_catalog_bep_units !== null
                      ? formatInt(summary.base_catalog_bep_units)
                      : '∞'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--fy-faint)]" />
                  <span className="text-[28px] font-semibold leading-none tracking-[-0.035em] text-[var(--foreground)]">
                    {summary.sim_catalog_bep_units !== null
                      ? `${formatInt(summary.sim_catalog_bep_units)}`
                      : '∞'}
                  </span>
                  {summary.sim_catalog_bep_units !== null && (
                    <span className="text-[13px] text-[var(--muted-foreground)]">porsi</span>
                  )}
                </div>
                <p className="text-[12.5px] text-[var(--muted-foreground)] num-tabular">
                  Biaya tetap {formatIDR(summary.monthly_fixed_cost_idr)}/bln
                </p>
              </Card>

              <Card className="p-5 flex flex-col justify-between">
                <p className="text-[14px] font-medium text-[var(--muted-foreground)]">
                  Dampak Risiko Menu
                </p>
                <div className="my-2.5 flex items-baseline gap-2 num-tabular">
                  <span className="text-[32px] font-semibold leading-none tracking-[-0.035em] text-[var(--foreground)]">
                    {summary.affected_recipes}/{summary.total_recipes}
                  </span>
                  <span className="text-[13px] text-[var(--muted-foreground)]">menu terdampak</span>
                </div>
                <p
                  className={`text-[12.5px] font-medium num-tabular ${
                    summary.degraded_to_critical_or_loss > 0
                      ? 'text-[var(--fy-rose)]'
                      : 'text-[var(--fy-accent-ink)]'
                  }`}
                >
                  {summary.degraded_to_critical_or_loss > 0
                    ? `${summary.degraded_to_critical_or_loss} menu turun ke Kritis/Rugi`
                    : 'Tidak ada menu turun ke Kritis/Rugi'}
                </p>
              </Card>
            </div>
          )}

          {/* Grouped Margin Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Perbandingan Margin Normal vs Simulasi (%)</CardTitle>
              <CardDescription>
                Garis referensi menandai ambang Sehat (30%) dan batas Kritis (15%).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isInitialLoading ? (
                <Skeleton className="h-[270px] w-full" />
              ) : (
                <Suspense fallback={<Skeleton className="h-[270px] w-full" />}>
                  <ShockImpactChart recipes={recipes} />
                </Suspense>
              )}
            </CardContent>
          </Card>

          {/* Unified Menu Impact Surface */}
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-[var(--border)]">
              <CardTitle>Dampak &amp; Rekomendasi Penyesuaian per Menu</CardTitle>
              <CardDescription>
                Klik &ldquo;Rekomendasi&rdquo; untuk melihat Opsi A (harga kelipatan Rp500) dan Opsi
                B (efisiensi gramasi).
              </CardDescription>
            </CardHeader>

            {isInitialLoading ? (
              <CardContent className="pt-4 space-y-3">
                {[1, 2, 3].map(i => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </CardContent>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {recipes.map(rec => {
                  const statusChanged = rec.base_status !== rec.sim_status;
                  const accentRail =
                    rec.sim_status === 'KRITIS' || rec.sim_status === 'RUGI'
                      ? 'bg-[var(--fy-rose)]'
                      : rec.sim_status === 'WASPADA'
                        ? 'bg-[var(--fy-amber)]'
                        : 'bg-[#1d7347]';

                  return (
                    <div
                      key={rec.recipe_id}
                      className="relative px-5 py-4 hover:bg-[var(--muted)]/55 transition-colors"
                    >
                      <span
                        className={`absolute left-0 top-3 bottom-3 w-[4px] rounded-r-[4px] ${accentRail}`}
                      />
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[16px] font-medium tracking-[-0.015em] text-[var(--foreground)]">
                              {rec.recipe_name}
                            </h3>
                            <span className="text-[13px] text-[var(--muted-foreground)] num-tabular">
                              {formatIDR(rec.selling_price_idr)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {statusChanged && (
                                <>
                                  <MarginStatusBadge status={rec.base_status} compact />
                                  <ArrowRight className="h-3 w-3 text-[var(--fy-faint)]" />
                                </>
                              )}
                              <MarginStatusBadge status={rec.sim_status} compact />
                              {rec.sim_status === 'SEHAT' && rec.recommendations.needs_action && (
                                <span className="inline-flex items-center rounded-[6px] bg-[var(--fy-amber-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-amber)] shadow-[inset_0_0_0_1px_currentColor]">
                                  Di bawah target {formatPct(rec.target_margin_pct)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-[1.45fr_1.15fr_0.9fr_0.95fr] gap-3 text-[12.5px] num-tabular">
                            <div>
                              <span className="text-[var(--fy-faint)] block text-[11.5px]">
                                HPP Riil
                              </span>
                              <span className="font-medium text-[var(--foreground)] whitespace-nowrap">
                                {formatIDR(rec.base_hpp_idr)} → {formatIDR(rec.sim_hpp_idr)}
                              </span>
                              {rec.delta_hpp_idr !== 0 && (
                                <span
                                  className={`block font-medium ${
                                    rec.delta_hpp_idr > 0
                                      ? 'text-[var(--fy-rose)]'
                                      : 'text-[var(--fy-accent-ink)]'
                                  }`}
                                >
                                  {formatSignedIDR(rec.delta_hpp_idr)}
                                </span>
                              )}
                            </div>

                            <div>
                              <span className="text-[var(--fy-faint)] block text-[11.5px]">
                                Margin Kotor
                              </span>
                              <span className="font-semibold text-[var(--foreground)]">
                                {formatPct(rec.base_margin_pct)} → {formatPct(rec.sim_margin_pct)}
                              </span>
                              {rec.delta_margin_pct !== 0 && (
                                <span
                                  className={`block font-medium ${
                                    rec.delta_margin_pct < 0
                                      ? 'text-[var(--fy-rose)]'
                                      : 'text-[var(--fy-accent-ink)]'
                                  }`}
                                >
                                  {formatDeltaPP(rec.delta_margin_pct)}
                                </span>
                              )}
                            </div>

                            <div>
                              <span className="text-[var(--fy-faint)] block text-[11.5px]">
                                Laba / Porsi
                              </span>
                              <span
                                className={`font-medium ${
                                  rec.sim_margin_idr <= 0
                                    ? 'text-[var(--fy-rose)]'
                                    : 'text-[var(--foreground)]'
                                }`}
                              >
                                {formatIDR(rec.sim_margin_idr)}
                              </span>
                              <span className="block text-[11.5px] text-[var(--muted-foreground)]">
                                Target {formatPct(rec.target_margin_pct)}
                              </span>
                            </div>

                            <div>
                              <span className="text-[var(--fy-faint)] block text-[11.5px]">
                                BEP Bulanan
                              </span>
                              <span className="font-medium text-[var(--foreground)]">
                                {rec.base_bep_units !== null ? formatInt(rec.base_bep_units) : '∞'}{' '}
                                → {rec.sim_bep_units !== null ? formatInt(rec.sim_bep_units) : '∞'}
                              </span>
                              {rec.delta_bep_units !== null && rec.delta_bep_units !== 0 && (
                                <span
                                  className={`block font-medium ${
                                    rec.delta_bep_units > 0
                                      ? 'text-[var(--fy-rose)]'
                                      : 'text-[var(--fy-accent-ink)]'
                                  }`}
                                >
                                  {rec.delta_bep_units > 0 ? '+' : ''}
                                  {formatInt(rec.delta_bep_units)} porsi
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {rec.recommendations.needs_action ? (
                            <Button size="sm" onClick={() => openRecommendationSheet(rec)}>
                              Rekomendasi
                            </Button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--fy-100)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Target Aman
                            </span>
                          )}
                          <Link to={`/recipes/${rec.recipe_id}`}>
                            <Button variant="chip">Resep</Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Mobile Sticky Mini Summary Bar */}
      {summary && (
        <div className="fixed bottom-[76px] inset-x-3 z-30 lg:hidden rounded-full bg-[var(--card)]/95 backdrop-blur-md px-4 py-2.5 shadow-[var(--shadow-overlay)] flex items-center justify-between gap-3">
          <div className="text-[12px] num-tabular">
            <span className="text-[var(--muted-foreground)] block">Margin &amp; BEP</span>
            <span className="font-semibold text-[var(--foreground)]">
              {formatPct(summary.avg_sim_margin_pct)} ({formatDeltaPP(summary.delta_avg_margin_pct)}
              ){' / '}
              {summary.sim_catalog_bep_units !== null
                ? `${formatInt(summary.sim_catalog_bep_units)} porsi`
                : '∞'}
            </span>
          </div>
          <a href="#simulator-results">
            <Button size="sm">
              Dampak
              <ArrowDown className="h-3.5 w-3.5" />
            </Button>
          </a>
        </div>
      )}

      {/* Recommendation Right Sheet */}
      <ModalOverlay
        open={selectedRecipe !== null}
        onClose={() => setSelectedRecipe(null)}
        variant="sheet"
        title={selectedRecipe ? `Rekomendasi Aksi: ${selectedRecipe.recipe_name}` : ''}
        description="Saran otomatis untuk mengembalikan keuntungan menu ke target sehat."
      >
        {selectedRecipe && (
          <div className="space-y-5">
            <div className="rounded-[16px] bg-[var(--muted)] p-4 space-y-2 text-[13.5px] num-tabular">
              <div className="flex justify-between">
                <span className="text-[var(--muted-foreground)]">Harga Jual Saat Ini</span>
                <span className="font-medium text-[var(--foreground)]">
                  {formatIDR(selectedRecipe.selling_price_idr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted-foreground)]">HPP Riil (Simulasi)</span>
                <span className="font-semibold text-[var(--foreground)]">
                  {formatIDR(selectedRecipe.sim_hpp_idr)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Margin Simulasi vs Target</span>
                <span className="font-semibold text-[var(--fy-rose)]">
                  {formatPct(selectedRecipe.sim_margin_pct)} / Target{' '}
                  {formatPct(selectedRecipe.target_margin_pct)}
                </span>
              </div>
            </div>

            {selectedRecipe.recommendations.price_option && (
              <div className="fy-hero p-5 space-y-3">
                <div className="relative z-10 flex items-center justify-between">
                  <span className="rounded-[6px] px-2.5 py-0.5 text-[11px] font-medium text-[#b9e6cb] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.5)]">
                    Opsi A · Disarankan
                  </span>
                  <span className="text-[12px] text-[#b9e6cb]">Bulat Rp500</span>
                </div>
                <h3 className="relative z-10 text-[18px] font-semibold tracking-[-0.02em] text-[#f1f8f3]">
                  Naikkan Harga Jual ke{' '}
                  <span className="num-tabular text-[#b9e6cb]">
                    {formatIDR(selectedRecipe.recommendations.price_option.recommended_price_idr)}
                  </span>
                </h3>
                <p className="relative z-10 text-[13px] text-[#eef6f1]/90 leading-relaxed num-tabular">
                  Kenaikan{' '}
                  <strong className="font-semibold text-[#f1f8f3]">
                    +{formatIDR(selectedRecipe.recommendations.price_option.price_increase_idr)}
                  </strong>{' '}
                  menghasilkan laba kotor{' '}
                  <strong className="font-semibold text-[#f1f8f3]">
                    {formatIDR(selectedRecipe.recommendations.price_option.resulting_margin_idr)}
                  </strong>
                  /porsi dengan margin pulih ke{' '}
                  <strong className="font-semibold text-[#b9e6cb]">
                    {formatPct(selectedRecipe.recommendations.price_option.resulting_margin_pct)}
                  </strong>{' '}
                  (dijamin ≥ target {formatPct(selectedRecipe.target_margin_pct)}).
                </p>
                <button
                  type="button"
                  onClick={() => handleApplyRecommendedPrice(selectedRecipe)}
                  disabled={applyingPrice}
                  className="relative z-10 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f1f8f3] px-5 text-[14px] font-semibold text-[#0d3521] transition-[background-color,transform] duration-200 hover:bg-[#e2ece5] active:scale-[0.97] disabled:opacity-50 cursor-pointer"
                >
                  {applyingPrice ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menerapkan Harga...
                    </>
                  ) : (
                    `Terapkan Harga ${formatIDR(selectedRecipe.recommendations.price_option.recommended_price_idr)}`
                  )}
                </button>
              </div>
            )}

            {selectedRecipe.recommendations.gramasi_option && (
              <div
                className={`rounded-[16px] p-4 space-y-2.5 ${
                  selectedRecipe.recommendations.gramasi_option.feasible
                    ? 'bg-[var(--muted)]'
                    : 'bg-[var(--fy-amber-bg)] shadow-[inset_0_0_0_1px_var(--fy-amber)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--foreground)]">
                    Opsi B: Efisiensi Gramasi Dominan
                  </span>
                  <span
                    className={`rounded-[6px] px-2 py-0.5 text-[11px] font-medium shadow-[inset_0_0_0_1px_currentColor] ${
                      selectedRecipe.recommendations.gramasi_option.feasible
                        ? 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
                        : 'bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]'
                    }`}
                  >
                    {selectedRecipe.recommendations.gramasi_option.feasible
                      ? 'Layak Kuliner'
                      : 'Tidak Disarankan'}
                  </span>
                </div>

                {selectedRecipe.recommendations.gramasi_option.feasible ? (
                  <>
                    <h3 className="text-[16px] font-semibold text-[var(--foreground)]">
                      Sesuaikan {selectedRecipe.recommendations.gramasi_option.ingredient_name}:{' '}
                      <span className="num-tabular">
                        {selectedRecipe.recommendations.gramasi_option.current_usage_qty} →{' '}
                        {selectedRecipe.recommendations.gramasi_option.recommended_usage_qty}{' '}
                        {selectedRecipe.recommendations.gramasi_option.base_unit}
                      </span>
                    </h3>
                    <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed num-tabular">
                      Pengurangan{' '}
                      <strong className="font-medium text-[var(--foreground)]">
                        -{selectedRecipe.recommendations.gramasi_option.reduction_qty}{' '}
                        {selectedRecipe.recommendations.gramasi_option.base_unit} (-
                        {formatPct(
                          selectedRecipe.recommendations.gramasi_option.reduction_pct ?? 0
                        )}
                        )
                      </strong>{' '}
                      menurunkan HPP ke{' '}
                      <strong className="font-medium text-[var(--foreground)]">
                        {formatIDR(
                          selectedRecipe.recommendations.gramasi_option.resulting_hpp_idr ?? 0
                        )}
                      </strong>{' '}
                      dan memulihkan margin ke{' '}
                      <strong className="font-semibold text-[var(--fy-accent-ink)]">
                        {formatPct(
                          selectedRecipe.recommendations.gramasi_option.resulting_margin_pct ?? 0
                        )}
                      </strong>
                      .
                    </p>
                  </>
                ) : (
                  <p className="text-[13px] text-[var(--fy-amber)] leading-relaxed">
                    {selectedRecipe.recommendations.gramasi_option.reason}
                  </p>
                )}

                <div className="pt-1">
                  <Link
                    to={`/recipes/${selectedRecipe.recipe_id}`}
                    onClick={() => setSelectedRecipe(null)}
                  >
                    <Button variant="outline" size="sm" className="w-full">
                      Buka Editor Resep Ini
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {/* Taka Copilot Contextual Strategy Advisor */}
            <div className="rounded-[16px] bg-[var(--muted)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <TakaMascot
                    mood={
                      loadingAdvice
                        ? 'thinking'
                        : (copilotAdvice?.mood ??
                          (selectedRecipe.sim_status === 'RUGI' ||
                          selectedRecipe.sim_status === 'KRITIS'
                            ? 'panic'
                            : 'alert'))
                    }
                    size={36}
                    label="Saran Taka Copilot"
                  />
                  <div>
                    <p className="text-[13.5px] font-medium text-[var(--foreground)]">
                      Saran Taktis Taka Copilot
                    </p>
                    <p className="text-[11.5px] text-[var(--muted-foreground)]">
                      {copilotAdvice?.source === 'gemini'
                        ? `Gemini · ${copilotAdvice.model ?? 'Live'}`
                        : copilotAdvice?.source === 'groq'
                          ? `Groq · ${copilotAdvice.model ?? 'Live'}`
                          : 'Analisis harga, porsi & bundling'}
                    </p>
                  </div>
                </div>
                {!copilotAdvice && (
                  <Button
                    variant="chip"
                    onClick={() => handleAskCopilotStrategy(selectedRecipe)}
                    disabled={loadingAdvice}
                  >
                    {loadingAdvice ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Tanya Taka
                  </Button>
                )}
              </div>

              {copilotAdvice && (
                <div className="space-y-2 text-[12.5px] text-[var(--muted-foreground)] leading-relaxed border-t border-[var(--border)] pt-2.5">
                  <p className="font-medium text-[var(--foreground)]">{copilotAdvice.answer}</p>
                  <ul className="space-y-1">
                    {copilotAdvice.bullets.map(b => (
                      <li key={b} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#1d7347] dark:bg-[#7daa8d] shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </ModalOverlay>
    </m.div>
  );
}
