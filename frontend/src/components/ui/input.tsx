import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const fieldBaseClasses =
  'flex h-11 w-full rounded-[14px] border-[1.5px] border-[var(--border)] bg-[var(--muted)] px-3.5 py-2 text-[14.5px] text-[var(--foreground)] ' +
  'placeholder:text-[var(--fy-faint)] transition-[border-color,box-shadow,background-color] duration-150 ' +
  'hover:border-[var(--fy-hatch)] focus-visible:outline-none focus-visible:border-[#43865f] focus-visible:shadow-[0_0_0_3px_rgb(67_134_95/0.2)] ' +
  'disabled:cursor-not-allowed disabled:opacity-55';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(fieldBaseClasses, className)} {...props} />;
  }
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(fieldBaseClasses, 'cursor-pointer pr-8', className)}
        {...props}
      />
    );
  }
);

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('fy-skeleton rounded-[20px]', className)} />;
}
