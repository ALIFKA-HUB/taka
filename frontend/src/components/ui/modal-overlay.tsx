import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { X } from 'lucide-react';
import { useDialogFocus } from '@/hooks/use-dialog-focus';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  variant?: 'dialog' | 'sheet';
}

/** Accessible Motion-animated Dialog / Right Sheet with focus trap and focus restoration. */
export function ModalOverlay({
  open,
  onClose,
  title,
  description,
  children,
  variant = 'dialog',
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useDialogFocus(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const isSheet = variant === 'sheet';

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-50 flex bg-[#0a0e0b]/45 backdrop-blur-[2px]"
          onClick={e => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <m.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            tabIndex={-1}
            initial={isSheet ? { x: 36, opacity: 0 } : { y: 14, opacity: 0 }}
            animate={isSheet ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
            exit={isSheet ? { x: 24, opacity: 0 } : { y: 10, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'bg-[var(--card)] text-[var(--foreground)] shadow-[var(--shadow-overlay)] flex flex-col max-h-[100dvh] overflow-y-auto outline-none',
              isSheet
                ? 'ml-auto h-full w-full max-w-lg rounded-l-[26px]'
                : 'm-auto w-[92vw] max-w-lg rounded-[20px]'
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-6 py-5 sticky top-0 bg-[var(--card)]/95 backdrop-blur-xs z-10">
              <div>
                <h2
                  id={titleId}
                  className="font-heading text-[20px] font-semibold tracking-[-0.025em] text-[var(--foreground)] leading-snug"
                >
                  {title}
                </h2>
                {description && (
                  <p
                    id={descriptionId}
                    className="text-[13px] text-[var(--muted-foreground)] mt-1 leading-relaxed"
                  >
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--foreground)] transition-colors cursor-pointer fy-focus-ring"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 flex-1">{children}</div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
