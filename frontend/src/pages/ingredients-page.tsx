import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { History, PackagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/input';
import { deleteIngredient, fetchIngredients } from '@/features/ingredients/api/ingredients-api';
import { IngredientFormModal } from '@/features/ingredients/components/ingredient-form-modal';
import { ApiError } from '@/lib/api-client';
import { formatIDR, formatPct, formatUnitCost } from '@/lib/format';
import type { Ingredient } from '@/types/api';

export function IngredientsPage() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [recentlyLoggedIds, setRecentlyLoggedIds] = useState<Record<number, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchIngredients(search);
      setItems(data);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memuat master bahan baku.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 150);
    const onMutated = () => void load();
    window.addEventListener('taka:data-mutated', onMutated);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('taka:data-mutated', onMutated);
    };
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setDialogOpen(true);
  };

  const handleDelete = async (ing: Ingredient) => {
    if (!window.confirm(`Hapus bahan "${ing.name}" dari master bahan baku?`)) return;
    try {
      await deleteIngredient(ing.id);
      toast.success(`Bahan "${ing.name}" berhasil dihapus.`);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INGREDIENT_IN_USE' && err.usedByRecipes) {
        toast.error(
          `Tidak dapat menghapus "${ing.name}". Masih dipakai di: ${err.usedByRecipes.join(', ')}.`
        );
      } else {
        toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus bahan.');
      }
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
            Daftar Bahan Baku
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5">
            Catat harga beli di pasar dan perkiraan susut saat dibersihkan atau dimasak agar biaya
            per gram akurat.
          </p>
        </div>
        <Button size="lg" onClick={openCreate}>
          <Plus className="h-[18px] w-[18px]" />
          Tambah Bahan Baku
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Daftar Bahan ({items.length})</CardTitle>
            <CardDescription>
              Setiap kali kamu mengubah harga bahan, catatan harga lama dan baru otomatis tersimpan
              di menu Riwayat Harga.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <label htmlFor="ingredients-search" className="sr-only">
              Cari nama bahan baku
            </label>
            <Search className="h-4 w-4 text-[var(--fy-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="ingredients-search"
              type="search"
              aria-label="Cari nama bahan baku"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama bahan baku..."
              className="h-10 w-full rounded-full border-0 bg-[var(--muted)] pl-10 pr-4 text-[13.5px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none focus-visible:shadow-[0_0_0_2px_#43865f]"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={PackagePlus}
              title="Belum ada bahan baku tercatat"
              description="Tambahkan bahan baku pertama beserta persentase rendemennya untuk mulai menghitung HPP riil."
              action={<Button onClick={openCreate}>Tambah Bahan Baku</Button>}
            />
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-[var(--border)] text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--fy-faint)]">
                    <th className="py-3 px-3">Nama Bahan</th>
                    <th className="py-3 px-3 text-right">Harga Beli (AP)</th>
                    <th className="py-3 px-3 text-right">Rendemen</th>
                    <th className="py-3 px-3 text-right">Berat Layak Saji</th>
                    <th className="py-3 px-3 text-right">Biaya AP / Unit</th>
                    <th className="py-3 px-3 text-right">Biaya Efektif (EP)</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[14px]">
                  {items.map(ing => (
                    <tr key={ing.id} className="hover:bg-[var(--muted)]/60 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-medium text-[var(--foreground)]">{ing.name}</div>
                        {recentlyLoggedIds[ing.id] && (
                          <div className="mt-1 inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                            <History className="h-3 w-3" />
                            Tercatat di Price Ledger
                            <Link to={`/ledger?ingredient_id=${ing.id}`} className="underline ml-1">
                              Lihat
                            </Link>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] font-medium text-[var(--foreground)] whitespace-nowrap num-tabular">
                        {formatIDR(ing.current_price_idr)}
                        <span className="font-normal text-[var(--muted-foreground)]">
                          {' '}
                          / {ing.purchase_qty} {ing.purchase_unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-[6px] px-2 py-0.5 text-[11.5px] font-medium num-tabular shadow-[inset_0_0_0_1px_currentColor] ${
                            ing.yield_pct < 85
                              ? 'bg-[var(--fy-amber-bg)] text-[var(--fy-amber)]'
                              : 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
                          }`}
                        >
                          {formatPct(ing.yield_pct)}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] text-[var(--muted-foreground)] whitespace-nowrap num-tabular">
                        {ing.effective_base_qty} {ing.base_unit}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13.5px] text-[var(--muted-foreground)] whitespace-nowrap num-tabular">
                        {formatUnitCost(ing.ap_unit_cost_idr, ing.base_unit)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[14px] font-semibold text-[var(--fy-accent-ink)] whitespace-nowrap num-tabular">
                        {formatUnitCost(ing.effective_unit_cost_idr, ing.base_unit)}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button variant="chip" onClick={() => openEdit(ing)}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <button
                            type="button"
                            onClick={() => handleDelete(ing)}
                            aria-label={`Hapus ${ing.name}`}
                            className="grid h-9 w-9 place-items-center rounded-full text-[var(--fy-faint)] hover:bg-[var(--fy-rose-bg)] hover:text-[var(--fy-rose)] transition-colors cursor-pointer fy-focus-ring"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <IngredientFormModal
        open={dialogOpen}
        editing={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={(id, logged) => {
          if (logged) setRecentlyLoggedIds(prev => ({ ...prev, [id]: true }));
          void load();
        }}
      />
    </m.div>
  );
}
