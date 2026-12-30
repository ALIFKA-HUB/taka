import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { fetchIngredients } from '@/features/ingredients/api/ingredients-api';
import { createRecipe, fetchRecipeDetail, updateRecipe } from '@/features/recipes/api/recipes-api';
import { ApiError } from '@/lib/api-client';
import { formatIDR, formatInt, formatPct, formatUnitCost } from '@/lib/format';
import type { Ingredient, MarginStatus } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Skeleton } from '@/components/ui/input';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import { SegmentedMeter } from '@/components/ui/segmented-meter';

const bomLineSchema = z.object({
  ingredient_id: z.coerce.number().int().positive('Pilih bahan baku terlebih dahulu.'),
  usage_qty: z.coerce.number().positive('Takaran bahan per porsi wajib lebih dari 0.'),
  prep_note: z.string().max(160, 'Catatan maksimal 160 karakter.').default(''),
});

const recipeFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama menu wajib diisi.').max(120, 'Maksimal 120 karakter.'),
    category: z.string().trim().min(1, 'Kategori wajib diisi.').max(60),
    selling_price_idr: z.coerce
      .number()
      .int()
      .positive('Harga jual harus lebih besar dari Rp0.')
      .max(1_000_000_000_000),
    packaging_cost_idr: z.coerce.number().int().min(0, 'Biaya kemasan tidak boleh negatif.'),
    overhead_cost_idr: z.coerce.number().int().min(0, 'Biaya overhead tidak boleh negatif.'),
    target_margin_pct: z.coerce
      .number()
      .min(1, 'Target margin minimal 1%.')
      .max(90, 'Target margin maksimal 90%.'),
    kitchen_notes: z.string().max(1000).default(''),
    items: z
      .array(bomLineSchema)
      .min(1, 'Tambahkan minimal 1 bahan baku agar HPP resep dapat dihitung.'),
  })
  .refine(
    data => {
      const ids = data.items.map(i => i.ingredient_id);
      return new Set(ids).size === ids.length;
    },
    {
      message: 'Terdapat bahan baku yang dipilih lebih dari satu kali pada BOM.',
      path: ['items'],
    }
  );

type RecipeFormInput = z.input<typeof recipeFormSchema>;
type RecipeFormValues = z.output<typeof recipeFormSchema>;

function classifyStatus(marginPct: number): MarginStatus {
  const r = Math.round(marginPct * 100) / 100;
  if (r <= 0) return 'RUGI';
  if (r < 15) return 'KRITIS';
  if (r < 30) return 'WASPADA';
  return 'SEHAT';
}

export function RecipeDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isNew = !id || id === 'new';
  const recipeId = isNew ? null : Number(id);
  const navigate = useNavigate();
  const { workspace } = useAuth();

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RecipeFormInput, unknown, RecipeFormValues>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: {
      name: '',
      category: 'Makanan',
      selling_price_idr: 20000,
      packaging_cost_idr: 1200,
      overhead_cost_idr: 1000,
      target_margin_pct: 30,
      kitchen_notes: '',
      items: [{ ingredient_id: 0, usage_qty: 100, prep_note: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const loadData = async () => {
      try {
        const ings = await fetchIngredients();
        if (!mounted) return;
        setIngredients(ings);

        if (!isNew && recipeId) {
          const detail = await fetchRecipeDetail(recipeId);
          if (!mounted) return;
          reset({
            name: detail.name,
            category: detail.category,
            selling_price_idr: detail.selling_price_idr,
            packaging_cost_idr: detail.packaging_cost_idr,
            overhead_cost_idr: detail.overhead_cost_idr,
            target_margin_pct: detail.target_margin_pct,
            kitchen_notes: detail.kitchen_notes,
            items:
              detail.items.length > 0
                ? detail.items.map(it => ({
                    ingredient_id: it.ingredient_id,
                    usage_qty: it.usage_qty,
                    prep_note: it.prep_note,
                  }))
                : [{ ingredient_id: ings[0]?.id ?? 0, usage_qty: 100, prep_note: '' }],
          });
        } else {
          const draftName = searchParams.get('name') ?? '';
          const draftCategory = searchParams.get('category') || 'Makanan';
          const draftPrice = Number(searchParams.get('price')) || 20000;
          const draftPackaging =
            searchParams.get('packaging') !== null ? Number(searchParams.get('packaging')) : 1200;
          const draftOverhead =
            searchParams.get('overhead') !== null ? Number(searchParams.get('overhead')) : 1000;
          const draftTarget = Number(searchParams.get('target')) || 30;
          reset({
            name: draftName,
            category: draftCategory,
            selling_price_idr: draftPrice > 0 ? draftPrice : 20000,
            packaging_cost_idr:
              Number.isFinite(draftPackaging) && draftPackaging >= 0 ? draftPackaging : 1200,
            overhead_cost_idr:
              Number.isFinite(draftOverhead) && draftOverhead >= 0 ? draftOverhead : 1000,
            target_margin_pct: draftTarget >= 1 && draftTarget <= 90 ? draftTarget : 30,
            kitchen_notes: '',
            items: [{ ingredient_id: ings[0]?.id ?? 0, usage_qty: 100, prep_note: '' }],
          });
          if (draftName) {
            toast.info(
              `Draft "${draftName}" dari Taka Copilot siap! Tinggal pilih bahan baku & takarannya.`
            );
          }
        }
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : 'Gagal memuat data resep.');
        navigate('/recipes', { replace: true });
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void loadData();
    return () => {
      mounted = false;
    };
  }, [isNew, recipeId, reset, navigate, searchParams]);

  const ingredientMap = useMemo(() => new Map(ingredients.map(i => [i.id, i])), [ingredients]);
  const watchedValues = watch();

  const liveCalc = useMemo(() => {
    const items = watchedValues.items ?? [];
    let apExact = 0;
    let epExact = 0;

    const linePreviews = items.map(it => {
      const ing = ingredientMap.get(Number(it.ingredient_id));
      const qty = Number(it.usage_qty) || 0;
      if (!ing || qty <= 0) {
        return { ing: null, lineAP: 0, lineEP: 0, penalty: 0 };
      }
      const lineAP = qty * ing.ap_unit_cost_idr;
      const lineEP = qty * ing.effective_unit_cost_idr;
      apExact += lineAP;
      epExact += lineEP;
      return {
        ing,
        lineAP: Math.round(lineAP),
        lineEP: Math.round(lineEP),
        penalty: Math.round(lineEP) - Math.round(lineAP),
      };
    });

    const ingAPIDR = Math.round(apExact);
    const ingEPIDR = Math.round(epExact);
    const yieldPenaltyIDR = ingEPIDR - ingAPIDR;
    const packaging = Math.max(0, Number(watchedValues.packaging_cost_idr) || 0);
    const overhead = Math.max(0, Number(watchedValues.overhead_cost_idr) || 0);
    const selling = Math.max(0, Number(watchedValues.selling_price_idr) || 0);
    const targetPct = Math.min(90, Math.max(1, Number(watchedValues.target_margin_pct) || 30));

    const hppTotal = ingEPIDR + packaging + overhead;
    const marginIDR = selling - hppTotal;
    const marginPct = selling > 0 ? Math.round((marginIDR / selling) * 10000) / 100 : 0;
    const status = classifyStatus(marginPct);
    const fixedCost = workspace?.monthly_fixed_cost_idr ?? 0;
    const bep = marginIDR > 0 ? Math.ceil(fixedCost / marginIDR) : null;

    const rawIdeal = hppTotal / (1 - targetPct / 100);
    const idealPrice = Math.ceil(rawIdeal / 500) * 500;
    const hppBarPct = selling > 0 ? Math.min(100, Math.max(0, (hppTotal / selling) * 100)) : 100;

    return {
      linePreviews,
      ingAPIDR,
      ingEPIDR,
      yieldPenaltyIDR,
      packaging,
      overhead,
      selling,
      targetPct,
      hppTotal,
      marginIDR,
      marginPct,
      status,
      bep,
      idealPrice,
      hppBarPct,
    };
  }, [watchedValues, ingredientMap, workspace?.monthly_fixed_cost_idr]);

  const onSubmit = async (values: RecipeFormValues) => {
    try {
      const payload = {
        name: values.name,
        category: values.category,
        selling_price_idr: values.selling_price_idr,
        packaging_cost_idr: values.packaging_cost_idr,
        overhead_cost_idr: values.overhead_cost_idr,
        target_margin_pct: values.target_margin_pct,
        kitchen_notes: values.kitchen_notes ?? '',
        items: values.items.map(it => ({
          ingredient_id: it.ingredient_id,
          usage_qty: it.usage_qty,
          prep_note: it.prep_note ?? '',
        })),
      };

      if (isNew) {
        const created = await createRecipe(payload);
        toast.success(
          `Resep "${created.name}" dibuat dengan HPP Riil ${formatIDR(created.hpp_total_idr)} (${formatPct(created.margin_pct)}).`
        );
        navigate(`/recipes/${created.recipe_id}`, { replace: true });
      } else if (recipeId) {
        const updated = await updateRecipe(recipeId, payload);
        toast.success(
          `Resep "${updated.name}" disimpan. HPP Riil diperbarui ke ${formatIDR(updated.hpp_total_idr)}.`
        );
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan resep.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Skeleton className="lg:col-span-8 h-96" />
          <Skeleton className="lg:col-span-4 h-96" />
        </div>
      </div>
    );
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5"
      noValidate
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/recipes">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Button>
          </Link>
          <div>
            <h1 className="text-[28px] md:text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--foreground)]">
              {isNew ? 'Buat Resep Baru' : 'Atur Resep & Takaran'}
            </h1>
            <p className="text-[13.5px] text-[var(--muted-foreground)] mt-1">
              Setiap takaran bahan langsung menghitung biaya asli setelah susut masak.
            </p>
          </div>
        </div>
        <Link to="/simulator">
          <Button variant="outline" size="sm">
            <Activity className="h-4 w-4" />
            Uji di Simulator
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Metadata + Dynamic BOM Table */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Identitas Menu &amp; Biaya Tambahan</CardTitle>
              <CardDescription>
                Atur harga jual kasir, biaya kemasan per porsi, overhead gas/listrik, dan target
                margin.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                    Nama Menu
                  </label>
                  <Input placeholder="Contoh: Rice Bowl Ayam Teriyaki" {...register('name')} />
                  {errors.name && (
                    <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[var(--fy-rose)]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                    Kategori
                  </label>
                  <Select {...register('category')}>
                    <option value="Makanan">Makanan</option>
                    <option value="Minuman">Minuman</option>
                    <option value="Promo">Promo</option>
                    <option value="Snack">Snack</option>
                    <option value="Umum">Umum</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                    Harga Jual (Rp)
                  </label>
                  <Input
                    type="number"
                    min={500}
                    step={500}
                    className="num-tabular"
                    {...register('selling_price_idr')}
                  />
                  {errors.selling_price_idr && (
                    <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[var(--fy-rose)]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {errors.selling_price_idr.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                    Target Margin Kotor (%)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    step={1}
                    className="num-tabular"
                    {...register('target_margin_pct')}
                  />
                  {errors.target_margin_pct && (
                    <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[var(--fy-rose)]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {errors.target_margin_pct.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                    Biaya Kemasan / Porsi (Rp)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={100}
                    className="num-tabular"
                    {...register('packaging_cost_idr')}
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                    Alokasi Overhead / Porsi (Rp)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={100}
                    className="num-tabular"
                    {...register('overhead_cost_idr')}
                  />
                </div>
              </div>

              {liveCalc.selling > 0 && liveCalc.selling < liveCalc.hppTotal && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[14px] bg-[var(--fy-rose-bg)] p-3.5 text-[13px] text-[var(--fy-rose)] shadow-[inset_0_0_0_1px_currentColor]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="num-tabular leading-relaxed">
                    <strong className="font-semibold">Peringatan:</strong> Harga jual (
                    {formatIDR(liveCalc.selling)}) lebih rendah dari HPP riil (
                    {formatIDR(liveCalc.hppTotal)}). Menu ini rugi{' '}
                    <strong className="font-semibold">{formatIDR(liveCalc.marginIDR)}</strong> per
                    porsi dan berstatus <strong className="font-semibold">Rugi</strong>.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                  Catatan / SOP Dapur (Tampil di Akun STAFF)
                </label>
                <Input
                  placeholder="Contoh: Goreng ayam suhu 170°C hingga keemasan, sajikan dengan sambal segar."
                  {...register('kitchen_notes')}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Komposisi Bahan Baku (Bill of Materials)</CardTitle>
                <CardDescription>
                  Biaya per baris dihitung dari Harga Efektif (EP = AP / Yield%).
                </CardDescription>
              </div>
              <Button
                variant="chip"
                onClick={() =>
                  append({
                    ingredient_id: ingredients[0]?.id ?? 0,
                    usage_qty: 50,
                    prep_note: '',
                  })
                }
              >
                <Plus className="h-4 w-4" />
                Tambah Bahan
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {errors.items?.root?.message && (
                <p className="flex items-center gap-1 text-[12.5px] font-medium text-[var(--fy-rose)]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {errors.items.root.message}
                </p>
              )}
              {typeof errors.items?.message === 'string' && (
                <p className="flex items-center gap-1 text-[12.5px] font-medium text-[var(--fy-rose)]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {errors.items.message}
                </p>
              )}

              <div className="space-y-3">
                {fields.map((field, index) => {
                  const preview = liveCalc.linePreviews[index];
                  const ing = preview?.ing;

                  return (
                    <div
                      key={field.id}
                      className="rounded-[16px] bg-[var(--muted)] p-4 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                        <div className="sm:col-span-5">
                          <label className="block text-[12px] font-medium text-[var(--muted-foreground)] mb-1">
                            Bahan Baku
                          </label>
                          <Select
                            className="bg-[var(--card)]"
                            {...register(`items.${index}.ingredient_id`)}
                          >
                            <option value={0}>Pilih bahan</option>
                            {ingredients.map(opt => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name} ({opt.base_unit}, yield {opt.yield_pct}%)
                              </option>
                            ))}
                          </Select>
                          {errors.items?.[index]?.ingredient_id && (
                            <p className="mt-1 text-[11.5px] font-medium text-[var(--fy-rose)]">
                              {errors.items[index]?.ingredient_id?.message}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[12px] font-medium text-[var(--muted-foreground)] mb-1">
                            Takaran ({ing?.base_unit ?? 'unit'})
                          </label>
                          <Input
                            type="number"
                            step="any"
                            min={0.1}
                            className="bg-[var(--card)] num-tabular"
                            {...register(`items.${index}.usage_qty`)}
                          />
                          {errors.items?.[index]?.usage_qty && (
                            <p className="mt-1 text-[11.5px] font-medium text-[var(--fy-rose)]">
                              {errors.items[index]?.usage_qty?.message}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-3 text-right num-tabular">
                          <span className="block text-[12px] font-medium text-[var(--muted-foreground)] mb-1">
                            Biaya / Porsi (EP)
                          </span>
                          <div className="text-[15px] font-semibold text-[var(--foreground)]">
                            {formatIDR(preview?.lineEP ?? 0)}
                          </div>
                          {ing && (
                            <div className="text-[11.5px] text-[var(--fy-faint)]">
                              {formatUnitCost(ing.effective_unit_cost_idr, ing.base_unit)}
                            </div>
                          )}
                          {(preview?.penalty ?? 0) > 0 && (
                            <div className="text-[11.5px] font-medium text-[var(--fy-amber)]">
                              +{formatIDR(preview.penalty)} yield loss
                            </div>
                          )}
                        </div>

                        <div className="sm:col-span-1 flex sm:justify-end sm:pt-7">
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            disabled={fields.length <= 1}
                            aria-label="Hapus baris bahan"
                            className="grid h-9 w-9 place-items-center rounded-full text-[var(--fy-faint)] hover:bg-[var(--fy-rose-bg)] hover:text-[var(--fy-rose)] transition-colors cursor-pointer disabled:opacity-40 fy-focus-ring"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <Input
                        placeholder="Catatan prep dapur opsional (mis: potong dadu, marinasi 15 menit)"
                        className="h-9 text-[12.5px] bg-[var(--card)]"
                        {...register(`items.${index}.prep_note`)}
                      />
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Sticky Panel: Live HPP Receipt */}
        <Card className="lg:col-span-4 lg:sticky lg:top-[88px]">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Ringkasan HPP Riil</CardTitle>
              <MarginStatusBadge status={liveCalc.status} />
            </div>
            <CardDescription>Pratinjau langsung pasca normalisasi yield loss.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 text-[13.5px] num-tabular">
            {/* Concentric-ring dark swirl readout banner (from Application piece) */}
            <div className="fy-swirl !rounded-[16px] p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] text-[#b9d4c3]">Total HPP Riil</span>
                <span className="text-[28px] font-semibold leading-none tracking-[-0.035em] text-[#eef6f1]">
                  {formatIDR(liveCalc.hppTotal)}
                </span>
              </div>
              <div className="flex justify-between text-[12.5px] text-[#b9d4c3] pt-2 border-t border-[#eef6f1]/15">
                <span>Laba Kotor / Porsi</span>
                <span className="font-semibold text-[#b9e6cb]">
                  {formatIDR(liveCalc.marginIDR)} ({formatPct(liveCalc.marginPct)})
                </span>
              </div>
              <div className="flex justify-between text-[12.5px] text-[#b9d4c3]">
                <span>BEP Bulanan Menu Ini</span>
                <span className="font-medium text-[#eef6f1]">
                  {liveCalc.bep !== null ? `${formatInt(liveCalc.bep)} porsi` : '∞ (Rugi)'}
                </span>
              </div>
            </div>

            {/* Detailed Cost Breakdown */}
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between text-[var(--muted-foreground)]">
                <span>Bahan Baku (Berat Beli AP)</span>
                <span>{formatIDR(liveCalc.ingAPIDR)}</span>
              </div>
              <div className="flex justify-between text-[var(--fy-amber)] font-medium">
                <span>+ Penalti Susut Masak</span>
                <span>+{formatIDR(liveCalc.yieldPenaltyIDR)}</span>
              </div>
              <div className="flex justify-between text-[var(--foreground)] font-medium border-t border-dashed border-[var(--border)] pt-2">
                <span>Subtotal Bahan Efektif (EP)</span>
                <span>{formatIDR(liveCalc.ingEPIDR)}</span>
              </div>
              <div className="flex justify-between text-[var(--muted-foreground)]">
                <span>Kemasan / Porsi</span>
                <span>{formatIDR(liveCalc.packaging)}</span>
              </div>
              <div className="flex justify-between text-[var(--muted-foreground)]">
                <span>Overhead / Porsi</span>
                <span>{formatIDR(liveCalc.overhead)}</span>
              </div>
            </div>

            {/* Pill Capacity Proportion Bar (forest gradient + hatched remaining) */}
            <div>
              <div className="flex justify-between text-[12px] font-medium text-[var(--muted-foreground)] mb-1.5">
                <span>
                  HPP{' '}
                  <strong className="font-semibold text-[var(--foreground)]">
                    {formatPct(liveCalc.hppBarPct)}
                  </strong>
                </span>
                <span>
                  Laba{' '}
                  <strong className="font-semibold text-[var(--fy-accent-ink)]">
                    {formatPct(Math.max(0, liveCalc.marginPct))}
                  </strong>
                </span>
              </div>
              <SegmentedMeter
                segments={[
                  {
                    count: Math.round(liveCalc.hppBarPct),
                    colorClass: 'bg-gradient-to-r from-[#1d7347] to-[#0d3521]',
                    label: 'HPP',
                  },
                  {
                    count: Math.max(0, Math.round(100 - liveCalc.hppBarPct)),
                    hatched: true,
                    label: 'Laba',
                  },
                ]}
              />
            </div>

            {liveCalc.marginPct < liveCalc.targetPct && liveCalc.hppTotal > 0 && (
              <div className="rounded-[16px] bg-[var(--fy-100)] p-3.5 text-[12.5px] space-y-2">
                <p className="font-medium text-[var(--fy-accent-ink)]">
                  Saran Harga Ideal (Target {formatPct(liveCalc.targetPct)}, Ceiling Rp500)
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[18px] font-semibold text-[var(--foreground)]">
                    {formatIDR(liveCalc.idealPrice)}
                  </span>
                  <Button
                    variant="chip"
                    onClick={() =>
                      setValue('selling_price_idr', liveCalc.idealPrice, { shouldValidate: true })
                    }
                  >
                    Pakai Harga Ini
                  </Button>
                </div>
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan Resep...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Simpan Resep &amp; BOM
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </motion.form>
  );
}
