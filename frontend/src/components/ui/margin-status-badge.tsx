import { AlertOctagon, AlertTriangle, CheckCircle2, TrendingDown } from 'lucide-react';
import type { MarginStatus } from '@/types/api';
import { cn } from '@/lib/utils';

const STATUS_META: Record<
  MarginStatus,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  SEHAT: {
    label: 'Sehat',
    classes: 'text-[var(--fy-accent-ink)] bg-[var(--fy-100)]',
    Icon: CheckCircle2,
  },
  WASPADA: {
    label: 'Waspada',
    classes: 'text-[var(--fy-amber)] bg-[var(--fy-amber-bg)]',
    Icon: AlertTriangle,
  },
  KRITIS: {
    label: 'Kritis',
    classes: 'text-[var(--fy-rose)] bg-[var(--fy-rose-bg)]',
    Icon: TrendingDown,
  },
  RUGI: {
    label: 'Rugi',
    classes: 'text-[var(--fy-rose)] bg-[var(--fy-rose-bg)] font-semibold',
    Icon: AlertOctagon,
  },
};

/** 6px-radius inset-stroke semantic status badge calibrated to DESIGN.md light & dark tokens. */
export function MarginStatusBadge({
  status,
  compact = false,
  className,
}: {
  status: MarginStatus;
  compact?: boolean;
  className?: string;
}) {
  const { label, classes, Icon } = STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[6px] font-medium num-tabular whitespace-nowrap shadow-[inset_0_0_0_1px_currentColor]',
        compact ? 'px-2 py-0.5 text-[11px] leading-4' : 'px-2.5 py-0.5 text-[11px] leading-4',
        classes,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" strokeWidth={2} />
      {label}
    </span>
  );
}
