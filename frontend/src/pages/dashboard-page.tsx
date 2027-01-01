import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { m, useReducedMotion } from 'motion/react';
import { Activity, HelpCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { updateWorkspaceSettingsRequest } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/hooks/use-auth';
import {
  DashboardAnalyticsRow,
  DashboardKpiGrid,
  DashboardLedgerHealthRow,
  DashboardMenuTable,
  DashboardQuickStartCard,
  type DashboardKpis,
} from '@/features/dashboard/components/dashboard-sections';
import { fetchPriceLogs } from '@/features/ingredients/api/ingredients-api';
import { DashboardTour } from '@/features/onboarding/components/dashboard-tour';
import { fetchOwnerRecipes } from '@/features/recipes/api/recipes-api';
import { fetchIngredientSensitivity } from '@/features/simulator/api/simulator-api';
import { ApiError } from '@/lib/api-client';
import { formatIDR } from '@/lib/format';
import type { MarginStatus, PriceLog, RecipeSummary, SensitivityItem } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ModalOverlay } from '@/components/ui/modal-overlay';
import type { PillBarItem } from '@/components/ui/pill-bar-chart';

const BENTO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function shortMenuLabel(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('paket')) return 'Paket';
  if (lower.includes('geprek')) return 'Geprek';
  if (lower.includes('rice bowl')) return 'Rice Bowl';
  if (lower.includes('teriyaki')) return 'Teriyaki';
  if (lower.includes('gula aren')) return 'Es Kopi';
  if (lower.includes('creamy') || lower.includes('kopi susu')) return 'Kopi Susu';
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? `${words[0]} ${words[1]}`.slice(0, 10) : words[0].slice(0, 9);
}

function computeDashboardKpis(recipes: RecipeSummary[], fixedCost: number): DashboardKpis {
  const active = recipes.filter(r => r.is_active);
  const total = active.length;
  const avgMarginPct = total > 0 ? active.reduce((acc, r) => acc + r.margin_pct, 0) / total : 0;
  const avgMarginIDR = total > 0 ? active.reduce((acc, r) => acc + r.margin_idr, 0) / total : 0;
  const avgYieldPenalty =
    total > 0 ? active.reduce((acc, r) => acc + r.yield_loss_penalty_idr, 0) / total : 0;

  return {
    total,
    avgMarginPct,
    avgMarginIDR,
    avgYieldPenalty,
    fixedCost,
    catalogBEP: avgMarginIDR > 0 ? Math.ceil(fixedCost / avgMarginIDR) : null,
    sehat: active.filter(r => r.margin_status === 'SEHAT').length,
    waspada: active.filter(r => r.margin_status === 'WASPADA').length,
    kritisRugi: active.filter(r => r.margin_status === 'KRITIS' || r.margin_status === 'RUGI')
      .length,
  };
}

export function DashboardPage() {
  const { user, workspace, refreshSession } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [sensitivity, setSensitivity] = useState<SensitivityItem[]>([]);
  const [recentLogs, setRecentLogs] = useState<PriceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [tourOpen, setTourOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'ALL' | MarginStatus>('ALL');
  const [search, setSearch] = useState('');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fixedCostInput, setFixedCostInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (!workspace?.id || loading) return;
    const key = `takarmargin-tour-pending-${workspace.id}`;
    try {
      if (window.localStorage.getItem(key) === '1') {
        window.localStorage.removeItem(key);
        setTourOpen(true);
      }
    } catch {
      // ignore storage restrictions
    }
  }, [workspace?.id, loading]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [recData, sensData, logData] = await Promise.all([
        fetchOwnerRecipes(),
        fetchIngredientSensitivity(10),
        fetchPriceLogs(undefined, 5),
      ]);
      setRecipes(recData);
      setSensitivity(sensData);
      setRecentLogs(logData);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memuat data dasbor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const onMutated = () => void loadAll();
    window.addEventListener('taka:data-mutated', onMutated);
    return () => window.removeEventListener('taka:data-mutated', onMutated);
  }, [loadAll]);

  const kpis = useMemo(
    () => computeDashboardKpis(recipes, workspace?.monthly_fixed_cost_idr ?? 0),
    [recipes, workspace?.monthly_fixed_cost_idr]
  );

  const pillChartItems = useMemo<PillBarItem[]>(
    () =>
      recipes
        .filter(r => r.is_active)
        .slice(0, 7)
        .map(r => ({
          id: r.recipe_id,
          label: r.name,
          shortLabel: shortMenuLabel(r.name),
          valuePct: r.margin_pct,
          hppIDR: r.hpp_total_idr,
          sellingPriceIDR: r.selling_price_idr,
          status: r.margin_status,
        })),
    [recipes]
  );

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter(r => {
      if (statusFilter !== 'ALL' && r.margin_status !== statusFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [recipes, statusFilter, search]);

  const topSensitivity = useMemo(() => sensitivity.slice(0, 5), [sensitivity]);

  const openFixedCostModal = () => {
    setFixedCostInput(String(workspace?.monthly_fixed_cost_idr ?? 4500000));
    setSettingsOpen(true);
  };

  const handleSaveFixedCost = async () => {
    const num = Number(fixedCostInput);
    if (!Number.isFinite(num) || num < 0) {
      toast.error('Biaya tetap bulanan harus berupa angka >= 0.');
      return;
    }
    setSavingSettings(true);
    try {
      await updateWorkspaceSettingsRequest({ monthly_fixed_cost_idr: Math.round(num) });
      await refreshSession();
      await loadAll();
      setSettingsOpen(false);
      toast.success(
        `Biaya tetap bulanan diperbarui menjadi ${formatIDR(num)}. BEP otomatis dihitung ulang.`
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui biaya tetap.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-4 md:space-y-5">
      <m.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: BENTO_EASE }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1"
      >
        <div>
          <h1 className="text-[30px] md:text-[38px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--foreground)]">
            Dasbor Utama
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5 leading-[1.45]">
            Pantau modal asli setelah susut masak, target balik modal bulanan, dan keuntungan{' '}
            <span className="font-medium text-[var(--foreground)] num-tabular">
              {kpis.total} menu aktif
            </span>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="ghost" size="sm" onClick={() => setTourOpen(true)}>
            <HelpCircle className="h-4 w-4" />
            Tur Panduan
          </Button>
          <Link to="/simulator">
            <Button size="md">
              <Activity className="h-4 w-4" />
              Simulasi Harga
            </Button>
          </Link>
          <Link to="/recipes/new">
            <Button variant="outline" size="md">
              <Plus className="h-4 w-4" />
              Tambah Resep
            </Button>
          </Link>
        </div>
      </m.div>

      {!loading && recipes.length === 0 && (
        <DashboardQuickStartCard
          workspaceName={workspace?.name}
          prefersReduced={prefersReduced}
          onOpenTour={() => setTourOpen(true)}
          onOpenFixedCost={openFixedCostModal}
        />
      )}

      <DashboardKpiGrid
        kpis={kpis}
        loading={loading}
        prefersReduced={prefersReduced}
        onOpenFixedCost={openFixedCostModal}
      />

      <DashboardAnalyticsRow
        loading={loading}
        pillChartItems={pillChartItems}
        topSensitivity={topSensitivity}
        prefersReduced={prefersReduced}
        onSelectRecipe={id => navigate(`/recipes/${id}`)}
      />

      <DashboardLedgerHealthRow
        loading={loading}
        recentLogs={recentLogs}
        kpis={kpis}
        prefersReduced={prefersReduced}
      />

      <DashboardMenuTable
        loading={loading}
        totalRecipes={recipes.length}
        filteredRecipes={filteredRecipes}
        search={search}
        statusFilter={statusFilter}
        prefersReduced={prefersReduced}
        onSearchChange={setSearch}
        onStatusFilterChange={setStatusFilter}
      />

      <ModalOverlay
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Pengaturan Biaya Tetap Bulanan"
        description="Acuan perhitungan Break-Even Point (BEP) bulanan seluruh katalog menu."
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="fixed-cost"
              className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
            >
              Biaya Tetap Operasional / Bulan (Rp)
            </label>
            <Input
              id="fixed-cost"
              type="number"
              min={0}
              step={100000}
              value={fixedCostInput}
              onChange={e => setFixedCostInput(e.target.value)}
            />
            <p className="text-[12.5px] text-[var(--muted-foreground)] mt-1.5 leading-relaxed">
              Contoh: sewa lapak atau lab TEFA, listrik dasar, dan gaji tetap bulanan (default demo
              Rp 4.500.000).
            </p>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSaveFixedCost} disabled={savingSettings}>
              {savingSettings ? 'Menyimpan...' : 'Simpan & Hitung Ulang BEP'}
            </Button>
          </div>
        </div>
      </ModalOverlay>

      <DashboardTour
        open={tourOpen}
        workspaceName={workspace?.name}
        ownerName={user?.name}
        isEmptyWorkspace={recipes.length === 0}
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
}
