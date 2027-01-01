import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { ArrowUpRight, ChefHat, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { deleteRecipe, fetchOwnerRecipes } from '@/features/recipes/api/recipes-api';
import { StaffKitchenView } from '@/features/recipes/components/staff-kitchen-view';
import { ApiError } from '@/lib/api-client';
import { formatIDR, formatInt, formatPct } from '@/lib/format';
import type { RecipeSummary } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/input';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';

export function RecipesPage() {
  const { user } = useAuth();
  const [ownerKitchenPreview, setOwnerKitchenPreview] = useState(false);

  if (user?.role === 'STAFF' || ownerKitchenPreview) {
    return (
      <div className="space-y-4">
        {user?.role === 'OWNER' && (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setOwnerKitchenPreview(false)}>
              Kembali ke Resep &amp; Takaran
            </Button>
          </div>
        )}
        <StaffKitchenView />
      </div>
    );
  }

  return <OwnerRecipesCatalog onPreviewKitchen={() => setOwnerKitchenPreview(true)} />;
}

function OwnerRecipesCatalog({ onPreviewKitchen }: { onPreviewKitchen: () => void }) {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchOwnerRecipes('', search);
      setRecipes(data);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memuat daftar resep.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleDelete = async (rec: RecipeSummary) => {
    if (!window.confirm(`Hapus resep "${rec.name}" secara permanen?`)) return;
    setDeletingId(rec.recipe_id);
    try {
      await deleteRecipe(rec.recipe_id);
      toast.success(`Resep "${rec.name}" dihapus.`);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus resep.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] md:text-[36px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--foreground)]">
            Resep &amp; Takaran Menu
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5">
            Atur takaran bahan per porsi, biaya kemasan, gas/listrik, harga jual, dan target untung
            setiap menu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/recipes/new">
            <Button size="lg">
              <Plus className="h-[18px] w-[18px]" />
              Buat Resep Baru
            </Button>
          </Link>
          <Button variant="outline" size="lg" onClick={onPreviewKitchen}>
            <ChefHat className="h-[18px] w-[18px]" />
            Mode Dapur
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Daftar Menu Aktif ({recipes.length})</CardTitle>
            <CardDescription>
              Klik salah satu menu untuk melihat rincian modal, biaya susut masak, dan rekomendasi
              harga jual.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <label htmlFor="recipes-search" className="sr-only">
              Cari resep atau kategori
            </label>
            <Search className="h-4 w-4 text-[var(--fy-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="recipes-search"
              type="search"
              aria-label="Cari resep atau kategori"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama atau kategori..."
              className="h-10 w-full rounded-full border-0 bg-[var(--muted)] pl-10 pr-4 text-[13.5px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none focus-visible:shadow-[0_0_0_2px_#43865f]"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map(i => (
                <Skeleton key={i} className="h-44 w-full" />
              ))}
            </div>
          ) : recipes.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="Belum ada resep tercatat"
              description="Rakit resep pertama Anda menggunakan bahan baku dari Master Bahan untuk menghitung HPP riil."
              action={
                <Link to="/recipes/new">
                  <Button size="sm">Buat Resep Baru</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recipes.map(rec => (
                <div
                  key={rec.recipe_id}
                  className="rounded-[18px] bg-[var(--muted)] p-5 flex flex-col justify-between gap-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[17px] font-medium tracking-[-0.015em] text-[var(--foreground)] truncate">
                          {rec.name}
                        </h3>
                        <p className="text-[12.5px] text-[var(--muted-foreground)] mt-0.5">
                          {rec.category} · {rec.item_count} bahan (Target{' '}
                          <span className="num-tabular">{formatPct(rec.target_margin_pct)}</span>)
                        </p>
                      </div>
                      <MarginStatusBadge status={rec.margin_status} />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 mt-4 pt-3.5 border-t border-[var(--border)] text-[12.5px] num-tabular">
                      <div>
                        <span className="text-[var(--fy-faint)] block text-[11.5px]">
                          Harga Jual
                        </span>
                        <span className="font-medium text-[var(--foreground)]">
                          {formatIDR(rec.selling_price_idr)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--fy-faint)] block text-[11.5px]">
                          HPP Riil (EP)
                        </span>
                        <span className="font-semibold text-[var(--foreground)]">
                          {formatIDR(rec.hpp_total_idr)}
                        </span>
                        <span className="block text-[11.5px] text-[var(--fy-amber)]">
                          +{formatIDR(rec.yield_loss_penalty_idr)} yield
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--fy-faint)] block text-[11.5px]">
                          Margin / BEP
                        </span>
                        <span
                          className={`font-semibold ${
                            rec.margin_idr <= 0
                              ? 'text-[var(--fy-rose)]'
                              : 'text-[var(--fy-accent-ink)]'
                          }`}
                        >
                          {formatPct(rec.margin_pct)}
                        </span>
                        <span className="block text-[11.5px] text-[var(--muted-foreground)]">
                          BEP:{' '}
                          {rec.bep_infinite || rec.bep_monthly_units === null
                            ? '∞'
                            : `${formatInt(rec.bep_monthly_units)}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                    <Link to={`/recipes/${rec.recipe_id}`}>
                      <Button variant="chip">
                        Buka BOM Builder
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec)}
                      disabled={deletingId === rec.recipe_id}
                      aria-label={`Hapus ${rec.name}`}
                      className="grid h-9 w-9 place-items-center rounded-full text-[var(--fy-faint)] hover:bg-[var(--fy-rose-bg)] hover:text-[var(--fy-rose)] transition-colors cursor-pointer disabled:opacity-40 fy-focus-ring"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </m.div>
  );
}
