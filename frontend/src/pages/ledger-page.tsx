import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, History } from 'lucide-react';
import { toast } from 'sonner';
import { fetchIngredients, fetchPriceLogs } from '@/features/ingredients/api/ingredients-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeID, formatIDR, formatPct, formatSignedIDR } from '@/lib/format';
import type { Ingredient, PriceLog } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Select, Skeleton } from '@/components/ui/input';

export function LedgerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialIngId = searchParams.get('ingredient_id') ?? '';

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [selectedIngId, setSelectedIngId] = useState(initialIngId);
  const [logs, setLogs] = useState<PriceLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchIngredients()
      .then(setIngredients)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const idNum = selectedIngId ? Number(selectedIngId) : undefined;
    fetchPriceLogs(idNum, 100)
      .then(setLogs)
      .catch(err => {
        toast.error(err instanceof ApiError ? err.message : 'Gagal memuat riwayat harga.');
      })
      .finally(() => setLoading(false));
  }, [selectedIngId]);

  const handleFilterChange = (val: string) => {
    setSelectedIngId(val);
    if (val) {
      setSearchParams({ ingredient_id: val });
    } else {
      setSearchParams({});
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
            Buku Besar Riwayat Harga
          </h1>
          <p className="text-[15px] text-[var(--muted-foreground)] mt-1.5">
            Jejak audit kronologis setiap perubahan harga bahan baku untuk transparansi UMKM &amp;
            TEFA SMK.
          </p>
        </div>
        <Link to="/ingredients">
          <Button variant="outline" size="lg">
            Master Bahan Baku
            <ArrowRight className="h-[18px] w-[18px]" />
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Log Pergerakan Harga ({logs.length} entri)</CardTitle>
            <CardDescription>
              Diurutkan terbaru via composite index{' '}
              <code className="font-mono text-[12px]">(workspace_id, changed_at DESC)</code>.
            </CardDescription>
          </div>
          <div className="w-full sm:w-64">
            <Select
              value={selectedIngId}
              onChange={e => handleFilterChange(e.target.value)}
              aria-label="Filter bahan baku"
            >
              <option value="">Semua Bahan Baku</option>
              {ingredients.map(ing => (
                <option key={ing.id} value={String(ing.id)}>
                  {ing.name}
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <EmptyState
              icon={History}
              title="Belum ada perubahan harga tercatat"
              description="Setiap pembaruan harga di Master Bahan Baku direkam otomatis di buku besar ini."
              action={
                <Link to="/ingredients">
                  <Button size="sm">Buka Master Bahan Baku</Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-[var(--border)] text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--fy-faint)]">
                    <th className="py-3 px-3">Waktu Tercatat</th>
                    <th className="py-3 px-3">Bahan Baku</th>
                    <th className="py-3 px-3 text-right">Harga Lama</th>
                    <th className="py-3 px-3 text-right">Harga Baru</th>
                    <th className="py-3 px-3 text-right">Selisih</th>
                    <th className="py-3 px-3">Diubah Oleh</th>
                    <th className="py-3 px-3">Catatan Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[14px]">
                  {logs.map(log => {
                    const isUp = (log.delta_idr ?? 0) > 0;
                    const isDown = (log.delta_idr ?? 0) < 0;

                    return (
                      <tr key={log.id} className="hover:bg-[var(--muted)]/60 transition-colors">
                        <td className="py-3.5 px-3 text-[13px] text-[var(--muted-foreground)] whitespace-nowrap num-tabular">
                          {formatDateTimeID(log.changed_at)}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-[var(--foreground)]">
                          {log.ingredient_name}
                          <span className="text-[12.5px] font-normal text-[var(--fy-faint)]">
                            {' '}
                            (/{log.purchase_unit})
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right text-[13.5px] text-[var(--muted-foreground)] whitespace-nowrap num-tabular">
                          {log.old_price_idr !== null ? formatIDR(log.old_price_idr) : '-'}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[14px] font-semibold text-[var(--foreground)] whitespace-nowrap num-tabular">
                          {formatIDR(log.new_price_idr)}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          {log.delta_idr !== null && log.delta_pct !== null ? (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-[6px] px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap num-tabular shadow-[inset_0_0_0_1px_currentColor] ${
                                isUp
                                  ? 'bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]'
                                  : isDown
                                    ? 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
                                    : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                              }`}
                            >
                              {isUp && <ArrowUpRight className="h-3 w-3" />}
                              {isDown && <ArrowDownRight className="h-3 w-3" />}
                              {formatSignedIDR(log.delta_idr)} ({isUp ? '+' : ''}
                              {formatPct(log.delta_pct)})
                            </span>
                          ) : (
                            <span className="inline-flex rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                              Harga Awal
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-[13px] text-[var(--foreground)]">
                          {log.changed_by_name}
                        </td>
                        <td className="py-3.5 px-3 text-[13px] text-[var(--muted-foreground)] max-w-xs">
                          {log.note || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
