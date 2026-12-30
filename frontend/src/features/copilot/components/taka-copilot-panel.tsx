import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Loader2, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import type { TakaMood } from '@/components/brand/taka-mascot';
import { TakaMascot3D } from '@/components/brand/taka-mascot-3d';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { askTakaCopilot } from '@/features/copilot/api/copilot-api';
import { ApiError } from '@/lib/api-client';
import type { CopilotResponse } from '@/types/api';

const OWNER_PROMPTS = [
  'Simulasi ayam naik 25% dan cabai +80%',
  'Menu mana yang paling rawan rugi?',
  'Bahan apa yang paling sensitif di katalog?',
  'Estimasi rendemen udang kupas berapa?',
];

const STAFF_PROMPTS = [
  'Takaran 10 porsi Nasi Ayam Geprek',
  'Beda berat saji dan berat mentah?',
  'Takaran 25 porsi Rice Bowl',
  'Cek HPP dan margin ayam geprek',
];

function toneBadgeClass(tone: 'positive' | 'warning' | 'danger' | 'neutral'): string {
  switch (tone) {
    case 'positive':
      return 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]';
    case 'warning':
      return 'bg-[var(--fy-amber-bg)] text-[var(--fy-amber)]';
    case 'danger':
      return 'bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]';
    default:
      return 'bg-[var(--muted)] text-[var(--foreground)]';
  }
}

interface TakaCopilotModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
}

/**
 * Botanical Bento command & AI advisor modal for Taka Copilot.
 * Grounded in real workspace PostgreSQL metrics with hybrid Gemini + local analytics fallback.
 */
export function TakaCopilotModal({ open, initialQuery = '', onClose }: TakaCopilotModalProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isOwner = user?.role === 'OWNER';

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<CopilotResponse | null>(null);
  const [lastAsked, setLastAsked] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const runPrompt = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setLoading(true);
      setLastAsked(clean);
      try {
        const res = await askTakaCopilot({
          query: clean,
          context_page: location.pathname.replace('/', '') || 'dashboard',
        });
        setResponse(res);
      } catch (err) {
        toast.error(
          err instanceof ApiError ? err.message : 'Taka Copilot gagal memproses permintaan.'
        );
      } finally {
        setLoading(false);
      }
    },
    [location.pathname]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    if (initialQuery.trim()) {
      setQuery(initialQuery.trim());
      void runPrompt(initialQuery.trim());
    } else {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, initialQuery, onClose, runPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;
    void runPrompt(query);
  };

  const mascotMood: TakaMood = loading
    ? 'thinking'
    : (response?.mood ?? (isOwner ? 'happy' : 'calm'));

  const prompts = isOwner ? OWNER_PROMPTS : STAFF_PROMPTS;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0a0e0b]/45 backdrop-blur-[2px] p-4 pt-[8vh]"
          onClick={e => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Taka Copilot"
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[640px] rounded-[24px] bg-[var(--card)] text-[var(--foreground)] shadow-[var(--shadow-overlay)] overflow-hidden"
          >
            {/* Header with live Taka Mascot */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <TakaMascot3D mood={mascotMood} size={72} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                      Taka Copilot
                    </h2>
                    <span className="rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                      {response?.source === 'gemini'
                        ? `Gemini · ${response.model ?? 'Live'}`
                        : response?.source === 'groq'
                          ? `Groq · ${response.model ?? 'Live'}`
                          : 'Hybrid AI · Data DB Aktif'}
                    </span>
                    {!isOwner && (
                      <span className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                        <ShieldCheck className="h-3 w-3" />
                        Isolasi Dapur
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] text-[var(--muted-foreground)] mt-0.5 truncate">
                    {isOwner
                      ? 'Tanya simulasi harga, audit margin, estimasi yield, atau strategi BEP.'
                      : 'Hitung takaran batch scaling porsi dan cek SOP penyajian dapur.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Taka Copilot"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--foreground)] transition-colors cursor-pointer fy-focus-ring"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Prompt input bar */}
            <form
              onSubmit={handleSubmit}
              className="p-4 border-b border-[var(--border)] bg-[var(--muted)]/55"
            >
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Sparkles className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fy-accent-ink)]" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder={
                      isOwner
                        ? 'Contoh: Simulasi ayam naik 25% dan cabai +80%'
                        : 'Contoh: Takaran 15 porsi Nasi Ayam Geprek'
                    }
                    className="h-12 w-full rounded-full border-[1.5px] border-[var(--border)] bg-[var(--card)] pl-11 pr-4 text-[14.5px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none focus-visible:border-[#43865f] focus-visible:shadow-[0_0_0_3px_rgb(67_134_95/0.2)]"
                  />
                </div>
                <Button type="submit" size="lg" disabled={loading || !query.trim()}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Tanya
                      <Send className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </form>

            {/* Body: Suggested Prompts OR Live Grounded Answer */}
            <div className="p-5 max-h-[58vh] overflow-y-auto space-y-4">
              {loading && (
                <div className="flex items-center gap-3 rounded-[16px] bg-[var(--muted)] p-4 text-[13.5px] text-[var(--muted-foreground)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--fy-accent-ink)] shrink-0" />
                  <span>
                    Taka sedang menganalisis data katalog untuk &ldquo;{lastAsked}&rdquo;...
                  </span>
                </div>
              )}

              {!loading && !response && (
                <div className="space-y-3">
                  <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                    Coba Pertanyaan Cepat
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {prompts.map(item => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setQuery(item);
                          void runPrompt(item);
                        }}
                        className="rounded-full bg-[var(--muted)] px-3.5 py-2 text-[13px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer fy-focus-ring text-left"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!loading && response && (
                <div className="space-y-4">
                  {/* Question recap */}
                  <div className="text-[12.5px] text-[var(--fy-faint)]">
                    Pertanyaan:{' '}
                    <span className="text-[var(--foreground)] font-medium">{lastAsked}</span>
                  </div>

                  {/* Grounded DB Metric Chips */}
                  {response.metrics && response.metrics.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {response.metrics.map(m => (
                        <div
                          key={m.label}
                          className={`rounded-[14px] px-3.5 py-2.5 num-tabular ${toneBadgeClass(m.tone)}`}
                        >
                          <span className="block text-[11px] opacity-80">{m.label}</span>
                          <span className="block text-[15px] font-semibold mt-0.5 truncate">
                            {m.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Main Answer */}
                  <div className="rounded-[16px] bg-[var(--muted)] p-4 space-y-2.5">
                    <p className="text-[14.5px] font-medium leading-[1.5] text-[var(--foreground)]">
                      {response.answer}
                    </p>
                    {response.bullets && response.bullets.length > 0 && (
                      <ul className="space-y-1.5 text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                        {response.bullets.map((bullet, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#1d7347] dark:bg-[#7daa8d] shrink-0" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* 1-Click Executable Actions */}
                  {response.actions && response.actions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {response.actions.map(act => (
                        <Button
                          key={act.label}
                          variant={act.type === 'simulate' ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => {
                            onClose();
                            navigate(act.path);
                          }}
                        >
                          {act.label}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* Follow-up prompt pills */}
                  {response.follow_ups && response.follow_ups.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border)] space-y-2">
                      <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                        Lanjutkan Tanya
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {response.follow_ups.map(f => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => {
                              setQuery(f);
                              void runPrompt(f);
                            }}
                            className="rounded-full bg-[var(--muted)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--muted-foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
