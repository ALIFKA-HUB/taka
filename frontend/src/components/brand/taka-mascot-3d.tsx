import { lazy, Suspense, useRef, type ReactNode } from 'react';
import { TakaMascot, type TakaMood } from './taka-mascot';
import { cn } from '@/lib/utils';

const TakaStage = lazy(() =>
  import('./taka-stage').catch(() => ({
    default: ({ children }: { children: ReactNode }) => <>{children}</>,
  }))
);

export interface TakaInteraction {
  hop: () => void;
  drag: (angle: number) => void;
}

interface TakaMascot3DProps {
  mood?: TakaMood;
  size?: number;
  width?: number;
  className?: string;
  label?: string;
  trackWindowPointer?: boolean;
  onClick?: () => void;
  children?: ReactNode;
}

export function TakaMascot3D({
  mood = 'happy',
  size = 136,
  width = size,
  className,
  label = 'Ajak Taka melompat',
  trackWindowPointer = false,
  onClick,
  children,
}: TakaMascot3DProps) {
  const interaction = useRef<TakaInteraction | null>(null);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const fallback = <TakaMascot frameless mood={mood} size={size} label="" />;

  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup={onClick ? 'dialog' : undefined}
      className={cn(
        'fy-focus-ring relative grid shrink-0 cursor-pointer touch-pan-y place-items-center rounded-full bg-transparent select-none',
        className
      )}
      style={{ width, height: size }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        dragged.current = false;
      }}
      onPointerMove={event => {
        const start = press.current;
        if (start?.id !== event.pointerId) return;
        const dx = event.clientX - start.x;
        if (Math.hypot(dx, event.clientY - start.y) >= 6) dragged.current = true;
        if (dragged.current) interaction.current?.drag((dx / width) * Math.PI * 2);
      }}
      onLostPointerCapture={event => {
        if (press.current?.id !== event.pointerId) return;
        press.current = null;
        interaction.current?.drag(0);
      }}
      onClick={event => {
        if (event.detail && dragged.current) return;
        interaction.current?.hop();
        onClick?.();
      }}
    >
      <Suspense fallback={fallback}>
        <TakaStage
          key={trackWindowPointer ? 'window' : 'local'}
          mood={mood}
          trackWindowPointer={trackWindowPointer}
          interaction={interaction}
        >
          {fallback}
        </TakaStage>
      </Suspense>
      {children}
    </button>
  );
}
