import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type CardVariant = 'default' | 'hero' | 'swirl';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  lift?: boolean;
}

const variantClasses: Record<CardVariant, string> = {
  default: 'fy-card',
  hero: 'fy-hero',
  swirl: 'fy-swirl',
};

export function Card({ className, variant = 'default', lift = false, ...props }: CardProps) {
  return (
    <div className={cn(variantClasses[variant], lift && 'fy-card-lift', className)} {...props} />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 pt-5 pb-3', className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        'font-heading text-[18px] font-medium leading-[1.45] tracking-[-0.02em] text-[var(--foreground)]',
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        'text-[13px] font-normal leading-[1.45] text-[var(--muted-foreground)] mt-0.5',
        className
      )}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 pb-5', className)} {...props} />;
}
