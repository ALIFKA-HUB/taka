import { useId } from 'react';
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
  frameless?: boolean;
}

// Trace the silhouettes in the 384px studio renders so the loading pose has no tile.
const SCALE_OUTLINE = {
  happy:
    'M104 75H280Q290 82 280 88H272L274 103C302 111 302 140 285 159C257 151 242 118 268 103L266 88H118L116 103C143 117 126 152 99 159C80 140 84 111 110 103L112 88H104Q93 82 104 75Z',
  thinking:
    'M104 66L281 85Q290 92 280 98L272 97L273 112C300 119 303 150 284 168C258 159 241 129 267 112L266 96L118 80L116 95C143 109 126 142 100 151C82 132 84 104 110 95L112 80L104 79Q94 72 104 66Z',
  alert:
    'M103 88L279 62Q290 67 281 76L272 77L274 92C301 102 302 128 285 148C259 140 242 108 268 92L266 78L119 99L116 115C142 130 126 161 99 171C80 151 85 123 110 115L112 100L104 101Q94 96 103 88Z',
  panic:
    'M103 92L278 59Q290 65 280 72L272 74L274 89C301 99 302 126 285 145C259 137 242 105 268 89L266 75L118 102L116 117C142 132 126 164 99 173C80 154 85 125 110 117L112 103L104 105Q94 100 103 92Z',
};

const IDLE = {
  happy: { rotate: [0, 2, 0], duration: 3.6 },
  calm: { rotate: [0, 0, 0], duration: 4.8 },
  thinking: { rotate: [-4, 4, -4], duration: 2.4 },
  alert: { rotate: [0, -4, 2, 0, 0], duration: 2.2 },
  panic: { rotate: [0, -5, 4, -3, 2, 0, 0], duration: 1.15 },
};

export function TakaMascot({
  mood = 'happy',
  size = 48,
  className,
  label = 'Maskot Taka',
  onDark = false,
  frameless = false,
}: TakaMascotProps) {
  const prefersReduced = useReducedMotion();
  const clipId = useId();
  const src = MOOD_IMAGES[mood];
  const { rotate, duration } = IDLE[mood];

  const ringClass = onDark
    ? 'ring-[1.5px] ring-[#b9e6cb]/45 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.55)]'
    : mood === 'panic'
      ? 'ring-[1.5px] ring-[var(--fy-rose)]/65 shadow-[0_6px_16px_-8px_rgb(194_59_59/0.35)]'
      : mood === 'alert'
        ? 'ring-[1.5px] ring-[var(--fy-amber)]/65 shadow-[0_6px_16px_-8px_rgb(176_109_10/0.3)]'
        : 'ring-[1.5px] ring-[#1d7347]/20 dark:ring-[#7daa8d]/35 shadow-[0_6px_16px_-8px_rgb(19_26_21/0.18)]';

  return (
    <motion.span
      style={{ width: size, height: size }}
      animate={
        prefersReduced
          ? { y: 0, rotate: 0, scale: 1 }
          : { y: [0, -size * 0.035, 0], rotate, scale: [1, 1.025, 1] }
      }
      transition={
        prefersReduced ? { duration: 0 } : { duration, repeat: Infinity, ease: 'easeInOut' }
      }
      className={cn('relative block shrink-0 select-none', className)}
    >
      {frameless && (
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <clipPath id={clipId} clipPathUnits="objectBoundingBox" transform="scale(0.00260417)">
            <path d="M185 123L184 71Q184 64 192 64Q201 64 199 73L200 123C250 147 317 265 243 306Q255 331 229 327Q212 328 210 316H174Q170 331 143 327Q132 326 141 307C67 265 134 147 185 123Z" />
            <path d={SCALE_OUTLINE[mood === 'calm' ? 'happy' : mood]} />
          </clipPath>
        </svg>
      )}
      <motion.span
        tabIndex={frameless ? undefined : -1}
        whileHover={prefersReduced || frameless ? undefined : { scale: 1.1, rotate: -6 }}
        whileTap={prefersReduced || frameless ? undefined : { scaleX: 1.06, scaleY: 0.86 }}
        transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        className={cn(
          'block size-full',
          !frameless && 'overflow-hidden rounded-[28%] bg-[#e6efe9]',
          !frameless && ringClass
        )}
      >
        <img
          src={src}
          alt={label}
          width={size}
          height={size}
          draggable={false}
          style={frameless ? { clipPath: `url(#${clipId})` } : undefined}
          className={cn('size-full object-cover', frameless ? 'scale-[1.24]' : 'scale-[1.18]')}
        />
      </motion.span>
    </motion.span>
  );
}
