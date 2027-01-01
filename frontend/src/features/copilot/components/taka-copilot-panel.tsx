import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { History, Loader2, MessageSquarePlus, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { TakaMiniIcon, type TakaMood } from '@/components/brand/taka-mascot';
import { TakaMascot3D } from '@/components/brand/taka-mascot-3d';
import { Button } from '@/components/ui/button';
import { updateWorkspaceSettingsRequest } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { askTakaCopilot } from '@/features/copilot/api/copilot-api';
import {
  CopilotMessageItem,
  type ChatMessage,
} from '@/features/copilot/components/copilot-message-item';
import { createIngredient, updateIngredient } from '@/features/ingredients/api/ingredients-api';
import { patchRecipeSellingPrice } from '@/features/recipes/api/recipes-api';
import { useDialogFocus } from '@/hooks/use-dialog-focus';
import { ApiError } from '@/lib/api-client';
import { formatIDR } from '@/lib/format';
import type {
  CopilotAction,
  CopilotHistoryMessage,
  CopilotProposedAction,
  CopilotResponse,
  PurchaseUnit,
} from '@/types/api';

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

function buildRecipeDraftUrl(payload: Record<string, unknown>): string {
  const params = new URLSearchParams();
  if (payload.name) params.set('name', String(payload.name));
  if (payload.category) params.set('category', String(payload.category));
  if (payload.selling_price_idr) params.set('price', String(Number(payload.selling_price_idr)));
  if (payload.packaging_cost_idr !== undefined) {
    params.set('packaging', String(Number(payload.packaging_cost_idr)));
  }
  if (payload.overhead_cost_idr !== undefined) {
    params.set('overhead', String(Number(payload.overhead_cost_idr)));
  }
  if (payload.target_margin_pct) params.set('target', String(Number(payload.target_margin_pct)));
  return `/recipes/new?${params.toString()}`;
}

function upsertUserMessage(
  prev: ChatThread[],
  threadId: string,
  titleSource: string,
  msg: ChatMessage
): ChatThread[] {
  const existing = prev.find(t => t.id === threadId);
  if (existing) {
    const updated: ChatThread = {
      ...existing,
      updatedAt: Date.now(),
      messages: [...existing.messages, msg].slice(-MAX_MESSAGES_PER_THREAD),
    };
    return [updated, ...prev.filter(t => t.id !== threadId)].slice(0, MAX_SAVED_THREADS);
  }
  const created: ChatThread = {
    id: threadId,
    title: titleSource.length > 44 ? `${titleSource.slice(0, 44)}…` : titleSource,
    updatedAt: Date.now(),
    messages: [msg],
  };
  return [created, ...prev].slice(0, MAX_SAVED_THREADS);
}

function appendThreadMessage(prev: ChatThread[], threadId: string, msg: ChatMessage): ChatThread[] {
  return prev.map(t =>
    t.id === threadId
      ? {
          ...t,
          updatedAt: Date.now(),
          messages: [...t.messages, msg].slice(-MAX_MESSAGES_PER_THREAD),
        }
      : t
  );
}

function buildSourceLabel(resp: CopilotResponse | null | undefined, fallbackLabel: string) {
  if (resp?.source === 'gemini') {
    return (
      <>
        <span className="sm:hidden">Gemini AI</span>
        <span className="hidden sm:inline">Gemini · {resp.model ?? 'Live'}</span>
      </>
    );
  }
  if (resp?.source === 'groq') {
    return (
      <>
        <span className="sm:hidden">Groq AI</span>
        <span className="hidden sm:inline">Groq · {resp.model ?? 'Live'}</span>
      </>
    );
  }
  return fallbackLabel;
}

async function executeOwnerAction(
  action: CopilotProposedAction,
  refreshSession: () => Promise<void>
): Promise<{ doneText: string; toastText: string }> {
  const p = action.payload;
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
    return {
      doneText: `Bahan "${created.name}" (${formatIDR(created.current_price_idr)}/${created.purchase_unit}) tersimpan ke Daftar Bahan & Riwayat Harga!`,
      toastText: `Bahan "${created.name}" berhasil ditambahkan lewat Taka Copilot.`,
    };
  }
  if (action.type === 'update_ingredient_price') {
    const res = await updateIngredient(Number(p.ingredient_id), {
      current_price_idr: Math.round(Number(p.new_price_idr ?? p.current_price_idr ?? 0)),
      note: String(p.note ?? 'Diperbarui lewat Taka Copilot'),
    });
    window.dispatchEvent(new CustomEvent('taka:data-mutated'));
    return {
      doneText: `Harga "${res.ingredient.name}" diperbarui ke ${formatIDR(res.ingredient.current_price_idr)}/${res.ingredient.purchase_unit} (tercatat di Riwayat Harga)!`,
      toastText: `Harga "${res.ingredient.name}" diperbarui lewat Taka Copilot.`,
    };
  }
  if (action.type === 'update_recipe_price') {
    const nextPrice = Math.round(Number(p.selling_price_idr ?? 0));
    await patchRecipeSellingPrice(Number(p.recipe_id), nextPrice);
    window.dispatchEvent(new CustomEvent('taka:data-mutated'));
    return {
      doneText: `Harga jual "${String(p.recipe_name ?? 'Menu')}" diperbarui ke ${formatIDR(nextPrice)}. Untung & BEP langsung terhitung ulang!`,
      toastText: `Harga jual menu diperbarui ke ${formatIDR(nextPrice)}.`,
    };
  }
  const nextCost = Math.round(Number(p.monthly_fixed_cost_idr ?? 0));
  await updateWorkspaceSettingsRequest({ monthly_fixed_cost_idr: nextCost });
  await refreshSession();
  window.dispatchEvent(new CustomEvent('taka:data-mutated'));
  return {
    doneText: `Biaya tetap bulanan diubah menjadi ${formatIDR(nextCost)}/bln. Target Balik Modal (BEP) dihitung ulang!`,
    toastText: `Biaya tetap bulanan diubah menjadi ${formatIDR(nextCost)}.`,
  };
}

function CopilotHeader({
  mascotMood,
  isOwner,
  latestResp,
  contextLabel,
  threadCount,
  historyOpen,
  onToggleHistory,
  onNewChat,
  onClose,
}: {
  mascotMood: TakaMood;
  isOwner: boolean;
  latestResp: CopilotResponse | null | undefined;
  contextLabel: string;
  threadCount: number;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onNewChat: () => void;
  onClose: () => void;
}) {
  return (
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
              {buildSourceLabel(latestResp, contextLabel)}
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
        {threadCount > 0 && (
          <button
            type="button"
            onClick={onToggleHistory}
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
            <span className="font-mono text-[11px]">{threadCount}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onNewChat}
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
  );
}

function CopilotHistoryDrawer({
  threads,
  activeThreadId,
  onSelect,
  onDelete,
}: {
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18 }}
      className="border-b border-[var(--border)] bg-[var(--muted)]/60 shrink-0"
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
                onClick={() => onSelect(t.id)}
                className="flex-1 truncate text-left cursor-pointer"
              >
                {t.title}
                <span className="ml-2 text-[11px] font-normal text-[var(--fy-faint)]">
                  ({t.messages.length} pesan)
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(t.id)}
                aria-label={`Hapus percakapan ${t.title}`}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[var(--fy-faint)] hover:bg-[var(--fy-rose-bg)] hover:text-[var(--fy-rose)] transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </m.div>
  );
}

function CopilotEmptyState({
  isOwner,
  contextLabel,
  prompts,
  onSelectPrompt,
}: {
  isOwner: boolean;
  contextLabel: string;
  prompts: string[];
  onSelectPrompt: (prompt: string) => void;
}) {
  return (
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
          Saran Cepat · {contextLabel}
        </p>
        <div className="flex flex-wrap gap-2">
          {prompts.map(item => (
            <button
              key={item}
              type="button"
              onClick={() => onSelectPrompt(item)}
              className="rounded-full bg-[var(--muted)] px-3.5 py-2 text-[13px] font-medium text-[var(--foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer fy-focus-ring text-left"
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CopilotComposer({
  inputRef,
  query,
  loading,
  isOwner,
  onChange,
  onSubmit,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  loading: boolean;
  isOwner: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        if (!query.trim() || loading) return;
        onSubmit();
      }}
      className="border-t border-[var(--border)] bg-[var(--muted)]/55 px-3 sm:px-4 py-3 space-y-2 shrink-0"
    >
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <TakaMiniIcon className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[var(--fy-accent-ink)]" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Pertanyaan untuk Taka Copilot"
            value={query}
            onChange={e => onChange(e.target.value)}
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
  );
}

function useCopilotThreads(storageKey: string) {
  const [threads, setThreads] = useState<ChatThread[]>(() => loadThreads(storageKey));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    () => loadThreads(storageKey)[0]?.id ?? null
  );
  const loadedKeyRef = useRef(storageKey);

  useEffect(() => {
    if (loadedKeyRef.current === storageKey) return;
    loadedKeyRef.current = storageKey;
    const saved = loadThreads(storageKey);
    setThreads(saved);
    setActiveThreadId(saved[0]?.id ?? null);
  }, [storageKey]);

  useEffect(() => {
    saveThreads(storageKey, threads);
  }, [storageKey, threads]);

  const activeThread = useMemo(
    () => threads.find(t => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );
  const messages = useMemo(() => activeThread?.messages ?? [], [activeThread]);

  const deleteThread = useCallback(
    (id: string) => {
      setThreads(prev => prev.filter(t => t.id !== id));
      if (activeThreadId === id) setActiveThreadId(null);
    },
    [activeThreadId]
  );

  const patchMessageState = useCallback(
    (msgId: string, patch: Pick<ChatMessage, 'actionStatus' | 'actionDoneText'>) => {
      if (!activeThreadId) return;
      setThreads(prev =>
        prev.map(t =>
          t.id === activeThreadId
            ? {
                ...t,
                messages: t.messages.map(msg => (msg.id === msgId ? { ...msg, ...patch } : msg)),
              }
            : t
        )
      );
    },
    [activeThreadId]
  );

  return {
    threads,
    setThreads,
    activeThread,
    activeThreadId,
    setActiveThreadId,
    messages,
    deleteThread,
    patchMessageState,
  };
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

  const {
    threads,
    setThreads,
    activeThread,
    activeThreadId,
    setActiveThreadId,
    messages,
    deleteThread,
    patchMessageState,
  } = useCopilotThreads(storageKey);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [executingMsgId, setExecutingMsgId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const lastInitialSentRef = useRef('');

  useDialogFocus(open, dialogRef, inputRef);

  const latestAssistantResp = useMemo(
    () => [...messages].reverse().find(msg => msg.role === 'assistant' && msg.response)?.response,
    [messages]
  );

  const startNewChat = useCallback(() => {
    setActiveThreadId(null);
    setHistoryOpen(false);
    setQuery('');
    inputRef.current?.focus();
  }, [setActiveThreadId]);

  const runPrompt = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || loading) return;

      const userMsg: ChatMessage = { id: `m-u-${Date.now()}`, role: 'user', text: clean };
      const targetThreadId = activeThreadId ?? makeThreadId();
      const historyPayload: CopilotHistoryMessage[] = (activeThread?.messages ?? [])
        .slice(-8)
        .map(msg => ({
          role: msg.role,
          content: msg.role === 'assistant' ? (msg.response?.answer ?? msg.text) : msg.text,
        }));

      setActiveThreadId(targetThreadId);
      setHistoryOpen(false);
      setQuery('');
      setLoading(true);
      setThreads(prev => upsertUserMessage(prev, targetThreadId, clean, userMsg));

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
        setThreads(prev => appendThreadMessage(prev, targetThreadId, assistantMsg));
      } catch (err) {
        const errMsg =
          err instanceof ApiError ? err.message : 'Taka Copilot gagal memproses permintaan.';
        toast.error(errMsg);
        const failMsg: ChatMessage = { id: `m-e-${Date.now()}`, role: 'assistant', text: errMsg };
        setThreads(prev => appendThreadMessage(prev, targetThreadId, failMsg));
      } finally {
        setLoading(false);
        inputRef.current?.focus();
      }
    },
    [activeThread, activeThreadId, loading, location.pathname, setActiveThreadId, setThreads]
  );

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

    let focusTimer: number | null = null;
    const trimmedInit = initialQuery.trim();
    if (trimmedInit && lastInitialSentRef.current !== trimmedInit) {
      lastInitialSentRef.current = trimmedInit;
      void runPrompt(trimmedInit);
    } else {
      focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (focusTimer !== null) window.clearTimeout(focusTimer);
    };
  }, [open, initialQuery, onClose, runPrompt]);

  const handleConfirmProposedAction = async (msgId: string, action: CopilotProposedAction) => {
    if (!isOwner) return;
    if (action.type === 'open_recipe_draft') {
      patchMessageState(msgId, {
        actionStatus: 'done',
        actionDoneText: `Form resep "${String(action.payload.name ?? 'Baru')}" dibuka.`,
      });
      onClose();
      navigate(buildRecipeDraftUrl(action.payload));
      return;
    }

    setExecutingMsgId(msgId);
    try {
      const result = await executeOwnerAction(action, refreshSession);
      patchMessageState(msgId, { actionStatus: 'done', actionDoneText: result.doneText });
      toast.success(result.toastText);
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

  const handleActionClick = (act: CopilotAction) => {
    onClose();
    if (act.type === 'open_staff_modal') {
      window.dispatchEvent(new CustomEvent('taka:open-staff-modal'));
      return;
    }
    if (act.path) navigate(act.path);
  };

  const mascotMood: TakaMood = loading
    ? 'thinking'
    : (latestAssistantResp?.mood ?? (isOwner ? 'happy' : 'calm'));
  const ctxConfig = getContextPrompts(location.pathname, isOwner);

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0e0b]/45 backdrop-blur-[2px] p-3 sm:p-5"
          onClick={e => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <m.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Taka Copilot"
            tabIndex={-1}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col w-full max-w-[700px] max-h-[88dvh] rounded-[24px] bg-[var(--card)] text-[var(--foreground)] shadow-[var(--shadow-overlay)] overflow-hidden outline-none"
          >
            <CopilotHeader
              mascotMood={mascotMood}
              isOwner={isOwner}
              latestResp={latestAssistantResp}
              contextLabel={ctxConfig.label}
              threadCount={threads.length}
              historyOpen={historyOpen}
              onToggleHistory={() => setHistoryOpen(v => !v)}
              onNewChat={startNewChat}
              onClose={onClose}
            />

            <AnimatePresence>
              {historyOpen && threads.length > 0 && (
                <CopilotHistoryDrawer
                  threads={threads}
                  activeThreadId={activeThreadId}
                  onSelect={id => {
                    setActiveThreadId(id);
                    setHistoryOpen(false);
                  }}
                  onDelete={deleteThread}
                />
              )}
            </AnimatePresence>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.length === 0 && !loading ? (
                <CopilotEmptyState
                  isOwner={isOwner}
                  contextLabel={ctxConfig.label}
                  prompts={ctxConfig.prompts}
                  onSelectPrompt={prompt => void runPrompt(prompt)}
                />
              ) : (
                messages.map((msg, idx) => (
                  <CopilotMessageItem
                    key={msg.id}
                    msg={msg}
                    isOwner={isOwner}
                    isLatest={idx === messages.length - 1}
                    loading={loading}
                    executingMsgId={executingMsgId}
                    onConfirmAction={(id, action) => void handleConfirmProposedAction(id, action)}
                    onDismissAction={id => patchMessageState(id, { actionStatus: 'dismissed' })}
                    onActionClick={handleActionClick}
                    onNavigatePath={path => {
                      onClose();
                      navigate(path);
                    }}
                    onFollowUp={prompt => void runPrompt(prompt)}
                  />
                ))
              )}

              {loading && (
                <div className="flex items-center gap-2.5 rounded-[16px] bg-[var(--muted)] px-4 py-3 text-[13px] text-[var(--muted-foreground)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--fy-accent-ink)] shrink-0" />
                  <span>Taka sedang menelaah data usahamu...</span>
                </div>
              )}

              <div ref={feedEndRef} />
            </div>

            <CopilotComposer
              inputRef={inputRef}
              query={query}
              loading={loading}
              isOwner={isOwner}
              onChange={setQuery}
              onSubmit={() => void runPrompt(query)}
            />
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
