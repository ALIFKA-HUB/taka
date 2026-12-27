import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'chip' | 'ghost' | 'destructive';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'fy-btn-primary fy-focus-ring',
  secondary: 'bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--fy-100)] fy-focus-ring',
  outline: 'fy-btn-outline fy-focus-ring',
  chip: 'fy-btn-outline fy-focus-ring',
  ghost:
    'bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] fy-focus-ring',
  destructive: 'bg-[var(--fy-stop)] text-[#f1f8f3] hover:brightness-95 fy-focus-ring',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13px] gap-1.5',
  md: 'h-11 px-5 text-[14.5px] gap-2',
  lg: 'h-12 px-5 text-[15px] gap-2',
};

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap cursor-pointer',
        'transition-[color,background-color,box-shadow,transform,filter] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]',
        'active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
        variantClasses[variant],
        variant === 'chip' ? 'h-9 px-3.5 text-[13.5px] gap-1.5' : sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}
