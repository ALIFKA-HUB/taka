import type { MarginStatus } from '@/types/api';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const intFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

/** Formats integer Rupiah values deterministically (e.g., 13565 -> "Rp 13.565"). */
export function formatIDR(value: number): string {
  const abs = Math.abs(Math.round(value));
  const prefix = value < 0 ? '-Rp ' : 'Rp ';
  return `${prefix}${idrFormatter.format(abs)}`;
}

/** Formats signed Rupiah deltas with explicit +/- prefix for simulation cards. */
export function formatSignedIDR(value: number): string {
  if (value === 0) return 'Rp 0';
  const sign = value > 0 ? '+' : '-';
  return `${sign}Rp ${idrFormatter.format(Math.abs(Math.round(value)))}`;
}

/** Formats percentages using Indonesian comma separator (e.g., 22.49 -> "22,49%"). */
export function formatPct(value: number): string {
  return `${decimalFormatter.format(value)}%`;
}

/** Formats percentage-point deltas (e.g., -18.35 -> "-18,35 pp"). */
export function formatDeltaPP(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${decimalFormatter.format(value)} pp`;
}

/** Formats whole counts such as BEP portions (e.g., 6216 -> "6.216"). */
export function formatInt(value: number): string {
  return intFormatter.format(Math.round(value));
}

/** Formats small effective unit costs (e.g., Rp 70,59/g). */
export function formatUnitCost(value: number, unit: string): string {
  return `Rp ${decimalFormatter.format(value)}/${unit}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Formats ISO timestamps into concise Indonesian date-time strings. */
export function formatDateTimeID(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dateTimeFormatter.format(dt);
}

/** Classifies gross margin percentage into the 4 canonical business health bands. */
export function classifyMarginStatus(marginPct: number): MarginStatus {
  const rounded = Math.round(marginPct * 100) / 100;
  if (rounded <= 0) return 'RUGI';
  if (rounded < 15) return 'KRITIS';
  if (rounded < 30) return 'WASPADA';
  return 'SEHAT';
}
