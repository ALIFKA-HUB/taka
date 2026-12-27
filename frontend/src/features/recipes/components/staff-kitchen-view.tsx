import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CheckSquare, ChefHat, RotateCcw, Scale, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { fetchStaffRecipes } from '@/features/recipes/api/recipes-api';
import { ApiError } from '@/lib/api-client';
import { formatIDR } from '@/lib/format';
import type { StaffRecipe } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Skeleton } from '@/components/ui/input';

const PRESET_BATCHES = [1, 5, 10, 25];

/**
 * Dedicated STAFF Kitchen Mode view backed strictly by GET /api/v1/staff/recipes.
 * Provides production batch scaling and interactive weighing checklists with zero
 * financial cost or margin exposure.
 */
export function StaffKitchenView() {
  const [recipes, setRecipes] = useState<StaffRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ALL');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [batchSize, setBatchSize] = useState(1);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLoading(true);
    fetchStaffRecipes()
      .then(data => {
        setRecipes(data);
        if (data.length > 0) setSelectedId(data[0].recipe_id);
      })
      .catch(err => {
        toast.error(err instanceof ApiError ? err.message : 'Gagal memuat buku resep dapur.');
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(recipes.map(r => r.category)))],
    [recipes]
  );

  const filtered = useMemo(
    () => (category === 'ALL' ? recipes : recipes.filter(r => r.category === category)),
    [recipes, category]
  );

  const activeRecipe = useMemo(
    () => filtered.find(r => r.recipe_id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const toggleCheck = (key: string) => {
    setCheckedMap(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const resetChecklist = () => {
    if (!activeRecipe) return;
    setCheckedMap(prev => {
      const next = { ...prev };
      activeRecipe.kitchen_items.forEach((_, idx) => {
        delete next[`${activeRecipe.recipe_id}-${idx}`];
      });
      return next;
    });
  };

  const checkedCount = activeRecipe
    ? activeRecipe.kitchen_items.filter((_, idx) => checkedMap[`${activeRecipe.recipe_id}-${idx}`])
        .length
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[30px] md:text-[36px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--foreground)]">
            Buku Resep Dapur
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5">
            Panduan takaran standar dapur dan kalkulator berat mentah pengambilan gudang.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--fy-100)] px-3 py-1.5 text-[12px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor] self-start">
          <ShieldCheck className="h-3.5 w-3.5" />
          Mode Dapur · Tanpa Data HPP
        </span>
      </div>

      {/* Category pill segmented bar */}
      <div
        role="group"
        aria-label="Filter kategori resep"
        className="inline-flex flex-wrap gap-1 rounded-full bg-[var(--card)] p-1.5 shadow-[var(--shadow-card)]"
      >
        {categories.map(cat => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(cat)}
              className={`relative h-9 rounded-full px-4 text-[13.5px] font-medium transition-colors duration-200 cursor-pointer fy-focus-inset ${
                active
                  ? 'text-[#f2f8f4]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="kitchen-category-pill"
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-full fy-btn-primary"
                />
              )}
              <span className="relative z-10">{cat === 'ALL' ? 'Semua Kategori' : cat}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Skeleton className="lg:col-span-4 h-72" />
          <Skeleton className="lg:col-span-8 h-96" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={ChefHat}
              title="Belum ada resep aktif"
              description="Pemilik usaha belum menerbitkan resep aktif pada kategori ini."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Recipe selector list */}
          <Card className="lg:col-span-4 overflow-hidden">
            <div className="divide-y divide-[var(--border)]">
              {filtered.map(rec => {
                const selected = activeRecipe?.recipe_id === rec.recipe_id;
                return (
                  <button
                    key={rec.recipe_id}
                    type="button"
                    onClick={() => setSelectedId(rec.recipe_id)}
                    className={`relative w-full text-left px-5 py-4 transition-colors cursor-pointer fy-focus-inset ${
                      selected
                        ? 'bg-[var(--fy-100)]/60'
                        : 'bg-[var(--card)] hover:bg-[var(--muted)]/70'
                    }`}
                  >
                    {selected && (
                      <span className="absolute left-0 top-2.5 bottom-2.5 w-[5px] rounded-r-[6px] bg-[#1d7347] dark:bg-[#7daa8d]" />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[15px] ${
                          selected
                            ? 'font-semibold text-[var(--foreground)]'
                            : 'font-medium text-[var(--foreground)]'
                        }`}
                      >
                        {rec.recipe_name}
                      </span>
                      <span className="text-[13px] font-medium text-[var(--muted-foreground)] whitespace-nowrap shrink-0 num-tabular">
                        {formatIDR(rec.selling_price_idr)}
                      </span>
                    </div>
                    <div className="text-[12.5px] text-[var(--fy-faint)] mt-0.5">
                      {rec.category} · {rec.kitchen_items.length} bahan baku
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Active Kitchen Sheet with Batch Scaling & Checklist */}
          {activeRecipe && (
            <Card className="lg:col-span-8">
              <CardHeader className="border-b border-[var(--border)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-[22px] font-semibold tracking-[-0.025em]">
                      {activeRecipe.recipe_name}
                    </CardTitle>
                    <CardDescription>
                      Kategori {activeRecipe.category} · Harga Kasir{' '}
                      <strong className="font-medium text-[var(--foreground)] num-tabular">
                        {formatIDR(activeRecipe.selling_price_idr)}
                      </strong>
                    </CardDescription>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--fy-accent-ink)] bg-[var(--fy-100)] rounded-[6px] px-3 py-1.5 shadow-[inset_0_0_0_1px_currentColor] num-tabular self-start sm:self-auto">
                    <CheckSquare className="h-4 w-4" />
                    {checkedCount}/{activeRecipe.kitchen_items.length} bahan ditimbang
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-5 space-y-5">
                {/* Batch Scaling Controls */}
                <div className="rounded-[16px] bg-[var(--muted)] p-4">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div>
                      <p className="text-[14.5px] font-medium text-[var(--foreground)] flex items-center gap-2">
                        <Scale className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                        Kalkulator Skala Produksi (Batch Scaling)
                      </p>
                      <p className="text-[12.5px] text-[var(--muted-foreground)] mt-0.5">
                        Menghitung takaran bersih siap saji dan berat mentah pengambilan gudang.
                      </p>
                    </div>
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                      {PRESET_BATCHES.map(qty => {
                        const active = batchSize === qty;
                        return (
                          <button
                            key={qty}
                            type="button"
                            onClick={() => setBatchSize(qty)}
                            className={`h-9 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap num-tabular transition-[background-color,color,transform] duration-200 cursor-pointer active:scale-[0.96] fy-focus-ring ${
                              active ? 'fy-btn-primary' : 'fy-btn-outline'
                            }`}
                          >
                            {qty} Porsi
                          </button>
                        );
                      })}
                      <Input
                        type="number"
                        min={1}
                        max={500}
                        value={batchSize}
                        onChange={e => setBatchSize(Math.max(1, Number(e.target.value) || 1))}
                        aria-label="Jumlah porsi kustom"
                        className="w-16 h-9 rounded-full bg-[var(--card)] text-[13px] font-semibold text-center px-2 num-tabular"
                      />
                    </div>
                  </div>
                </div>

                {/* Weighing Checklist */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-[15.5px] font-medium text-[var(--foreground)] num-tabular">
                      Checklist Timbangan ({batchSize} Porsi)
                    </h3>
                    <Button variant="ghost" size="sm" onClick={resetChecklist}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Centang
                    </Button>
                  </div>

                  <div className="divide-y divide-[var(--border)] rounded-[16px] overflow-hidden bg-[var(--muted)]/55">
                    {activeRecipe.kitchen_items.map((item, idx) => {
                      const key = `${activeRecipe.recipe_id}-${idx}`;
                      const checked = Boolean(checkedMap[key]);
                      const scaledNet = Number((item.usage_qty * batchSize).toFixed(1));
                      const scaledRaw = Number((item.raw_qty_per_portion * batchSize).toFixed(1));
                      const hasTrimLoss = scaledRaw > scaledNet;

                      return (
                        <label
                          key={key}
                          className={`flex items-start gap-3.5 p-4 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[var(--fy-100)]/65'
                              : 'bg-[var(--card)] hover:bg-[var(--muted)]/60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCheck(key)}
                            className="mt-1 h-5 w-5 rounded border-[var(--border)] accent-[#1d7347] cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span
                                className={`text-[15.5px] font-medium ${
                                  checked
                                    ? 'line-through text-[var(--fy-faint)]'
                                    : 'text-[var(--foreground)]'
                                }`}
                              >
                                {item.ingredient_name}
                              </span>
                              <div className="text-right num-tabular">
                                <span className="text-[16px] font-semibold text-[var(--fy-accent-ink)]">
                                  {scaledNet} {item.base_unit}
                                </span>
                                <span className="text-[12.5px] text-[var(--muted-foreground)] ml-1">
                                  saji
                                </span>
                                {hasTrimLoss && (
                                  <div className="text-[12.5px] font-medium text-[var(--fy-amber)]">
                                    Ambil mentah: {scaledRaw} {item.base_unit}
                                  </div>
                                )}
                              </div>
                            </div>
                            {item.prep_note && (
                              <p className="text-[12.5px] text-[var(--muted-foreground)] mt-1">
                                Catatan prep: {item.prep_note}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {activeRecipe.kitchen_notes && (
                  <div className="fy-swirl !rounded-[16px] p-4">
                    <p className="text-[12px] uppercase tracking-[0.06em] text-[#b9e6cb]">
                      SOP / Catatan Penyajian Dapur
                    </p>
                    <p className="text-[14px] text-[#eef6f1] mt-1.5 leading-relaxed">
                      {activeRecipe.kitchen_notes}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </motion.div>
  );
}
