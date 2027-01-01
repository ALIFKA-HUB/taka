import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { formatIDR, formatPct } from '@/lib/format';
import type { MarginStatus } from '@/types/api';

export interface PillBarItem {
  id: number;
  label: string;
  shortLabel: string;
  valuePct: number;
  hppIDR: number;
  sellingPriceIDR: number;
  status: MarginStatus;
}

interface PillBarChartProps {
  items: PillBarItem[];
  onSelect?: (item: PillBarItem) => void;
}

/**
 * Interactive rounded pill-bar analytics chart with signature staggered GPU pill rise
 * (translateY 104% -> 0% inside overflow-hidden slots) and smooth floating stem tooltip.
 */
export function PillBarChart({ items, onSelect }: PillBarChartProps) {
  const prefersReduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);
  const [tipReady, setTipReady] = useState(Boolean(prefersReduced));

  const defaultIdx = useMemo(() => {
    const healthyIdx = items.findIndex(it => it.status === 'SEHAT');
    return healthyIdx >= 0 ? healthyIdx : 0;
  }, [items]);

  const activeIdx = selectedIdx ?? defaultIdx;
  const clampedIdx = items.length > 0 ? Math.min(activeIdx, items.length - 1) : 0;

  const { maxVal, peakIdx } = useMemo(() => {
    if (items.length === 0) return { maxVal: 60, peakIdx: -1 };
    let peak = 0;
    let max = 40;
    items.forEach((it, idx) => {
      if (it.valuePct > (items[peak]?.valuePct ?? -Infinity)) peak = idx;
      if (it.valuePct > max) max = it.valuePct;
    });
    return { maxVal: Math.max(50, Math.ceil(max / 10) * 10), peakIdx: peak };
  }, [items]);

  const positionTooltip = useCallback((idx: number) => {
    const wrap = wrapRef.current;
    const tip = tipRef.current;
    const btn = btnRefs.current[idx];
    if (!wrap || !tip || !btn) return;
    const wr = wrap.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const rawX = br.left + br.width / 2 - wr.left - tip.offsetWidth / 2;
    const clampedX = Math.max(4, Math.min(wr.width - tip.offsetWidth - 4, rawX));
    const y = br.top - wr.top - tip.offsetHeight - 12;
    setTipPos({ x: Math.round(clampedX), y: Math.round(Math.max(0, y)) });
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => positionTooltip(clampedIdx));
    const wrap = wrapRef.current;
    if (!wrap) return () => window.cancelAnimationFrame(raf);
    const ro = new ResizeObserver(() => positionTooltip(clampedIdx));
    ro.observe(wrap);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [clampedIdx, items, positionTooltip]);

  useEffect(() => {
    if (prefersReduced) {
      setTipReady(true);
      return;
    }
    const t = window.setTimeout(() => setTipReady(true), 360);
    return () => window.clearTimeout(t);
  }, [prefersReduced]);

  if (items.length === 0) return null;

  const activeItem = items[clampedIdx];

  return (
    <div className="space-y-3">
      <div ref={wrapRef} className="relative pt-2">
        {/* Floating dynamic stem tooltip */}
        <div
          ref={tipRef}
          aria-hidden="true"
          style={
            tipPos
              ? {
                  transform: `translate(${tipPos.x}px, ${tipPos.y}px) scale(${tipReady ? 1 : 0.92})`,
                  opacity: tipReady ? 1 : 0,
                }
              : { opacity: 0 }
          }
          className="pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-[7px] bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] shadow-[0_0_0_1px_var(--border),0_6px_16px_-8px_rgb(19_26_21/0.35)] transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] num-tabular"
        >
          {formatPct(activeItem.valuePct)}
          <span className="absolute left-1/2 top-full h-2.5 w-px -translate-x-1/2 bg-[var(--fy-hatch)]" />
        </div>

        <ol
          className="grid gap-3 pt-8 h-[198px]"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((item, idx) => {
            const isSelected = idx === clampedIdx;
            const isLoss = item.valuePct <= 0;
            const isBelowHealthy = item.status !== 'SEHAT';
            const heightPct = isLoss
              ? 18
              : Math.max(20, Math.min(100, Math.round((item.valuePct / maxVal) * 100)));

            let fillClass = 'bg-[#1d7347]';
            if (isLoss) {
              fillClass = 'bg-[var(--fy-rose)]/85 ring-2 ring-inset ring-[var(--fy-rose)]';
            } else if (isBelowHealthy) {
              fillClass = 'fy-hatch';
            } else if (isSelected) {
              fillClass = 'bg-[#7daa8d]';
            } else if (idx === peakIdx) {
              fillClass = 'bg-[#0d3521] dark:bg-[#43865f]';
            }

            return (
              <li key={item.id} className="grid grid-rows-[1fr_auto] gap-2.5 min-w-0">
                <button
                  ref={el => {
                    btnRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${item.label}: margin ${formatPct(item.valuePct)}${isLoss ? ' (Rugi)' : ''}`}
                  style={{ height: `${heightPct}%` }}
                  onPointerEnter={() => setSelectedIdx(idx)}
                  onFocus={() => setSelectedIdx(idx)}
                  onClick={() => {
                    setSelectedIdx(idx);
                    onSelect?.(item);
                  }}
                  className="relative self-end mx-auto w-full max-w-[76px] min-h-[28px] rounded-full overflow-hidden cursor-pointer fy-focus-ring"
                >
                  <m.span
                    initial={prefersReduced ? false : { y: '104%' }}
                    animate={{ y: '0%' }}
                    transition={{
                      duration: 0.82,
                      delay: 0.14 + idx * 0.07,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`grid place-items-center h-full w-full rounded-full transition-[filter,background-color] duration-150 hover:brightness-105 ${fillClass}`}
                  >
                    {isLoss && (
                      <span className="text-[10px] font-semibold tracking-wider uppercase text-[#f1f8f3] dark:text-[#170909]">
                        Rugi
                      </span>
                    )}
                  </m.span>
                </button>
                <m.span
                  initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.38,
                    delay: 0.24 + idx * 0.05,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  title={item.label}
                  className={`text-center text-[12px] truncate transition-colors ${
                    isSelected
                      ? 'font-semibold text-[var(--foreground)]'
                      : isLoss
                        ? 'font-medium text-[var(--fy-rose)]'
                        : 'font-normal text-[var(--fy-faint)]'
                  }`}
                >
                  {item.shortLabel}
                </m.span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Selected bar contextual footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--muted)] px-3.5 py-2.5 text-[12.5px] num-tabular">
        <span className="font-medium text-[var(--foreground)] truncate">{activeItem.label}</span>
        <span className="text-[var(--muted-foreground)] shrink-0">
          HPP{' '}
          <strong className="font-semibold text-[var(--foreground)]">
            {formatIDR(activeItem.hppIDR)}
          </strong>{' '}
          · Jual {formatIDR(activeItem.sellingPriceIDR)}
        </span>
      </div>
    </div>
  );
}
