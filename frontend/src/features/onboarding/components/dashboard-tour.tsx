import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { TakaMascot } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';

export interface TourStep {
  id: string;
  targetSelector?: string;
  badge: string;
  title: string;
  description: string;
  bullets: string[];
  tip?: string;
}

interface DashboardTourProps {
  open: boolean;
  workspaceName?: string;
  ownerName?: string;
  isEmptyWorkspace: boolean;
  onClose: () => void;
}

function buildSteps(workspaceName: string, ownerName: string, isEmpty: boolean): TourStep[] {
  const firstName = ownerName.trim().split(/\s+/)[0] || 'Pemilik';
  return [
    {
      id: 'welcome',
      badge: 'Selamat Datang',
      title: `Halo ${firstName}, kenal dulu sama Dasbor ${workspaceName}!`,
      description:
        'Taka membantu kamu menghitung modal asli setiap menu (termasuk bahan yang menyusut saat dimasak) supaya harga jual nggak bikin tekor diam-diam.',
      bullets: [
        'Langkah 1: Catat bahan belanja & perkiraan susutnya di menu Daftar Bahan.',
        'Langkah 2: Susun resep & harga jual tiap menu di menu Resep & Takaran.',
        'Langkah 3: Pantau untung bersih dan coba simulasi kenaikan harga di sini.',
      ],
      tip: isEmpty
        ? 'Sudah paham cara pakainya? Klik "Lewati Tur" kapan saja. Atau klik "Lanjut" untuk tur singkat 1 menit.'
        : 'Sudah paham? Klik "Lewati Tur" kapan saja, atau putar ulang nanti lewat tombol "Tur Panduan".',
    },
    {
      id: 'sidebar',
      targetSelector: '[data-tour="sidebar-nav"], [data-tour="mobile-nav"]',
      badge: 'Menu Navigasi',
      title: 'Semua Menu Utama Ada di Sidebar Ini',
      description:
        'Dari sini kamu bisa berpindah ke seluruh fitur Taka dan memanggil Asisten Taka AI kapan saja:',
      bullets: [
        'Daftar Bahan: catat harga beli bahan mentah di pasar & perkiraan susut masaknya.',
        'Resep & Takaran: susun takaran per porsi, biaya kemasan, harga jual, & Mode Dapur.',
        'Simulasi Harga: uji skenario harga bahan naik (mis. ayam +25%) & dapat saran harga jual baru.',
        'Riwayat Harga & Tim Dapur: catatan perubahan harga otomatis + buat akun staf dapur (0% info modal).',
        'Maskot 3D Taka (bawah sidebar / Ctrl+K): tanya strategi margin atau suruh Taka bantu input data 1-klik.',
      ],
    },
    {
      id: 'kpi',
      targetSelector: '[data-tour="kpi-cards"]',
      badge: 'Ringkasan Utama',
      title: '4 Kartu Kesehatan Usaha Kamu',
      description:
        'Empat kotak paling atas ini merangkum kondisi keuntungan seluruh menumu dalam sekali lihat:',
      bullets: [
        'Rata-rata Untung (Margin): persentase keuntungan bersih dari harga jual (target sehat kuliner ≥ 30%).',
        'Untung / Porsi: rata-rata rupiah laba per porsi, lengkap dengan info biaya susut masaknya.',
        'Target Balik Modal (BEP): minimal berapa porsi yang perlu terjual per bulan agar biaya sewa, listrik, & gaji tertutup.',
        'Menu Sehat: jumlah menu yang untungnya sudah aman dibanding yang tipis atau rugi.',
      ],
    },
    {
      id: 'analytics',
      targetSelector: '[data-tour="analytics-row"]',
      badge: 'Analitik & Risiko',
      title: 'Menu Mana yang Tipis & Bahan Apa yang Paling Berpengaruh?',
      description: 'Bagian tengah ini menunjukkan titik lemah usaha kamu sebelum terlambat:',
      bullets: [
        'Grafik Untung Menu: batang hijau pekat berarti menu sehat; batang berarsir berarti untungnya masih di bawah 30% atau rugi.',
        'Top Bahan Sensitif: urutan bahan belanja yang paling besar dampaknya kalau harganya naik 10% di pasar.',
        'Skenario Pasar: tombol cepat untuk menguji "bagaimana kalau harga ayam & cabai naik barengan?".',
      ],
    },
    {
      id: 'ledger',
      targetSelector: '[data-tour="ledger-row"]',
      badge: 'Riwayat & Katalog',
      title: 'Riwayat Harga Belanja & Kesehatan Katalog',
      description:
        'Setiap kali harga pasar naik dan kamu update di Daftar Bahan, Taka otomatis menyimpannya di sini:',
      bullets: [
        'Pergerakan Harga Terbaru: mencatat harga lama → harga baru beserta persentase kenaikannya.',
        'Kesehatan Katalog: meteran visual proporsi menu yang sudah sehat vs yang perlu dicek ulang.',
      ],
    },
    {
      id: 'menu-table',
      targetSelector: '[data-tour="menu-table"]',
      badge: 'Siap Mulai!',
      title: 'Rincian Modal & Untung Setiap Menu',
      description:
        'Di bagian paling bawah dasbor ini, semua menu terangkum lengkap dengan modal asli, susut masak, untung per porsi, dan target balik modal:',
      bullets: [
        'Cari cepat nama menu atau filter statusnya (Sehat, Waspada, Kritis, atau Rugi).',
        'Klik "Edit Resep" di ujung kanan baris mana saja untuk menyesuaikan takaran atau harga jual.',
      ],
      tip: isEmpty
        ? 'Yuk mulai dari langkah 1: tambahkan bahan baku pertamamu di menu Daftar Bahan!'
        : 'Selamat mencoba seluruh fitur Taka!',
    },
  ];
}

/**
 * Friendly step-by-step interactive dashboard tour for newly registered workspaces
 * (and replayable anytime via the "Tur Panduan" button).
 */
export function DashboardTour({
  open,
  workspaceName = 'Usaha Anda',
  ownerName = 'Pemilik',
  isEmptyWorkspace,
  onClose,
}: DashboardTourProps) {
  const steps = buildSteps(workspaceName, ownerName, isEmptyWorkspace);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  const currentStep = steps[stepIdx] ?? steps[0];

  const findVisibleTarget = useCallback((selector?: string): Element | null => {
    if (!selector) return null;
    const nodes = document.querySelectorAll(selector);
    for (const node of nodes) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return node;
    }
    return null;
  }, []);

  const syncSpotlight = useCallback(() => {
    if (!open || !currentStep.targetSelector) {
      setRect(null);
      return;
    }
    const el = findVisibleTarget(currentStep.targetSelector);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    setRect({
      top: Math.max(6, r.top - pad),
      left: Math.max(6, r.left - pad),
      width: Math.min(window.innerWidth - 12, r.width + pad * 2),
      height: Math.min(window.innerHeight - 12, r.height + pad * 2),
    });
  }, [open, currentStep.targetSelector, findVisibleTarget]);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setRect(null);
      return;
    }
    if (currentStep.targetSelector) {
      const el = findVisibleTarget(currentStep.targetSelector);
      if (el) {
        const isFixedOrSidebar =
          el.getAttribute('data-tour') === 'sidebar-nav' ||
          el.getAttribute('data-tour') === 'mobile-nav';
        if (isFixedOrSidebar) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const elRect = el.getBoundingClientRect();
          const headerOffset = 104;
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const desiredTop =
            elRect.height > window.innerHeight - headerOffset - 40
              ? elRect.top + window.scrollY - headerOffset
              : elRect.top +
                window.scrollY -
                Math.max(headerOffset, (window.innerHeight - elRect.height) / 2);
          const clampedTop = Math.max(0, Math.min(maxScroll, Math.round(desiredTop)));
          window.scrollTo({ top: clampedTop, behavior: 'smooth' });
        }
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    const raf = window.requestAnimationFrame(syncSpotlight);
    const t1 = window.setTimeout(syncSpotlight, 160);
    const t2 = window.setTimeout(syncSpotlight, 420);
    const t3 = window.setTimeout(syncSpotlight, 720);
    window.addEventListener('resize', syncSpotlight);
    window.addEventListener('scroll', syncSpotlight, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener('resize', syncSpotlight);
      window.removeEventListener('scroll', syncSpotlight);
    };
  }, [open, stepIdx, currentStep.targetSelector, findVisibleTarget, syncSpotlight]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (stepIdx < steps.length - 1) setStepIdx(s => s + 1);
        else onClose();
      }
      if (e.key === 'ArrowLeft' && stepIdx > 0) {
        setStepIdx(s => s - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIdx, steps.length, onClose]);

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === steps.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Pengenalan Dasbor Taka"
        >
          {/* Dimmed click-catcher backdrop (when spotlight active, spotlight's own shadow dims outside so target stays razor sharp) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className={
              rect
                ? 'fixed inset-0 bg-transparent'
                : 'fixed inset-0 bg-[#07110c]/55 backdrop-blur-[1.5px]'
            }
          />

          {/* Live emerald highlight ring around the active dashboard section (keeps highlighted target sharp) */}
          {rect && (
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
              }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none fixed z-[51] rounded-[24px] ring-[2.5px] ring-[#7bd93a] shadow-[0_0_0_9999px_rgba(7,17,12,0.56),0_0_32px_rgba(123,217,58,0.35)]"
            />
          )}

          {/* Smartly dock tour card opposite the spotlighted section */}
          <div
            className={`fixed inset-0 z-[52] flex p-3.5 sm:p-6 pointer-events-none ${
              rect
                ? currentStep.id === 'sidebar'
                  ? 'items-center justify-center sm:justify-end'
                  : rect.top + rect.height / 2 > window.innerHeight * 0.54
                    ? 'items-start justify-center sm:justify-end pt-20 sm:pt-24'
                    : 'items-end justify-center sm:justify-end'
                : 'items-end sm:items-center justify-center'
            }`}
          >
            <motion.div
              key={currentStep.id}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto w-full max-w-[540px] max-h-[82dvh] overflow-y-auto rounded-[24px] bg-[var(--card)] text-[var(--foreground)] p-5 sm:p-6 shadow-[var(--shadow-overlay)] ring-1 ring-[var(--border)]"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TakaMascot mood="happy" size={48} label="Taka memandu dasbor" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--fy-100)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--fy-accent-ink)]">
                        <Sparkles className="h-3 w-3" />
                        {currentStep.badge}
                      </span>
                      <span className="text-[11.5px] font-medium text-[var(--fy-faint)] num-tabular">
                        Langkah {stepIdx + 1} dari {steps.length}
                      </span>
                    </div>
                    <h3 className="mt-1 text-[18px] sm:text-[20px] font-semibold leading-snug tracking-[-0.025em] text-[var(--foreground)]">
                      {currentStep.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup panduan"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer fy-focus-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Body */}
              <p className="mt-3.5 text-[13.5px] sm:text-[14px] leading-relaxed text-[var(--muted-foreground)]">
                {currentStep.description}
              </p>

              <ul className="mt-3.5 space-y-2 rounded-[16px] bg-[var(--muted)] p-3.5 text-[13px] leading-relaxed text-[var(--foreground)]">
                {currentStep.bullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#1d7347] dark:text-[#7bd93a]" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              {currentStep.tip && (
                <p className="mt-3 border-l-[3px] border-[#1d7347] dark:border-[#7bd93a] pl-3 text-[12.5px] text-[var(--muted-foreground)]">
                  {currentStep.tip}
                </p>
              )}

              {/* Progress dots + controls */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {steps.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStepIdx(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === stepIdx
                          ? 'w-6 bg-[#1d7347] dark:bg-[#7bd93a]'
                          : 'w-2 bg-[var(--border)] hover:bg-[var(--fy-faint)]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {!isLast && (
                    <Button variant="ghost" size="sm" onClick={onClose}>
                      Lewati Tur
                    </Button>
                  )}
                  {!isFirst && (
                    <Button variant="outline" size="sm" onClick={() => setStepIdx(s => s - 1)}>
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Kembali
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={() => {
                      if (isLast) onClose();
                      else setStepIdx(s => s + 1);
                    }}
                  >
                    {isLast ? 'Mulai Pakai Taka' : 'Lanjut'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
