import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MarginStatusBadge } from '@/components/ui/margin-status-badge';
import { SegmentedMeter } from '@/components/ui/segmented-meter';
import { formatIDR, formatInt, formatPct } from '@/lib/format';
import type { MarginStatus } from '@/types/api';

export interface RecipeLiveSummary {
  ingAPIDR: number;
  ingEPIDR: number;
  yieldPenaltyIDR: number;
  packaging: number;
  overhead: number;
  targetPct: number;
  hppTotal: number;
  marginIDR: number;
  marginPct: number;
  status: MarginStatus;
  bep: number | null;
  idealPrice: number;
  hppBarPct: number;
}

interface RecipeCostSummaryProps {
  calc: RecipeLiveSummary;
  isSubmitting: boolean;
  onApplyIdealPrice: (price: number) => void;
}

export function RecipeCostSummary({
  calc,
  isSubmitting,
  onApplyIdealPrice,
}: RecipeCostSummaryProps) {
  return (
    <Card className="lg:col-span-4 lg:sticky lg:top-[88px]">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Ringkasan HPP Riil</CardTitle>
          <MarginStatusBadge status={calc.status} />
        </div>
        <CardDescription>Pratinjau langsung pasca normalisasi yield loss.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-[13.5px] num-tabular">
        <div className="fy-swirl !rounded-[16px] p-4 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] text-[#b9d4c3]">Total HPP Riil</span>
            <span className="text-[28px] font-semibold leading-none tracking-[-0.035em] text-[#eef6f1]">
              {formatIDR(calc.hppTotal)}
            </span>
          </div>
          <div className="flex justify-between text-[12.5px] text-[#b9d4c3] pt-2 border-t border-[#eef6f1]/15">
            <span>Laba Kotor / Porsi</span>
            <span className="font-semibold text-[#b9e6cb]">
              {formatIDR(calc.marginIDR)} ({formatPct(calc.marginPct)})
            </span>
          </div>
          <div className="flex justify-between text-[12.5px] text-[#b9d4c3]">
            <span>BEP Bulanan Menu Ini</span>
            <span className="font-medium text-[#eef6f1]">
              {calc.bep !== null ? `${formatInt(calc.bep)} porsi` : '∞ (Rugi)'}
            </span>
          </div>
        </div>

        <div className="space-y-2 text-[13px]">
          <div className="flex justify-between text-[var(--muted-foreground)]">
            <span>Bahan Baku (Berat Beli AP)</span>
            <span>{formatIDR(calc.ingAPIDR)}</span>
          </div>
          <div className="flex justify-between text-[var(--fy-amber)] font-medium">
            <span>+ Penalti Susut Masak</span>
            <span>+{formatIDR(calc.yieldPenaltyIDR)}</span>
          </div>
          <div className="flex justify-between text-[var(--foreground)] font-medium border-t border-dashed border-[var(--border)] pt-2">
            <span>Subtotal Bahan Efektif (EP)</span>
            <span>{formatIDR(calc.ingEPIDR)}</span>
          </div>
          <div className="flex justify-between text-[var(--muted-foreground)]">
            <span>Kemasan / Porsi</span>
            <span>{formatIDR(calc.packaging)}</span>
          </div>
          <div className="flex justify-between text-[var(--muted-foreground)]">
            <span>Overhead / Porsi</span>
            <span>{formatIDR(calc.overhead)}</span>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[12px] font-medium text-[var(--muted-foreground)] mb-1.5">
            <span>
              HPP{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {formatPct(calc.hppBarPct)}
              </strong>
            </span>
            <span>
              Laba{' '}
              <strong className="font-semibold text-[var(--fy-accent-ink)]">
                {formatPct(Math.max(0, calc.marginPct))}
              </strong>
            </span>
          </div>
          <SegmentedMeter
            segments={[
              {
                count: Math.round(calc.hppBarPct),
                colorClass: 'bg-gradient-to-r from-[#1d7347] to-[#0d3521]',
                label: 'HPP',
              },
              {
                count: Math.max(0, Math.round(100 - calc.hppBarPct)),
                hatched: true,
                label: 'Laba',
              },
            ]}
          />
        </div>

        {calc.marginPct < calc.targetPct && calc.hppTotal > 0 && (
          <div className="rounded-[16px] bg-[var(--fy-100)] p-3.5 text-[12.5px] space-y-2">
            <p className="font-medium text-[var(--fy-accent-ink)]">
              Saran Harga Ideal (Target {formatPct(calc.targetPct)}, Ceiling Rp500)
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[18px] font-semibold text-[var(--foreground)]">
                {formatIDR(calc.idealPrice)}
              </span>
              <Button variant="chip" onClick={() => onApplyIdealPrice(calc.idealPrice)}>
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
  );
}
