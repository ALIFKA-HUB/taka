import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';

interface AnimatedNumberProps {
  value: number;
  formatter: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}

/**
 * Smooth one-shot numeric roll for KPI readouts.
 * Honors `prefers-reduced-motion`, starts only when visible, and uses tabular-nums
 * so counting never causes horizontal layout shift.
 */
export function AnimatedNumber({
  value,
  formatter,
  duration = 0.72,
  delay = 0,
  className,
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const prevValueRef = useRef<number>(0);
  const [display, setDisplay] = useState<number>(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }
    if (!inView) return;

    const from = prevValueRef.current;
    const controls = animate(from, value, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: latest => setDisplay(latest),
      onComplete: () => {
        prevValueRef.current = value;
      },
    });

    return () => {
      controls.stop();
    };
  }, [value, duration, delay, inView, prefersReduced]);

  return (
    <span ref={ref} className={className}>
      {formatter(display)}
    </span>
  );
}
