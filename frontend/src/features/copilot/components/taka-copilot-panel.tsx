import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  CheckCircle2,
  History,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { TakaMood } from '@/components/brand/taka-mascot';
import { TakaMascot3D } from '@/components/brand/taka-mascot-3d';
import { Button } from '@/components/ui/button';
import { updateWorkspaceSettingsRequest } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { askTakaCopilot } from '@/features/copilot/api/copilot-api';
import { createIngredient, updateIngredient } from '@/features/ingredients/api/ingredients-api';
import { patchRecipeSellingPrice } from '@/features/recipes/api/recipes-api';
import { ApiError } from '@/lib/api-client';
import { formatIDR, formatPct } from '@/lib/format';
import type {
  CopilotAction,
  CopilotHistoryMessage,
  CopilotProposedAction,
  CopilotResponse,
  PurchaseUnit,
} from '@/types/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: CopilotResponse;
  actionStatus?: 'idle' | 'done' | 'dismissed';
  actionDoneText?: string;
}

interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

const MAX_SAVED_THREADS = 12;
const MAX_MESSAGES_PER_THREAD = 30;

function getContextPrompts(
  pathname: string,
  isOwner: boolean
): { label: string; prompts: string[] } {
  if (!isOwner) {
    return {
      label: 'Mode Dapur Aman',
      prompts: [
        'Takaran 10 porsi Nasi Ayam Geprek',
        'Beda berat saji dan berat mentah?',
        'Cara pakai Mode Dapur?',
        'Cek HPP dan margin ayam geprek',
      ],
    };
  }
  if (pathname.startsWith('/ingredients')) {
    return {
      label: 'Konteks: Daftar Bahan',
      prompts: [
        'Tambah bahan Udang Segar 1 kg harga 95000',
        'Update harga Cabai Rawit Merah jadi 75000',
        'Estimasi rendemen udang kupas berapa?',
        'Bahan apa yang paling sensitif di katalog?',
      ],
    };
  }
  if (pathname.startsWith('/recipes')) {
    return {
      label: 'Konteks: Resep & Takaran',
      prompts: [
        'Naikkan harga Nasi Ayam Geprek jadi 19500',
        'Buat resep Es Teh Manis harga jual 6000 kemasan 500',
        'Menu mana yang paling rawan rugi?',
        'Cara tambah staf dapur?',
      ],
    };
  }
  if (pathname.startsWith('/simulator')) {
    return {
      label: 'Konteks: Simulasi Harga',
      prompts: [
        'Simulasi ayam naik 25% dan cabai +80%',
        'Naikkan harga Nasi Ayam Geprek jadi 24000',
        'Apa arti Opsi A dan Opsi B?',
        'Bahan apa yang paling sensitif di katalog?',
      ],
    };
  }
  return {
    label: 'Konteks: Dasbor Utama',
    prompts: [
      'Menu mana yang paling rawan rugi?',
      'Naikkan harga Nasi Ayam Geprek jadi 19500',
      'Tambah bahan Udang Segar 1 kg harga 95000',
      'Atur biaya tetap bulanan jadi 3,5 juta',
      'Cara mulai dari nol & tambah staf dapur?',
    ],
  };
}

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

function renderActionDetails(
  action: CopilotProposedAction
): Array<{ label: string; value: string }> {
  const p = action.payload;
  switch (action.type) {
    case 'create_ingredient':
      return [
        { label: 'Nama Bahan', value: String(p.name ?? '-') },
        {
          label: 'Jumlah & Satuan',
          value: `${Number(p.purchase_qty ?? 1)} ${String(p.purchase_unit ?? 'kg')}`,
        },
        { label: 'Harga Beli', value: formatIDR(Number(p.current_price_idr ?? 0)) },
        { label: 'Perkiraan Susut (Yield)', value: `${Number(p.yield_pct ?? 85)}%` },
      ];
    case 'update_ingredient_price':
      return [
        { label: 'Bahan', value: String(p.ingredient_name ?? '-') },
        { label: 'Harga Lama', value: formatIDR(Number(p.old_price_idr ?? 0)) },
        {
          label: 'Harga Baru',
          value: `${formatIDR(Number(p.new_price_idr ?? 0))}/${String(p.purchase_unit ?? 'kg')}`,
        },
      ];
    case 'update_recipe_price':
      return [
        { label: 'Menu', value: String(p.recipe_name ?? '-') },
        { label: 'Harga Lama', value: formatIDR(Number(p.old_price_idr ?? 0)) },
        { label: 'Harga Jual Baru', value: formatIDR(Number(p.selling_price_idr ?? 0)) },
        { label: 'Estimasi Untung', value: formatPct(Number(p.projected_margin_pct ?? 0)) },
      ];
    case 'update_fixed_cost':
      return [
        {
          label: 'Biaya Tetap Baru',
          value: `${formatIDR(Number(p.monthly_fixed_cost_idr ?? 0))}/bulan`,
        },
      ];
    case 'open_recipe_draft':
      return [
        { label: 'Nama Menu', value: String(p.name ?? '-') },
        { label: 'Kategori', value: String(p.category ?? 'Makanan') },
        { label: 'Harga Jual', value: formatIDR(Number(p.selling_price_idr ?? 20000)) },
        { label: 'Target Untung', value: `${Number(p.target_margin_pct ?? 30)}%` },
      ];
    default:
      return [];
  }
}

function makeThreadId(): string {
  return `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadThreads(storageKey: string): ChatThread[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_THREADS) : [];
  } catch {
    return [];
  }
}

function saveThreads(storageKey: string, threads: ChatThread[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(threads.slice(0, MAX_SAVED_THREADS)));
  } catch {
    // ignore quota errors
  }
}

interface TakaCopilotModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
}

/**
 * Embedded Action Copilot with multi-turn conversation history, saved chat threads,
 * context-aware quick prompts, 3-layer domain guardrails, and 1-click confirmed DB actions.
 */
export function TakaCopilotModal({ open, initialQuery = '', onClose }: TakaCopilotModalProps) {
  const { user, workspace, refreshSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isOwner = user?.role === 'OWNER';

  const storageKey = useMemo(
    () => `takarmargin-copilot-v2-${workspace?.id ?? 0}-${user?.id ?? 0}-${user?.role ?? 'OWNER'}`,
    [workspace?.id, user?.id, user?.role]
  );

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [executingMsgId, setExecutingMsgId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const lastInitialSentRef = useRef('');

  // Load workspace & user-scoped threads when identity changes
  useEffect(() => {
    const saved = loadThreads(storageKey);
    setThreads(saved);
    setActiveThreadId(saved[0]?.id ?? null);
  }, [storageKey]);

  const activeThread = useMemo(
    () => threads.find(t => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );
  const messages = useMemo(() => activeThread?.messages ?? [], [activeThread]);

  const latestAssistantResp = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && messages[i].response) {
        return messages[i].response;
      }
    }
    return null;
  }, [messages]);

  const updateAndPersist = useCallback(
    (updater: (prev: ChatThread[]) => ChatThread[]) => {
      setThreads(prev => {
        const next = updater(prev).slice(0, MAX_SAVED_THREADS);
        saveThreads(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  const startNewChat = useCallback(() => {
    setActiveThreadId(null);
    setHistoryOpen(false);
    setQuery('');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }, []);

  const deleteThread = useCallback(
    (id: string) => {
      updateAndPersist(prev => prev.filter(t => t.id !== id));
      if (activeThreadId === id) {
        setActiveThreadId(null);
      }
    },
    [activeThreadId, updateAndPersist]
  );

  const runPrompt = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || loading) return;

      const userMsg: ChatMessage = {
        id: `m-u-${Date.now()}`,
        role: 'user',
        text: clean,
      };

      const targetThreadId = activeThreadId ?? makeThreadId();
      const priorMessages = activeThread?.messages ?? [];
      const historyPayload: CopilotHistoryMessage[] = priorMessages.slice(-8).map(m => ({
        role: m.role,
        content: m.role === 'assistant' ? (m.response?.answer ?? m.text) : m.text,
      }));

      // Optimistically append user bubble into the active (or new) thread
      setActiveThreadId(targetThreadId);
      setHistoryOpen(false);
      setQuery('');
      setLoading(true);

      updateAndPersist(prev => {
        const existing = prev.find(t => t.id === targetThreadId);
        if (existing) {
          const updated: ChatThread = {
            ...existing,
            updatedAt: Date.now(),
            messages: [...existing.messages, userMsg].slice(-MAX_MESSAGES_PER_THREAD),
          };
          return [updated, ...prev.filter(t => t.id !== targetThreadId)];
        }
        const created: ChatThread = {
          id: targetThreadId,
          title: clean.length > 44 ? `${clean.slice(0, 44)}…` : clean,
          updatedAt: Date.now(),
          messages: [userMsg],
        };
        return [created, ...prev];
      });

      try {
        const res = await askTakaCopilot({
          query: clean,
          context_page: location.pathname.replace('/', '') || 'dashboard',
          history: historyPayload,
        });
        const assistantMsg: ChatMessage = {
          id: `m-a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          response: res,
          actionStatus: 'idle',
        };
        updateAndPersist(prev =>
          prev.map(t =>
            t.id === targetThreadId
              ? {
                  ...t,
                  updatedAt: Date.now(),
                  messages: [...t.messages, assistantMsg].slice(-MAX_MESSAGES_PER_THREAD),
                }
              : t
          )
        );
      } catch (err) {
        const errMsg =
          err instanceof ApiError ? err.message : 'Taka Copilot gagal memproses permintaan.';
        toast.error(errMsg);
        const failMsg: ChatMessage = {
          id: `m-e-${Date.now()}`,
          role: 'assistant',
          text: errMsg,
        };
        updateAndPersist(prev =>
          prev.map(t =>
            t.id === targetThreadId
              ? { ...t, updatedAt: Date.now(), messages: [...t.messages, failMsg] }
              : t
          )
        );
      } finally {
        setLoading(false);
        window.setTimeout(() => inputRef.current?.focus(), 40);
      }
    },
    [activeThread, activeThreadId, loading, location.pathname, updateAndPersist]
  );

  // Scroll smoothly to bottom whenever messages or loading state changes
  useEffect(() => {
    if (!open) return;
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, messages.length, loading]);

  useEffect(() => {
    if (!open) {
      lastInitialSentRef.current = '';
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const trimmedInit = initialQuery.trim();
    if (trimmedInit && lastInitialSentRef.current !== trimmedInit) {
      lastInitialSentRef.current = trimmedInit;
      void runPrompt(trimmedInit);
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

  const handleActionClick = (act: CopilotAction) => {
    onClose();
    if (act.type === 'open_staff_modal') {
      window.dispatchEvent(new CustomEvent('taka:open-staff-modal'));
      return;
    }
    if (act.path) navigate(act.path);
  };

  const patchMessageState = (
    msgId: string,
    patch: Pick<ChatMessage, 'actionStatus' | 'actionDoneText'>
  ) => {
    if (!activeThreadId) return;
    updateAndPersist(prev =>
      prev.map(t =>
        t.id === activeThreadId
          ? {
              ...t,
              messages: t.messages.map(m => (m.id === msgId ? { ...m, ...patch } : m)),
            }
          : t
      )
    );
  };

  const handleConfirmProposedAction = async (msgId: string, action: CopilotProposedAction) => {
    if (!isOwner) return;
    const p = action.payload;

    if (action.type === 'open_recipe_draft') {
      const params = new URLSearchParams();
      if (p.name) params.set('name', String(p.name));
      if (p.category) params.set('category', String(p.category));
      if (p.selling_price_idr) params.set('price', String(Number(p.selling_price_idr)));
      if (p.packaging_cost_idr !== undefined) {
        params.set('packaging', String(Number(p.packaging_cost_idr)));
      }
      if (p.overhead_cost_idr !== undefined) {
        params.set('overhead', String(Number(p.overhead_cost_idr)));
      }
      if (p.target_margin_pct) params.set('target', String(Number(p.target_margin_pct)));
      patchMessageState(msgId, {
        actionStatus: 'done',
        actionDoneText: `Form resep "${String(p.name ?? 'Baru')}" dibuka.`,
      });
      onClose();
      navigate(`/recipes/new?${params.toString()}`);
      return;
    }

    setExecutingMsgId(msgId);
    try {
      if (action.type === 'create_ingredient') {
        const unitRaw = String(p.purchase_unit ?? 'kg');
        const unit: PurchaseUnit = unitRaw === 'L' || unitRaw === 'pcs' ? unitRaw : 'kg';
        const created = await createIngredient({
          name: String(p.name ?? '').trim(),
          purchase_unit: unit,
          purchase_qty: Number(p.purchase_qty ?? 1),
          current_price_idr: Math.round(Number(p.current_price_idr ?? 0)),
          yield_pct: Number(p.yield_pct ?? 85),
          note: String(p.note ?? 'Ditambahkan lewat Taka Copilot'),
        });
        window.dispatchEvent(new CustomEvent('taka:data-mutated'));
        patchMessageState(msgId, {
          actionStatus: 'done',
          actionDoneText: `Bahan "${created.name}" (${formatIDR(created.current_price_idr)}/${created.purchase_unit}) tersimpan ke Daftar Bahan & Riwayat Harga!`,
        });
        toast.success(`Bahan "${created.name}" berhasil ditambahkan lewat Taka Copilot.`);
      } else if (action.type === 'update_ingredient_price') {
        const ingId = Number(p.ingredient_id);
        const newPrice = Math.round(Number(p.new_price_idr ?? p.current_price_idr ?? 0));
        const res = await updateIngredient(ingId, {
          current_price_idr: newPrice,
          note: String(p.note ?? 'Diperbarui lewat Taka Copilot'),
        });
        window.dispatchEvent(new CustomEvent('taka:data-mutated'));
        patchMessageState(msgId, {
          actionStatus: 'done',
          actionDoneText: `Harga "${res.ingredient.name}" diperbarui ke ${formatIDR(res.ingredient.current_price_idr)}/${res.ingredient.purchase_unit} (tercatat di Riwayat Harga)!`,
        });
        toast.success(`Harga "${res.ingredient.name}" diperbarui lewat Taka Copilot.`);
      } else if (action.type === 'update_recipe_price') {
        const recId = Number(p.recipe_id);
        const nextPrice = Math.round(Number(p.selling_price_idr ?? 0));
        await patchRecipeSellingPrice(recId, nextPrice);
        window.dispatchEvent(new CustomEvent('taka:data-mutated'));
        patchMessageState(msgId, {
          actionStatus: 'done',
          actionDoneText: `Harga jual "${String(p.recipe_name ?? 'Menu')}" diperbarui ke ${formatIDR(nextPrice)}. Untung & BEP langsung terhitung ulang!`,
        });
        toast.success(`Harga jual menu diperbarui ke ${formatIDR(nextPrice)}.`);
      } else if (action.type === 'update_fixed_cost') {
        const nextCost = Math.round(Number(p.monthly_fixed_cost_idr ?? 0));
        await updateWorkspaceSettingsRequest({ monthly_fixed_cost_idr: nextCost });
        await refreshSession();
        window.dispatchEvent(new CustomEvent('taka:data-mutated'));
        patchMessageState(msgId, {
          actionStatus: 'done',
          actionDoneText: `Biaya tetap bulanan diubah menjadi ${formatIDR(nextCost)}/bln. Target Balik Modal (BEP) dihitung ulang!`,
        });
        toast.success(`Biaya tetap bulanan diubah menjadi ${formatIDR(nextCost)}.`);
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal menerapkan aksi. Periksa data lalu coba lagi.'
      );
    } finally {
      setExecutingMsgId(null);
    }
  };

  const mascotMood: TakaMood = loading
    ? 'thinking'
    : (latestAssistantResp?.mood ?? (isOwner ? 'happy' : 'calm'));

  const ctxConfig = getContextPrompts(location.pathname, isOwner);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0e0b]/45 backdrop-blur-[2px] p-3 sm:p-5"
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
            className="flex flex-col w-full max-w-[700px] max-h-[88dvh] rounded-[24px] bg-[var(--card)] text-[var(--foreground)] shadow-[var(--shadow-overlay)] overflow-hidden"
          >
            {/* Header with live Taka Mascot + Thread Controls */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 sm:px-5 py-3 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="shrink-0">
                  <TakaMascot3D mood={mascotMood} size={52} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="text-[16px] sm:text-[17px] font-semibold tracking-[-0.02em] text-[var(--foreground)] whitespace-nowrap">
                      Taka Copilot
                    </h2>
                    <span className="max-w-[116px] sm:max-w-none truncate whitespace-nowrap rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                      {latestAssistantResp?.source === 'gemini' ? (
                        <>
                          <span className="sm:hidden">Gemini AI</span>
                          <span className="hidden sm:inline">
                            Gemini · {latestAssistantResp.model ?? 'Live'}
                          </span>
                        </>
                      ) : latestAssistantResp?.source === 'groq' ? (
                        <>
                          <span className="sm:hidden">Groq AI</span>
                          <span className="hidden sm:inline">
                            Groq · {latestAssistantResp.model ?? 'Live'}
                          </span>
                        </>
                      ) : (
                        ctxConfig.label
                      )}
                    </span>
                    {!isOwner && (
                      <span className="hidden sm:inline-flex items-center gap-1 rounded-[6px] bg-[var(--muted)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--muted-foreground)] shrink-0">
                        <ShieldCheck className="h-3 w-3" />
                        0% Modal
                      </span>
                    )}
                  </div>
                  <p className="text-[11.5px] sm:text-[12px] text-[var(--muted-foreground)] mt-0.5 truncate">
                    {isOwner
                      ? 'Obrolan nyambung · Kuliner, modal (HPP), simulasi, & input 1-klik.'
                      : 'Asisten dapur: hitung takaran porsi & SOP masak.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {threads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(v => !v)}
                    aria-expanded={historyOpen}
                    title="Riwayat Obrolan"
                    className={`inline-flex h-8 sm:h-9 items-center gap-1 rounded-full px-2.5 sm:px-3 text-[12px] font-medium transition-colors cursor-pointer fy-focus-ring ${
                      historyOpen
                        ? 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
                        : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <History className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Riwayat</span>
                    <span className="font-mono text-[11px]">{threads.length}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={startNewChat}
                  title="Mulai Obrolan Baru"
                  className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-full bg-[var(--muted)] px-2.5 sm:px-3 text-[12px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer fy-focus-ring"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Baru</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Taka Copilot"
                  className="grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--foreground)] transition-colors cursor-pointer fy-focus-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Collapsible Conversation History Drawer */}
            <AnimatePresence>
              {historyOpen && threads.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-b border-[var(--border)] bg-[var(--muted)]/60 shrink-0"
                >
                  <div className="p-3 max-h-[168px] overflow-y-auto space-y-1.5">
                    <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                      Riwayat Percakapan ({threads.length})
                    </p>
                    {threads.map(t => {
                      const isCurrent = t.id === activeThreadId;
                      return (
                        <div
                          key={t.id}
                          className={`flex items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-[12.5px] transition-colors ${
                            isCurrent
                              ? 'bg-[var(--card)] font-semibold text-[var(--foreground)] ring-1 ring-[#1d7347]/30'
                              : 'hover:bg-[var(--card)]/70 text-[var(--muted-foreground)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveThreadId(t.id);
                              setHistoryOpen(false);
                            }}
                            className="flex-1 truncate text-left cursor-pointer"
                          >
                            {t.title}
                            <span className="ml-2 text-[11px] font-normal text-[var(--fy-faint)]">
                              ({t.messages.length} pesan)
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteThread(t.id)}
                            aria-label={`Hapus percakapan ${t.title}`}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[var(--fy-faint)] hover:bg-[var(--fy-rose-bg)] hover:text-[var(--fy-rose)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Scrollable Multi-Turn Conversation Feed */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.length === 0 && !loading ? (
                <div className="space-y-4 py-2">
                  <div className="rounded-[18px] bg-[var(--muted)]/80 p-4 space-y-1.5">
                    <p className="text-[14px] font-semibold text-[var(--foreground)]">
                      {isOwner
                        ? 'Halo! Mau cek untung, simulasi harga, atau minta Taka bantu input data?'
                        : 'Halo tim dapur! Mau hitung takaran porsi menu apa hari ini?'}
                    </p>
                    <p className="text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
                      {isOwner
                        ? 'Percakapan di sini nyambung antar-pesan. Kamu bisa tanya dulu menu yang rawan rugi, lalu langsung bilang "ubah harga jualnya jadi 19.500".'
                        : 'Sebutkan nama menu dan jumlah porsi (misal 10 atau 25 porsi) untuk melihat takaran bersih dan berat mentah gudang.'}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                      Saran Cepat · {ctxConfig.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ctxConfig.prompts.map(item => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => void runPrompt(item)}
                          className="rounded-full bg-[var(--muted)] px-3.5 py-2 text-[13px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer fy-focus-ring text-left"
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isLatest = idx === messages.length - 1;
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-[18px] rounded-br-[6px] bg-[#1d7347] px-4 py-2.5 text-[13.5px] leading-relaxed text-white shadow-xs">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  const resp = msg.response;
                  const proposed =
                    isOwner && msg.actionStatus !== 'dismissed' ? resp?.proposed_action : undefined;

                  return (
                    <div key={msg.id} className="space-y-3">
                      {/* Grounded DB Metric Chips */}
                      {resp?.metrics && resp.metrics.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {resp.metrics.map(m => (
                            <div
                              key={m.label}
                              className={`rounded-[14px] px-3 py-2 num-tabular ${toneBadgeClass(m.tone)}`}
                            >
                              <span className="block text-[10.5px] opacity-80">{m.label}</span>
                              <span className="block text-[14px] font-semibold mt-0.5 truncate">
                                {m.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 1-Click Confirmation Action Card (OWNER only) */}
                      {proposed && (
                        <div className="rounded-[18px] bg-[var(--fy-100)]/65 p-3.5 ring-1 ring-[#1d7347]/30 space-y-3">
                          <div className="flex items-start gap-2.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#1d7347] text-white">
                              <Wand2 className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold text-[var(--foreground)]">
                                {proposed.title}
                              </p>
                              <p className="text-[12px] text-[var(--muted-foreground)]">
                                {proposed.summary}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 rounded-[14px] bg-[var(--card)] p-3 text-[12.5px] num-tabular">
                            {renderActionDetails(proposed).map(item => (
                              <div key={item.label} className="min-w-0">
                                <span className="block text-[10.5px] text-[var(--fy-faint)]">
                                  {item.label}
                                </span>
                                <span className="block font-semibold text-[var(--foreground)] truncate">
                                  {item.value}
                                </span>
                              </div>
                            ))}
                          </div>

                          {msg.actionStatus === 'done' && msg.actionDoneText ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#1d7347] px-3.5 py-2.5 text-[12px] font-medium text-white">
                              <span className="inline-flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4 shrink-0" />
                                <span>{msg.actionDoneText}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  navigate(
                                    proposed.type === 'update_ingredient_price'
                                      ? '/ledger'
                                      : proposed.type === 'create_ingredient'
                                        ? '/ingredients'
                                        : proposed.type === 'update_recipe_price'
                                          ? '/recipes'
                                          : '/dashboard'
                                  );
                                }}
                                className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/30 transition-colors cursor-pointer"
                              >
                                Lihat Data →
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                disabled={executingMsgId === msg.id}
                                onClick={() => void handleConfirmProposedAction(msg.id, proposed)}
                              >
                                {executingMsgId === msg.id ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Menyimpan...
                                  </>
                                ) : proposed.type === 'open_recipe_draft' ? (
                                  <>
                                    Buka Form Resep Terisi
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Konfirmasi &amp; Simpan Sekarang
                                  </>
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={executingMsgId === msg.id}
                                onClick={() =>
                                  patchMessageState(msg.id, { actionStatus: 'dismissed' })
                                }
                              >
                                Batal
                              </Button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Assistant Bubble */}
                      <div className="rounded-[18px] rounded-bl-[6px] bg-[var(--muted)] p-3.5 sm:p-4 space-y-2">
                        <p className="text-[14px] font-medium leading-[1.55] text-[var(--foreground)]">
                          {resp?.answer ?? msg.text}
                        </p>
                        {resp?.bullets && resp.bullets.length > 0 && (
                          <ul className="space-y-1.5 text-[12.5px] text-[var(--muted-foreground)] leading-relaxed">
                            {resp.bullets.map((bullet, bIdx) => (
                              <li key={bIdx} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#1d7347] dark:bg-[#7daa8d] shrink-0" />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Navigation / Modal Action Pills */}
                      {resp?.actions && resp.actions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {resp.actions.map(act => (
                            <Button
                              key={act.label}
                              variant={
                                act.type === 'simulate' || act.type === 'open_staff_modal'
                                  ? 'primary'
                                  : 'outline'
                              }
                              size="sm"
                              onClick={() => handleActionClick(act)}
                            >
                              {act.label}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Button>
                          ))}
                        </div>
                      )}

                      {/* Follow-up prompt pills (only under latest message) */}
                      {isLatest && !loading && resp?.follow_ups && resp.follow_ups.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {resp.follow_ups.map(f => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => void runPrompt(f)}
                              className="rounded-full bg-[var(--muted)] px-3 py-1.5 text-[12px] font-medium text-[var(--muted-foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="flex items-center gap-2.5 rounded-[16px] bg-[var(--muted)] px-4 py-3 text-[13px] text-[var(--muted-foreground)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--fy-accent-ink)] shrink-0" />
                  <span>Taka sedang menelaah data usahamu...</span>
                </div>
              )}

              <div ref={feedEndRef} />
            </div>

            {/* Sticky Bottom Composer + Guardrail Notice */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-[var(--border)] bg-[var(--muted)]/55 px-3 sm:px-4 py-3 space-y-2 shrink-0"
            >
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Sparkles className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fy-accent-ink)]" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder={
                      isOwner
                        ? 'Tanya Taka atau minta bantu input data...'
                        : 'Contoh: Takaran 15 porsi Ayam Geprek'
                    }
                    className="h-11 w-full min-w-0 rounded-full border-[1.5px] border-[var(--border)] bg-[var(--card)] pl-10 sm:pl-11 pr-3.5 text-[14px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none focus-visible:border-[#43865f] focus-visible:shadow-[0_0_0_3px_rgb(67_134_95/0.2)]"
                  />
                </div>
                <Button
                  type="submit"
                  size="md"
                  className="shrink-0 px-3.5 sm:px-5"
                  disabled={loading || !query.trim()}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span className="hidden sm:inline">Kirim</span>
                      <Send className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </div>
              <p className="px-2 text-[11px] text-[var(--fy-faint)] flex items-center justify-between gap-2">
                <span>Khusus topik kuliner, modal (HPP), simulasi harga, &amp; panduan Taka.</span>
                <span className="hidden sm:inline">Aman · Konfirmasi sebelum simpan</span>
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
