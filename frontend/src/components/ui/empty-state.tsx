import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { TakaMascot, type TakaMood } from '@/components/brand/taka-mascot';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  mascotMood?: TakaMood;
}

/** Calm centered empty state featuring Taka's botanical mascot or soft icon badge. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  mascotMood = 'calm',
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="relative mb-3.5 flex items-center justify-center">
        <TakaMascot mood={mascotMood} size={56} label={title} />
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-2 grid h-6 w-6 place-items-center rounded-full bg-[var(--fy-100)] text-[var(--fy-accent-ink)] shadow-[0_0_0_2px_var(--card)]"
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={2} />
        </span>
      </div>
      <h3 className="font-heading text-[16.5px] font-medium tracking-[-0.015em] text-[var(--foreground)]">
        {title}
      </h3>
      <p className="text-[13.5px] text-[var(--muted-foreground)] mt-1 max-w-md leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
