import { ArrowUpRight, CheckCircle2, Loader2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatIDR, formatPct } from '@/lib/format';
import type { CopilotAction, CopilotProposedAction, CopilotResponse } from '@/types/api';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: CopilotResponse;
  actionStatus?: 'idle' | 'done' | 'dismissed';
  actionDoneText?: string;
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

function getActionDetails(action: CopilotProposedAction): Array<{ label: string; value: string }> {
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

function destinationForAction(type: CopilotProposedAction['type']): string {
  if (type === 'update_ingredient_price') return '/ledger';
  if (type === 'create_ingredient') return '/ingredients';
  if (type === 'update_recipe_price') return '/recipes';
  return '/dashboard';
}

function isPrimaryAction(type: CopilotAction['type']): boolean {
  return type === 'simulate' || type === 'open_staff_modal';
}

function extractMessageParts(
  msg: ChatMessage,
  isOwner: boolean,
  isLatest: boolean,
  loading: boolean
) {
  const resp = msg.response;
  const proposed = isOwner && msg.actionStatus !== 'dismissed' ? resp?.proposed_action : undefined;
  return {
    answer: resp?.answer ?? msg.text,
    proposed,
    metrics: resp?.metrics ?? [],
    bullets: resp?.bullets ?? [],
    actions: resp?.actions ?? [],
    followUps: isLatest && !loading ? (resp?.follow_ups ?? []) : [],
  };
}

function ProposedActionCard({
  msg,
  proposed,
  isExecuting,
  onConfirm,
  onDismiss,
  onNavigatePath,
}: {
  msg: ChatMessage;
  proposed: CopilotProposedAction;
  isExecuting: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
  onNavigatePath: (path: string) => void;
}) {
  const isDone = msg.actionStatus === 'done' && Boolean(msg.actionDoneText);

  return (
    <div className="rounded-[18px] bg-[var(--fy-100)]/65 p-3.5 ring-1 ring-[#1d7347]/30 space-y-3">
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#1d7347] text-white">
          <Wand2 className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-[var(--foreground)]">{proposed.title}</p>
          <p className="text-[12px] text-[var(--muted-foreground)]">{proposed.summary}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-[14px] bg-[var(--card)] p-3 text-[12.5px] num-tabular">
        {getActionDetails(proposed).map(item => (
          <div key={item.label} className="min-w-0">
            <span className="block text-[10.5px] text-[var(--fy-faint)]">{item.label}</span>
            <span className="block font-semibold text-[var(--foreground)] truncate">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {isDone ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#1d7347] px-3.5 py-2.5 text-[12px] font-medium text-white">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{msg.actionDoneText}</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigatePath(destinationForAction(proposed.type))}
            className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/30 transition-colors cursor-pointer"
          >
            Lihat Data →
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={isExecuting} onClick={onConfirm}>
            {isExecuting ? (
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
          <Button variant="ghost" size="sm" disabled={isExecuting} onClick={onDismiss}>
            Batal
          </Button>
        </div>
      )}
    </div>
  );
}

function AssistantMetricsRow({ metrics }: { metrics: NonNullable<CopilotResponse['metrics']> }) {
  if (metrics.length === 0) return null;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {metrics.map(metric => (
        <div
          key={metric.label}
          className={`rounded-[14px] px-3 py-2 num-tabular ${toneBadgeClass(metric.tone)}`}
        >
          <span className="block text-[10.5px] opacity-80">{metric.label}</span>
          <span className="block text-[14px] font-semibold mt-0.5 truncate">{metric.value}</span>
        </div>
      ))}
    </div>
  );
}

function AssistantFooterControls({
  actions,
  followUps,
  onActionClick,
  onFollowUp,
}: {
  actions: CopilotAction[];
  followUps: string[];
  onActionClick: (act: CopilotAction) => void;
  onFollowUp: (prompt: string) => void;
}) {
  return (
    <>
      {actions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {actions.map(act => (
            <Button
              key={act.label}
              variant={isPrimaryAction(act.type) ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onActionClick(act)}
            >
              {act.label}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          ))}
        </div>
      )}

      {followUps.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {followUps.map(f => (
            <button
              key={f}
              type="button"
              onClick={() => onFollowUp(f)}
              className="rounded-full bg-[var(--muted)] px-3 py-1.5 text-[12px] font-medium text-[var(--muted-foreground)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-accent-ink)] transition-colors cursor-pointer"
            >
              {f}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

interface CopilotMessageItemProps {
  msg: ChatMessage;
  isOwner: boolean;
  isLatest: boolean;
  loading: boolean;
  executingMsgId: string | null;
  onConfirmAction: (msgId: string, action: CopilotProposedAction) => void;
  onDismissAction: (msgId: string) => void;
  onActionClick: (act: CopilotAction) => void;
  onNavigatePath: (path: string) => void;
  onFollowUp: (prompt: string) => void;
}

export function CopilotMessageItem({
  msg,
  isOwner,
  isLatest,
  loading,
  executingMsgId,
  onConfirmAction,
  onDismissAction,
  onActionClick,
  onNavigatePath,
  onFollowUp,
}: CopilotMessageItemProps) {
  if (msg.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-[18px] rounded-br-[6px] bg-[#1d7347] px-4 py-2.5 text-[13.5px] leading-relaxed text-white shadow-xs">
          {msg.text}
        </div>
      </div>
    );
  }

  const parts = extractMessageParts(msg, isOwner, isLatest, loading);

  return (
    <div className="space-y-3">
      <AssistantMetricsRow metrics={parts.metrics} />

      {parts.proposed && (
        <ProposedActionCard
          msg={msg}
          proposed={parts.proposed}
          isExecuting={executingMsgId === msg.id}
          onConfirm={() => onConfirmAction(msg.id, parts.proposed!)}
          onDismiss={() => onDismissAction(msg.id)}
          onNavigatePath={onNavigatePath}
        />
      )}

      <div className="rounded-[18px] rounded-bl-[6px] bg-[var(--muted)] p-3.5 sm:p-4 space-y-2">
        <p className="text-[14px] font-medium leading-[1.55] text-[var(--foreground)]">
          {parts.answer}
        </p>
        {parts.bullets.length > 0 && (
          <ul className="space-y-1.5 text-[12.5px] text-[var(--muted-foreground)] leading-relaxed">
            {parts.bullets.map(bullet => (
              <li key={bullet} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#1d7347] dark:bg-[#7daa8d] shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AssistantFooterControls
        actions={parts.actions}
        followUps={parts.followUps}
        onActionClick={onActionClick}
        onFollowUp={onFollowUp}
      />
    </div>
  );
}
