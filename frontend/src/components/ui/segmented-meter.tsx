import { cn } from '@/lib/utils';

export interface MeterSegment {
  count: number;
  colorClass?: string;
  hatched?: boolean;
  label: string;
}

/**
 * Pill capacity meter inspired by the taste canvas Application piece:
 * pairs rounded forest-gradient pills with diagonal hatched segments inside a recessed well.
 */
export function SegmentedMeter({
  segments,
  className,
}: {
  segments: MeterSegment[];
  ticks?: number;
  className?: string;
}) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.count), 0);

  return (
    <div
      className={cn(
        'flex items-center gap-1 h-[18px] rounded-full p-[2px] bg-[var(--muted)] overflow-hidden',
        className
      )}
      role="img"
      aria-label={segments.map(s => `${s.count} ${s.label}`).join(', ')}
    >
      {total <= 0 ? (
        <span className="flex-1 h-full rounded-full fy-hatch" />
      ) : (
        segments
          .filter(seg => seg.count > 0)
          .map((seg, idx) => {
            const pct = (seg.count / total) * 100;
            return (
              <span
                key={`${seg.label}-${idx}`}
                style={{ width: `${pct}%` }}
                className={cn(
                  'h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                  seg.hatched ? 'fy-hatch' : (seg.colorClass ?? 'bg-[#1d7347]')
                )}
              />
            );
          })
      )}
    </div>
  );
}
