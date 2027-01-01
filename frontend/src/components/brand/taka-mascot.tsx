import { useId } from 'react';
import { m, useReducedMotion } from 'motion/react';
import takaAppIcon from '@/assets/brand/taka-app-icon.png';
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

interface TakaMiniIconProps {
  size?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

/**
 * Cute custom Taka mini mascot glyph (plump smiling seed-bean with twin-leaf
 * balance scale) replacing generic AI sparkle icons across buttons and badges.
 */
export function TakaMiniIcon({
  size = 16,
  className,
  'aria-hidden': ariaHidden = true,
}: TakaMiniIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden={ariaHidden}
      className={cn('shrink-0', className)}
    >
      {/* Balance beam + stem */}
      <path
        d="M12 7.2V3.3M6.8 4.2h10.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Twin cute leaf-weights */}
      <circle cx="5.9" cy="6.2" r="1.55" fill="currentColor" />
      <circle cx="18.1" cy="6.2" r="1.55" fill="currentColor" />
      {/* Plump Taka bean-drop body */}
      <path
        d="M12 7.2c-4.1 0-6.8 3.6-6.8 8.05C5.2 19.35 8.1 21.8 12 21.8s6.8-2.45 6.8-6.55C18.8 10.8 16.1 7.2 12 7.2Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Kawaii dot eyes + happy smile */}
      <circle cx="9.45" cy="14.4" r="1.25" fill="currentColor" />
      <circle cx="14.55" cy="14.4" r="1.25" fill="currentColor" />
      <path
        d="M10.1 17.25c.55.9 1.25 1.3 1.9 1.3s1.35-.4 1.9-1.3"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface TakaLogoMarkProps {
  className?: string;
  size?: number;
  onDark?: boolean;
}

/**
 * Soft Tactile Studio squircle app icon for Taka:
 * centered deep-pine squircle housing the balanced seed-leaf mascot.
 */
export function TakaLogoMark({ className, size = 34, onDark = false }: TakaLogoMarkProps) {
  return (
    <img
      src={takaAppIcon}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className={cn(
        'shrink-0 select-none rounded-[22%] object-contain',
        onDark
          ? 'ring-1 ring-white/20 shadow-[0_8px_18px_-8px_rgb(0_0_0/0.55)]'
          : 'shadow-[0_6px_14px_-8px_rgb(4_41_26/0.45)] dark:ring-1 dark:ring-white/15',
        className
      )}
    />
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

function getMascotRingClass(mood: TakaMood, onDark: boolean): string {
  if (onDark) return 'ring-[1.5px] ring-[#b9e6cb]/45 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.55)]';
  if (mood === 'panic')
    return 'ring-[1.5px] ring-[var(--fy-rose)]/65 shadow-[0_6px_16px_-8px_rgb(194_59_59/0.35)]';
  if (mood === 'alert')
    return 'ring-[1.5px] ring-[var(--fy-amber)]/65 shadow-[0_6px_16px_-8px_rgb(176_109_10/0.3)]';
  return 'ring-[1.5px] ring-[#1d7347]/20 dark:ring-[#7daa8d]/35 shadow-[0_6px_16px_-8px_rgb(19_26_21/0.18)]';
}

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
  const outlinePath = SCALE_OUTLINE[mood === 'calm' ? 'happy' : mood];
  const interactive = !prefersReduced && !frameless;
  const frameClass = frameless
    ? undefined
    : cn(
        'overflow-hidden rounded-[28%]',
        onDark ? 'bg-[#0d3521]' : 'bg-[#e6efe9] dark:bg-[#102b1d]',
        getMascotRingClass(mood, onDark)
      );

  return (
    <m.span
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
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <clipPath id={clipId} clipPathUnits="objectBoundingBox" transform="scale(0.00260417)">
          <path d="M185 123L184 71Q184 64 192 64Q201 64 199 73L200 123C250 147 317 265 243 306Q255 331 229 327Q212 328 210 316H174Q170 331 143 327Q132 326 141 307C67 265 134 147 185 123Z" />
          <path d={outlinePath} />
        </clipPath>
      </svg>
      <m.span
        tabIndex={frameless ? undefined : -1}
        whileHover={interactive ? { scale: 1.1, rotate: -6 } : undefined}
        whileTap={interactive ? { scaleX: 1.06, scaleY: 0.86 } : undefined}
        transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        className={cn('block size-full', frameClass)}
      >
        <img
          src={src}
          alt={label}
          width={size}
          height={size}
          draggable={false}
          style={{ clipPath: `url(#${clipId})` }}
          className={cn('size-full object-cover', frameless ? 'scale-[1.24]' : 'scale-[1.18]')}
        />
      </m.span>
    </m.span>
  );
}
