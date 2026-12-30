import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  History,
  Loader2,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { TakaMascot } from '@/components/brand/taka-mascot';
import { estimateIngredientYield } from '@/features/copilot/api/copilot-api';
import {
  createIngredient,
  deleteIngredient,
  fetchIngredients,
  updateIngredient,
} from '@/features/ingredients/api/ingredients-api';
import { ApiError } from '@/lib/api-client';
import { formatIDR, formatPct, formatUnitCost } from '@/lib/format';
import type { Ingredient, YieldEstimateResponse } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select, Skeleton } from '@/components/ui/input';
import { ModalOverlay } from '@/components/ui/modal-overlay';

const ingredientSchema = z.object({
  name: z.string().trim().min(1, 'Nama bahan wajib diisi.').max(120),
  purchase_unit: z.enum(['kg', 'L', 'pcs']),
  purchase_qty: z.coerce.number().positive('Kuantitas paket beli harus lebih dari 0.'),
  current_price_idr: z.coerce
    .number()
    .int()
    .positive('Harga beli bahan harus lebih besar dari Rp0.')
    .max(1_000_000_000_000),
  yield_pct: z.coerce
    .number()
    .gt(0, 'Rendemen (yield) harus antara 1% hingga 100%. Contoh: ayam fillet umumnya 75%-85%.')
    .lte(100, 'Rendemen (yield) maksimal 100%.'),
  note: z.string().max(255).default(''),
});

type IngredientFormInput = z.input<typeof ingredientSchema>;
type IngredientFormValues = z.output<typeof ingredientSchema>;

export function IngredientsPage() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [recentlyLoggedIds, setRecentlyLoggedIds] = useState<Record<number, boolean>>({});
  const [estimatingYield, setEstimatingYield] = useState(false);
  const [yieldHint, setYieldHint] = useState<YieldEstimateResponse | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<IngredientFormInput, unknown, IngredientFormValues>({
    resolver: zodResolver(ingredientSchema),
    defaultValues: {
      name: '',
      purchase_unit: 'kg',
      purchase_qty: 1,
      current_price_idr: 48000,
      yield_pct: 80,
      note: '',
    },
  });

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
    setYieldHint(null);
    reset({
      name: '',
      purchase_unit: 'kg',
      purchase_qty: 1,
      current_price_idr: 25000,
      yield_pct: 90,
      note: '',
    });
    setDialogOpen(true);
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setYieldHint(null);
    reset({
      name: ing.name,
      purchase_unit: ing.purchase_unit,
      purchase_qty: ing.purchase_qty,
      current_price_idr: ing.current_price_idr,
      yield_pct: ing.yield_pct,
      note: '',
    });
    setDialogOpen(true);
  };

  const handleEstimateYield = async () => {
    const name = String(watched.name ?? '').trim();
    if (!name) {
      toast.info('Isi nama bahan terlebih dahulu agar Taka bisa mengestimasi rendemennya.');
      return;
    }
    setEstimatingYield(true);
    try {
      const est = await estimateIngredientYield(name, watched.purchase_unit ?? 'kg');
      setYieldHint(est);
      setValue('yield_pct', est.suggested_yield_pct, { shouldValidate: true });
      toast.success(`Taka menyarankan rendemen ${est.suggested_yield_pct}% untuk "${name}".`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal mengestimasi rendemen.');
    } finally {
      setEstimatingYield(false);
    }
  };

  const watched = watch();
  const livePreview = useMemo(() => {
    const unit = watched.purchase_unit ?? 'kg';
    const factor = unit === 'pcs' ? 1 : 1000;
    const baseUnit = unit === 'kg' ? 'g' : unit === 'L' ? 'ml' : 'pcs';
    const qty = Number(watched.purchase_qty) || 0;
    const price = Number(watched.current_price_idr) || 0;
    const yieldPct = Number(watched.yield_pct) || 0;
    if (qty <= 0 || price <= 0 || yieldPct <= 0 || yieldPct > 100) {
      return null;
    }
    const apCost = price / (qty * factor);
    const epQty = qty * factor * (yieldPct / 100);
    const epCost = price / epQty;
    return { baseUnit, apCost, epCost, epQty, yieldPct };
  }, [watched]);

  const onSubmit = async (values: IngredientFormValues) => {
    try {
      if (editing) {
        const res = await updateIngredient(editing.id, {
          name: values.name,
          purchase_unit: values.purchase_unit,
          purchase_qty: values.purchase_qty,
          current_price_idr: values.current_price_idr,
          yield_pct: values.yield_pct,
          note: values.note,
        });
        if (res.price_logged) {
          setRecentlyLoggedIds(prev => ({ ...prev, [editing.id]: true }));
          toast.success(
            `Harga "${res.ingredient.name}" diperbarui ke ${formatIDR(res.ingredient.current_price_idr)}. Otomatis tercatat di Price Ledger.`
          );
        } else {
          toast.success(`Detail bahan "${res.ingredient.name}" diperbarui.`);
        }
      } else {
        const created = await createIngredient({
          name: values.name,
          purchase_unit: values.purchase_unit,
          purchase_qty: values.purchase_qty,
          current_price_idr: values.current_price_idr,
          yield_pct: values.yield_pct,
          note: values.note,
        });
        setRecentlyLoggedIds(prev => ({ ...prev, [created.id]: true }));
        toast.success(`Bahan "${created.name}" ditambahkan dan dicatat di Price Ledger.`);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan bahan baku.');
    }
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
    <motion.div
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
            <Search className="h-4 w-4 text-[var(--fy-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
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

      <ModalOverlay
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Perbarui Bahan: ${editing.name}` : 'Tambah Bahan Baku Baru'}
        description="Perubahan harga beli langsung direkam ke Buku Besar Harga secara atomik."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
              Nama Bahan
            </label>
            <Input placeholder="Contoh: Dada Ayam Fillet" {...register('name')} />
            {errors.name && (
              <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[var(--fy-rose)]">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                Satuan Beli
              </label>
              <Select {...register('purchase_unit')}>
                <option value="kg">Kilogram (kg → g)</option>
                <option value="L">Liter (L → ml)</option>
                <option value="pcs">Satuan (pcs)</option>
              </Select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                Qty per Paket Beli
              </label>
              <Input
                type="number"
                step="any"
                min={0.1}
                className="num-tabular"
                {...register('purchase_qty')}
              />
              {errors.purchase_qty && (
                <p className="mt-1 text-[12px] font-medium text-[var(--fy-rose)]">
                  {errors.purchase_qty.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                Harga Beli Terkini (Rp)
              </label>
              <Input
                type="number"
                min={1}
                step={500}
                className="num-tabular"
                {...register('current_price_idr')}
              />
              {errors.current_price_idr && (
                <p className="mt-1 text-[12px] font-medium text-[var(--fy-rose)]">
                  {errors.current_price_idr.message}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-[13px] font-medium text-[var(--foreground)]">
                  Rendemen / Yield (%)
                </label>
                <button
                  type="button"
                  onClick={handleEstimateYield}
                  disabled={estimatingYield}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--fy-100)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] hover:brightness-95 transition-[filter] cursor-pointer disabled:opacity-50"
                >
                  {estimatingYield ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  Estimasi Taka
                </button>
              </div>
              <Input
                type="number"
                step="0.5"
                min={1}
                max={100}
                className="num-tabular"
                {...register('yield_pct')}
              />
              {errors.yield_pct && (
                <p className="mt-1 text-[12px] font-medium text-[var(--fy-rose)]">
                  {errors.yield_pct.message}
                </p>
              )}
            </div>
          </div>

          {yieldHint && (
            <div className="flex items-start gap-3 rounded-[14px] bg-[var(--muted)] p-3 text-[12.5px]">
              <TakaMascot mood="happy" size={34} label="Estimasi Taka" />
              <div className="min-w-0">
                <p className="font-medium text-[var(--foreground)]">
                  Saran Taka: {yieldHint.suggested_yield_pct}% ({yieldHint.range_label})
                </p>
                <p className="text-[var(--muted-foreground)] mt-0.5 leading-relaxed">
                  {yieldHint.reason}
                </p>
              </div>
            </div>
          )}

          {livePreview && livePreview.yieldPct < 40 && (
            <div className="flex items-start gap-2 rounded-[14px] bg-[var(--fy-amber-bg)] p-3 text-[12.5px] text-[var(--fy-amber)] shadow-[inset_0_0_0_1px_currentColor]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Rendemen di bawah 40% berarti lebih dari 60% bahan terbuang. Pastikan angka sudah
                sesuai hasil timbang dapur.
              </span>
            </div>
          )}

          {livePreview && (
            <div className="rounded-[14px] bg-[var(--fy-100)] p-3.5 text-[12.5px] space-y-1 num-tabular">
              <div className="font-medium text-[var(--fy-accent-ink)]">
                Pratinjau Konversi Biaya Efektif (EP)
              </div>
              <div className="flex justify-between text-[var(--foreground)]">
                <span>Berat/Volume Bersih Layak Saji</span>
                <strong className="font-semibold">
                  {Math.round(livePreview.epQty * 100) / 100} {livePreview.baseUnit}
                </strong>
              </div>
              <div className="flex justify-between text-[var(--foreground)]">
                <span>Biaya Mentah (AP) → Efektif (EP)</span>
                <strong className="font-semibold">
                  {formatUnitCost(livePreview.apCost, livePreview.baseUnit)} →{' '}
                  <span className="text-[var(--fy-accent-ink)]">
                    {formatUnitCost(livePreview.epCost, livePreview.baseUnit)}
                  </span>
                </strong>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
              Catatan Perubahan Harga (Opsional, masuk Price Ledger)
            </label>
            <Input
              placeholder="Contoh: Kenaikan harga pasar induk minggu ke-4"
              {...register('note')}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : editing ? (
                'Simpan Perubahan'
              ) : (
                'Tambah Bahan'
              )}
            </Button>
          </div>
        </form>
      </ModalOverlay>
    </motion.div>
  );
}
