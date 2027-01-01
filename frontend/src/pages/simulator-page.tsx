import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { m } from 'motion/react';
import { ArrowDown, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { askTakaCopilot } from '@/features/copilot/api/copilot-api';
import { fetchIngredients } from '@/features/ingredients/api/ingredients-api';
import { patchRecipeSellingPrice } from '@/features/recipes/api/recipes-api';
import { fetchIngredientSensitivity } from '@/features/simulator/api/simulator-api';
import {
  RecipeImpactList,
  RecommendationSheet,
  ShockControlsPanel,
  SimulatorKpiStrip,
} from '@/features/simulator/components/simulator-panels';
import { usePriceShock } from '@/features/simulator/hooks/use-price-shock';
import { ApiError } from '@/lib/api-client';
import { formatDeltaPP, formatIDR, formatInt, formatPct } from '@/lib/format';
import type { CopilotResponse, Ingredient, SensitivityItem, SimulatedRecipe } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/input';

const ShockImpactChart = lazy(() =>
  import('@/features/simulator/components/shock-impact-chart').then(mod => ({
    default: mod.ShockImpactChart,
  }))
);

function parseShocksQueryParam(raw: string): Record<number, number> {
  const next: Record<number, number> = {};
  for (const token of raw.split(',')) {
    const [idRaw, pctRaw] = token.split(':');
    const idNum = Number(idRaw);
    const pctNum = Number(pctRaw);
    const valid =
      Number.isInteger(idNum) &&
      idNum > 0 &&
      Number.isFinite(pctNum) &&
      pctNum >= -20 &&
      pctNum <= 100 &&
      pctNum !== 0;
    if (valid) next[idNum] = pctNum;
  }
  return next;
}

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
      const parsed = parseShocksQueryParam(shocksParam);
      if (Object.keys(parsed).length > 0) {
        setShockMap(parsed);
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

  const setIngredientShock = useCallback((id: number, pct: number) => {
    setShockMap(prev => {
      if (pct === 0) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: pct };
    });
  }, []);

  const resetSimulation = useCallback(() => {
    setShockMap({});
    toast.info('Simulasi dikembalikan ke harga bahan aktual.');
  }, []);

  const applyPresetByNames = useCallback(
    (label: string, rules: Array<{ keyword: string; pct: number }>) => {
      const next: Record<number, number> = {};
      for (const rule of rules) {
        const match = ingredients.find(i =>
          i.name.toLowerCase().includes(rule.keyword.toLowerCase())
        );
        if (match) next[match.id] = rule.pct;
      }
      setShockMap(next);
      toast.success(`Skenario "${label}" diaktifkan.`);
    },
    [ingredients]
  );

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

  const openRecommendationSheet = useCallback((rec: SimulatedRecipe) => {
    setSelectedRecipe(rec);
    setCopilotAdvice(null);
  }, []);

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <ShockControlsPanel
          ingredients={orderedIngredients}
          loadingIngredients={loadingIngredients}
          shockMap={shockMap}
          activeCount={activeShocks.length}
          onSetShock={setIngredientShock}
          onReset={resetSimulation}
          onApplyPreset={applyPresetByNames}
        />

        <div
          id="simulator-results"
          className={`lg:col-span-8 space-y-4 transition-opacity ${
            isSyncing && !isInitialLoading ? 'opacity-90' : 'opacity-100'
          }`}
        >
          <SimulatorKpiStrip summary={summary} isInitialLoading={isInitialLoading} />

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

          <RecipeImpactList
            recipes={recipes}
            isInitialLoading={isInitialLoading}
            onOpenRecommendation={openRecommendationSheet}
          />
        </div>
      </div>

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

      <RecommendationSheet
        selectedRecipe={selectedRecipe}
        applyingPrice={applyingPrice}
        copilotAdvice={copilotAdvice}
        loadingAdvice={loadingAdvice}
        onClose={() => setSelectedRecipe(null)}
        onApplyPrice={rec => void handleApplyRecommendedPrice(rec)}
        onAskCopilot={rec => void handleAskCopilotStrategy(rec)}
      />
    </m.div>
  );
}
