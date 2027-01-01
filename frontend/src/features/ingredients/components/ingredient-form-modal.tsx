import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { TakaMascot, TakaMiniIcon } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { ModalOverlay } from '@/components/ui/modal-overlay';
import { estimateIngredientYield } from '@/features/copilot/api/copilot-api';
import { createIngredient, updateIngredient } from '@/features/ingredients/api/ingredients-api';
import { ApiError } from '@/lib/api-client';
import { formatIDR, formatUnitCost } from '@/lib/format';
import type { Ingredient, YieldEstimateResponse } from '@/types/api';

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

interface IngredientFormModalProps {
  open: boolean;
  editing: Ingredient | null;
  onClose: () => void;
  onSaved: (ingredientId: number, logged: boolean) => void;
}

function IngredientFormBody({ editing, onClose, onSaved }: Omit<IngredientFormModalProps, 'open'>) {
  const [estimatingYield, setEstimatingYield] = useState(false);
  const [yieldHint, setYieldHint] = useState<YieldEstimateResponse | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<IngredientFormInput, unknown, IngredientFormValues>({
    resolver: zodResolver(ingredientSchema),
    defaultValues: editing
      ? {
          name: editing.name,
          purchase_unit: editing.purchase_unit,
          purchase_qty: editing.purchase_qty,
          current_price_idr: editing.current_price_idr,
          yield_pct: editing.yield_pct,
          note: '',
        }
      : {
          name: '',
          purchase_unit: 'kg',
          purchase_qty: 1,
          current_price_idr: 25000,
          yield_pct: 90,
          note: '',
        },
  });

  const watched = watch();
  const livePreview = useMemo(() => {
    const unit = watched.purchase_unit ?? 'kg';
    const factor = unit === 'pcs' ? 1 : 1000;
    const baseUnit = unit === 'kg' ? 'g' : unit === 'L' ? 'ml' : 'pcs';
    const qty = Number(watched.purchase_qty) || 0;
    const price = Number(watched.current_price_idr) || 0;
    const yieldPct = Number(watched.yield_pct) || 0;
    if (qty <= 0 || price <= 0 || yieldPct <= 0 || yieldPct > 100) return null;
    const apCost = price / (qty * factor);
    const epQty = qty * factor * (yieldPct / 100);
    return { baseUnit, apCost, epCost: price / epQty, epQty, yieldPct };
  }, [watched]);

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

  const onSubmit = async (values: IngredientFormValues) => {
    try {
      if (editing) {
        const res = await updateIngredient(editing.id, values);
        toast.success(
          res.price_logged
            ? `Harga "${res.ingredient.name}" diperbarui ke ${formatIDR(res.ingredient.current_price_idr)}. Otomatis tercatat di Price Ledger.`
            : `Detail bahan "${res.ingredient.name}" diperbarui.`
        );
        onSaved(editing.id, res.price_logged);
      } else {
        const created = await createIngredient(values);
        toast.success(`Bahan "${created.name}" ditambahkan dan dicatat di Price Ledger.`);
        onSaved(created.id, true);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INGREDIENT_UNIT_IN_USE' && err.usedByRecipes) {
        toast.error(
          `Satuan tidak dapat diubah karena masih dipakai di: ${err.usedByRecipes.join(', ')}.`
        );
      } else {
        toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan bahan baku.');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <label
          htmlFor="ing-name"
          className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
        >
          Nama Bahan
        </label>
        <Input id="ing-name" placeholder="Contoh: Dada Ayam Fillet" {...register('name')} />
        {errors.name && (
          <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[var(--fy-rose)]">
            <AlertCircle className="h-3.5 w-3.5" />
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="ing-unit"
            className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
          >
            Satuan Beli
          </label>
          <Select id="ing-unit" {...register('purchase_unit')}>
            <option value="kg">Kilogram (kg → g)</option>
            <option value="L">Liter (L → ml)</option>
            <option value="pcs">Satuan (pcs)</option>
          </Select>
        </div>
        <div>
          <label
            htmlFor="ing-qty"
            className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
          >
            Qty per Paket Beli
          </label>
          <Input
            id="ing-qty"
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
          <label
            htmlFor="ing-price"
            className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
          >
            Harga Beli Terkini (Rp)
          </label>
          <Input
            id="ing-price"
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
            <label
              htmlFor="ing-yield"
              className="block text-[13px] font-medium text-[var(--foreground)]"
            >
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
                <TakaMiniIcon className="h-3.5 w-3.5" />
              )}
              Estimasi Taka
            </button>
          </div>
          <Input
            id="ing-yield"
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
            <p className="text-[11px] text-[var(--muted-foreground)]/85 mt-1 leading-snug">
              Basis berat bersih siap saji (sudah termasuk susut kupas &amp; masak). Jika resep
              menimbang bahan mentah, kamu bisa menyesuaikan angkanya lebih tinggi.
            </p>
          </div>
        </div>
      )}

      {livePreview && livePreview.yieldPct < 40 && (
        <div className="flex items-start gap-2 rounded-[14px] bg-[var(--fy-amber-bg)] p-3 text-[12.5px] text-[var(--fy-amber)] shadow-[inset_0_0_0_1px_currentColor]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Rendemen di bawah 40% berarti lebih dari 60% bahan terbuang. Pastikan angka sudah sesuai
            hasil timbang dapur.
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
        <label
          htmlFor="ing-note"
          className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
        >
          Catatan Perubahan Harga (Opsional, masuk Price Ledger)
        </label>
        <Input
          id="ing-note"
          placeholder="Contoh: Kenaikan harga pasar induk minggu ke-4"
          {...register('note')}
        />
      </div>

      <div className="flex justify-end gap-2.5 pt-2">
        <Button variant="outline" onClick={onClose}>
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
  );
}

export function IngredientFormModal({ open, editing, onClose, onSaved }: IngredientFormModalProps) {
  return (
    <ModalOverlay
      open={open}
      onClose={onClose}
      title={editing ? `Perbarui Bahan: ${editing.name}` : 'Tambah Bahan Baku Baru'}
      description="Perubahan harga beli langsung direkam ke Buku Besar Harga secara atomik."
    >
      {open && (
        <IngredientFormBody
          key={editing?.id ?? 'new'}
          editing={editing}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </ModalOverlay>
  );
}
