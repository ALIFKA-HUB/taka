import { motion, useReducedMotion } from 'motion/react';
import takaAlertImg from '@/assets/mascot/taka-alert.jpg';
import takaHappyImg from '@/assets/mascot/taka-happy.jpg';
import takaPanicImg from '@/assets/mascot/taka-panic.jpg';
import takaThinkingImg from '@/assets/mascot/taka-thinking.jpg';
import { cn } from '@/lib/utils';

export type TakaMood = 'happy' | 'calm' | 'thinking' | 'alert' | 'panic';

const MOOD_IMAGES: Record<TakaMood, string> = {
  happy: takaHappyImg,
  calm: takaHappyImg,
  thinking: takaThinkingImg,
  alert: takaAlertImg,
  panic: takaPanicImg,
};

interface TakaLogoMarkProps {
  className?: string;
  size?: number;
  onDark?: boolean;
}

/**
 * Minimal geometric-botanical emblem for Taka:
 * a rounded container framing a balanced seed-leaf scale.
 */
export function TakaLogoMark({ className, size = 34, onDark = false }: TakaLogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={cn(
        'shrink-0',
        onDark ? 'text-[#eef6f1]' : 'text-[#1d7347] dark:text-[#7daa8d]',
        className
      )}
    >
      <rect
        x="3.5"
        y="3.5"
        width="29"
        height="29"
        rx="9.5"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <path d="M10.5 14.5h15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M11 14.5c0 4.2 3.1 7 7 7s7-2.8 7-7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M18 10.5v15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 11.5c1.5-2.6 4-3.3 5.2-2.6-.5 1.8-2.2 3.1-5.2 2.6Z" fill="currentColor" />
    </svg>
  );
}

interface TakaMascotProps {
  mood?: TakaMood;
  size?: number;
  className?: string;
  label?: string;
  onDark?: boolean;
}

/**
 * Soft Tactile Studio 3D mascot for Taka (Nano Banana 3), switching seamlessly across
 * happy, thinking, alert, and panic expressions in sync with live workspace margin health.
 */
export function TakaMascot({
  mood = 'happy',
  size = 48,
  className,
  label = 'Maskot Taka',
  onDark = false,
}: TakaMascotProps) {
  const prefersReduced = useReducedMotion();
  const src = MOOD_IMAGES[mood];

  const ringClass = onDark
    ? 'ring-[1.5px] ring-[#b9e6cb]/45 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.55)]'
    : mood === 'panic'
      ? 'ring-[1.5px] ring-[var(--fy-rose)]/65 shadow-[0_6px_16px_-8px_rgb(194_59_59/0.35)]'
      : mood === 'alert'
        ? 'ring-[1.5px] ring-[var(--fy-amber)]/65 shadow-[0_6px_16px_-8px_rgb(176_109_10/0.3)]'
        : 'ring-[1.5px] ring-[#1d7347]/20 dark:ring-[#7daa8d]/35 shadow-[0_6px_16px_-8px_rgb(19_26_21/0.18)]';

  return (
    <motion.div
      style={{ width: size, height: size }}
      animate={!prefersReduced && mood === 'thinking' ? { rotate: [-3, 3, -3] } : { rotate: 0 }}
      transition={
        !prefersReduced && mood === 'thinking'
          ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
      }
      className={cn(
        'relative shrink-0 overflow-hidden rounded-[28%] bg-[#e6efe9] select-none',
        ringClass,
        className
      )}
    >
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        draggable={false}
        className="h-full w-full object-cover scale-[1.18] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      />
    </motion.div>
  );
}
