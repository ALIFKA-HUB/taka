import { useId, useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { AnimatedNumber } from '@/components/ui/animated-number';
import { useTheme } from '@/hooks/use-theme';

interface SemiRingGaugeProps {
  healthyCount: number;
  warningCount: number;
  criticalCount: number;
  subtitle?: string;
}

/**
 * Semi-ring catalog health gauge with synchronized clockwise SVG arc sweep
 * and tabular percentage roll when scrolled into view.
 */
export function SemiRingGauge({
  healthyCount,
  warningCount,
  criticalCount,
  subtitle = 'Menu Sehat',
}: SemiRingGaugeProps) {
  const patternId = useId().replace(/:/g, '');
  const { isDark } = useTheme();
  const prefersReduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(wrapRef, { once: true, amount: 0.3 });

  const total = healthyCount + warningCount + criticalCount;
  const healthyPct = total > 0 ? Math.round((healthyCount / total) * 100) : 0;
  const warningPct = total > 0 ? Math.round((warningCount / total) * 100) : 0;
  const criticalPct = total > 0 ? Math.max(0, 100 - healthyPct - warningPct) : 100;

  const warningColor = isDark ? '#7daa8d' : '#0d3521';
  const trackColor = isDark ? '#111712' : '#f5f6f5';
  const hatchBg = isDark ? '#172019' : '#fdfdfc';
  const hatchStroke = isDark ? '#5f6d65' : '#8d9a92';

  const shouldDraw = prefersReduced || inView;

  return (
    <div ref={wrapRef} className="flex flex-col items-center">
      <div className="relative mt-2 w-full max-w-[240px]">
        <svg viewBox="0 0 260 142" className="w-full overflow-visible" aria-hidden="true">
          <defs>
            <pattern id={patternId} patternUnits="userSpaceOnUse" width="8" height="8">
              <rect width="8" height="8" fill={hatchBg} />
              <path d="M-2 2l4-4M0 8l8-8M6 10l4-4" stroke={hatchStroke} strokeWidth="2" />
            </pattern>
          </defs>
          {/* Quiet recessed base track */}
          <path
            d="M32 120a98 98 0 0 1 196 0"
            pathLength={100}
            fill="none"
            stroke={trackColor}
            strokeWidth={44}
            strokeLinecap="round"
          />
          {/* Kritis / Rugi hatched segment */}
          {criticalPct > 0 && (
            <motion.path
              d="M32 120a98 98 0 0 1 196 0"
              pathLength={100}
              fill="none"
              stroke={`url(#${patternId})`}
              strokeWidth={44}
              strokeLinecap="round"
              strokeDashoffset={-(healthyPct + warningPct)}
              initial={prefersReduced ? false : { strokeDasharray: '0 100' }}
              animate={{ strokeDasharray: shouldDraw ? `${criticalPct} 100` : '0 100' }}
              transition={{ duration: 0.72, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
          {/* Waspada deep pine / sage segment */}
          {warningPct > 0 && (
            <motion.path
              d="M32 120a98 98 0 0 1 196 0"
              pathLength={100}
              fill="none"
              stroke={warningColor}
              strokeWidth={44}
              strokeLinecap="round"
              strokeDashoffset={-healthyPct}
              initial={prefersReduced ? false : { strokeDasharray: '0 100' }}
              animate={{ strokeDasharray: shouldDraw ? `${warningPct} 100` : '0 100' }}
              transition={{ duration: 0.78, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
          {/* Sehat forest segment */}
          {healthyPct > 0 && (
            <motion.path
              d="M32 120a98 98 0 0 1 196 0"
              pathLength={100}
              fill="none"
              stroke="#1d7347"
              strokeWidth={44}
              strokeLinecap="round"
              strokeDashoffset={0}
              initial={prefersReduced ? false : { strokeDasharray: '0 100' }}
              animate={{ strokeDasharray: shouldDraw ? `${healthyPct} 100` : '0 100' }}
              transition={{ duration: 0.85, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </svg>

        <div className="absolute inset-x-0 bottom-0.5 grid justify-items-center">
          <span className="text-[42px] font-semibold leading-none tracking-[-0.05em] text-[var(--foreground)] num-tabular">
            <AnimatedNumber
              value={healthyPct}
              formatter={n => `${Math.round(n)}%`}
              duration={0.82}
              delay={0.08}
            />
          </span>
          <span className="mt-1 text-[13px] text-[var(--muted-foreground)]">{subtitle}</span>
        </div>
      </div>

      <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[12.5px] text-[var(--muted-foreground)] num-tabular">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-full bg-[#1d7347] shrink-0" />
          Sehat ({healthyCount})
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span
            className="h-3.5 w-3.5 rounded-full shrink-0"
            style={{ backgroundColor: warningColor }}
          />
          Waspada ({warningCount})
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-full fy-hatch shrink-0" />
          Kritis/Rugi ({criticalCount})
        </li>
      </ul>
    </div>
  );
}
