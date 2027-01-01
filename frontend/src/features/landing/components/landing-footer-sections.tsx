import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  ChefHat,
  Loader2,
  Lock,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { TakaLogoMark } from '@/components/brand/taka-mascot';
import { cn } from '@/lib/utils';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const WORKFLOW_STEPS = [
  {
    code: 'L1',
    title: 'Input Bahan & Rendemen',
    desc: 'Catat harga beli pasar, satuan, dan susut kupas atau goreng sekali di Master Bahan.',
    tag: 'AP → EP',
  },
  {
    code: 'L2',
    title: 'Rakit Resep & BOM Eksak',
    desc: 'Hitung HPP desimal, kemasan, overhead, target margin, dan titik impas BEP per menu.',
    tag: 'Decimal Exact',
  },
  {
    code: 'L3',
    title: 'Simulasi Price-Shock',
    desc: 'Uji lonjakan ayam atau cabai secara instan dan dapatkan Opsi A Ceiling Rp500.',
    tag: '60fps Slider',
  },
  {
    code: 'L4',
    title: 'Copilot & Operasi Tim',
    desc: 'Owner berkonsultasi dengan AI berbasis DB, staf dapur menakar batch porsi tanpa HPP.',
    tag: 'RBAC 0% HPP',
  },
];

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  keywords: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'yield',
    question: 'Kenapa susut masak AP ke EP sangat memengaruhi HPP kuliner?',
    answer:
      'Bahan mentah yang dibeli di pasar (As Purchased) menyusut saat dikupas, dibuang tulang, atau digoreng menjadi berat siap saji (Edible Portion). Jika 1 kg dada ayam seharga Rp 48.000 hanya menyisakan 800 g matang (yield 80%), biaya efektif riilnya menjadi Rp 60/g atau 25% lebih mahal. Taka mengonversi ini otomatis dengan aritmetika desimal eksak.',
    keywords: 'yield susut ap ep ayam hpp rendemen desimal',
  },
  {
    id: 'rbac',
    question: 'Apakah staf dapur benar-benar tidak bisa melihat modal dan margin?',
    answer:
      'Benar. Isolasi peran RBAC ditegakkan langsung di backend Go dan DTO respons API. Akun STAFF diblokir 403 pada seluruh endpoint finansial, dan endpoint dapur (/api/v1/staff/recipes) hanya mengirim gramasi takaran, batch scaling 1x sampai 500x porsi, serta catatan SOP tanpa field HPP, harga beli, atau margin.',
    keywords: 'staff dapur rbac hpp bocor modal keamanan isolasi',
  },
  {
    id: 'copilot',
    question: 'Apakah Taka Copilot AI tetap jalan tanpa kunci API eksternal?',
    answer:
      'Ya. Taka Copilot memakai arsitektur hybrid 3-lapis. Jika GEMINI_API_KEY dan GROQ_API_KEY dikonfigurasi di server, narasi diperkaya live dengan failover otomatis antar-provider. Jika kuota habis atau sedang offline, mesin analitik deterministik di backend Go tetap menjawab cepat langsung dari data resep, sensitivitas bahan, dan simulasi Neon PostgreSQL.',
    keywords: 'copilot ai gemini groq offline local analytics hybrid failover',
  },
  {
    id: 'recommendation',
    question: 'Bagaimana Taka menghitung Opsi A (Ceiling Rp500) dan Opsi B (Gramasi)?',
    answer:
      'Opsi A mencari harga jual ideal untuk memulihkan target margin (misal 30%) lalu membulatkannya ke atas ke kelipatan Rp 500 terdekat agar tetap natural di daftar menu. Opsi B menghitung pengurangan gramasi bahan paling dominan dengan batas kualitas kuliner maksimal 40% agar porsi tidak mengecewakan pelanggan.',
    keywords: 'opsi a ceiling 500 opsi b gramasi harga jual simulasi',
  },
  {
    id: 'ledger',
    question: 'Bagaimana riwayat kenaikan harga bahan baku dicatat secara konsisten?',
    answer:
      'Setiap pembaruan harga di Master Bahan dijalankan dalam satu transaksi ACID PostgreSQL dengan penguncian baris SELECT ... FOR UPDATE, sehingga tabel bahan dan buku besar ingredient_price_logs selalu sinkron tanpa kondisi balapan (race condition).',
    keywords: 'price ledger acid postgresql for update transaksi riwayat harga',
  },
  {
    id: 'setup',
    question: 'Seberapa cepat aplikasi ini bisa dijalankan secara lokal oleh juri?',
    answer:
      'Repositori GitHub sudah dilengkapi migrasi SQL tertanam dan idempotent demo seeder untuk akun Owner serta Staff. Dengan Go, Node.js, dan URL PostgreSQL (lokal atau Neon), seluruh stack backend dan frontend siap dijalankan kurang dari 5 menit.',
    keywords: 'setup lokal install github juri neon migrasi seeder',
  },
];

function getRevealProps(prefersReduced: boolean) {
  if (prefersReduced) return {};
  return {
    initial: { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.04 },
    transition: { duration: 0.5, ease: EASE_OUT },
  };
}

export function LandingWorkflowBand({
  prefersReduced,
  demoLoading,
  onLaunchOwnerDemo,
}: {
  prefersReduced: boolean;
  demoLoading: boolean;
  onLaunchOwnerDemo: () => void;
}) {
  return (
    <m.section
      id="tahapan"
      {...getRevealProps(prefersReduced)}
      className="relative overflow-hidden lp-dot-grid-emerald py-20 sm:py-28 text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/2 h-72 w-[720px] -translate-x-1/2 rounded-full bg-[#c9f25b]/25 blur-[72px]"
      />
      <div className="relative z-10 mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="mx-auto max-w-[700px] text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#08140f] shadow-[0_8px_20px_-10px_rgb(4_41_26/0.5)]">
            <span className="h-2 w-2 rounded-full bg-[#08a35b]" />
            <span>Alur kerja terukur</span>
          </span>
          <h2 className="mt-5 text-[34px] sm:text-[46px] lg:text-[54px] font-extrabold leading-[1.06] tracking-[-0.04em] text-white">
            Dari catatan kasar ke kontrol margin{' '}
            <span className="text-[#c9f25b]">dalam 4 tahap.</span>
          </h2>
          <p className="mt-4 text-[15.5px] sm:text-[17px] leading-[1.6] text-white/85">
            Setiap angka bergerak dalam satu rantai konsisten: bahan baku, resep BOM, simulasi
            lonjakan, hingga eksekusi dapur bebas kebocoran modal.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WORKFLOW_STEPS.map(step => (
            <div
              key={step.code}
              className="rounded-[22px] bg-[#04291a]/75 p-6 backdrop-blur-sm shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium text-[#c9f25b]">
                    {step.code}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10.5px] text-white/90">
                    {step.tag}
                  </span>
                </div>
                <h3 className="mt-4 text-[19px] font-bold tracking-[-0.02em] text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.55] text-white/80">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-[22px] bg-[#04291a] px-6 py-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="font-mono text-[11px] uppercase text-white/65">DETEKSI KRITIS</p>
              <p className="mt-0.5 text-[22px] font-extrabold text-[#c9f25b] num-tabular">
                &lt; 30 detik
              </p>
            </div>
            <div className="hidden sm:block h-8 w-px bg-white/15" />
            <div>
              <p className="font-mono text-[11px] uppercase text-white/65">PRESISI HPP</p>
              <p className="mt-0.5 text-[22px] font-extrabold text-white num-tabular">
                Exact Decimal
              </p>
            </div>
            <div className="hidden sm:block h-8 w-px bg-white/15" />
            <div>
              <p className="font-mono text-[11px] uppercase text-white/65">AKSES STAF DAPUR</p>
              <p className="mt-0.5 text-[22px] font-extrabold text-white num-tabular">
                0% Ekspos HPP
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={demoLoading}
            onClick={onLaunchOwnerDemo}
            className="lp-pill-lime cursor-pointer disabled:opacity-60 fy-focus-ring"
          >
            <span>Jalankan Demo Sekarang</span>
            <span className="lp-pill-bubble bg-[#08140f] text-[#c9f25b]">
              <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
            </span>
          </button>
        </div>
      </div>
    </m.section>
  );
}

export function LandingFaqSection({ prefersReduced }: { prefersReduced: boolean }) {
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string>('yield');

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      item =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [faqQuery]);

  return (
    <m.section
      id="faq"
      {...getRevealProps(prefersReduced)}
      className="bg-[var(--lp-muted)] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[820px] px-5 sm:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--lp-fg)] shadow-[var(--lp-shadow-pill)]">
            <span className="h-2 w-2 rounded-full bg-[#08a35b]" />
            <span>FAQ</span>
          </span>
          <h2 className="mt-5 text-[34px] sm:text-[46px] lg:text-[54px] font-extrabold leading-[1.06] tracking-[-0.04em] text-[var(--lp-fg)]">
            Pertanyaan seputar <span className="lp-grad-text">Taka</span>
          </h2>
        </div>

        <div className="relative mx-auto mt-8 max-w-[460px]">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--lp-fg-faint)]"
            strokeWidth={2}
          />
          <input
            type="search"
            value={faqQuery}
            onChange={e => setFaqQuery(e.target.value)}
            placeholder="Cari topik, mis. yield, staff, Gemini, atau ACID..."
            aria-label="Cari pertanyaan FAQ Taka"
            className="h-12 w-full rounded-full bg-[var(--lp-bg)] pl-11 pr-4 text-[14.5px] text-[var(--lp-fg)] placeholder:text-[var(--lp-fg-faint)] shadow-[var(--lp-shadow-pill)] outline-none focus-visible:shadow-[0_0_0_2px_#08a35b]"
          />
        </div>

        <div className="mt-8 space-y-3">
          {filteredFaqs.length === 0 ? (
            <div className="rounded-[20px] bg-[var(--lp-bg)] p-6 text-center text-[14.5px] text-[var(--lp-fg-soft)] shadow-[var(--lp-shadow-card)]">
              Tidak ada topik yang cocok dengan &ldquo;{faqQuery}&rdquo;. Coba kata kunci lain
              seperti <span className="font-semibold text-[var(--lp-fg)]">yield</span> atau{' '}
              <span className="font-semibold text-[var(--lp-fg)]">RBAC</span>.
            </div>
          ) : (
            filteredFaqs.map(item => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className={cn(
                    'rounded-[20px] bg-[var(--lp-bg)] transition-shadow duration-200',
                    isOpen
                      ? 'shadow-[inset_0_0_0_1.5px_#08a35b,0_16px_32px_-24px_rgb(8_163_91/0.35)]'
                      : 'shadow-[var(--lp-shadow-card)]'
                  )}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(prev => (prev === item.id ? '' : item.id))}
                    className="flex w-full items-center justify-between gap-4 rounded-[20px] px-5 sm:px-6 py-5 text-left cursor-pointer fy-focus-inset"
                  >
                    <span className="text-[16px] sm:text-[17px] font-bold leading-[1.45] tracking-[-0.01em] text-[var(--lp-fg)]">
                      {item.question}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#08a35b] text-white transition-transform duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]',
                        isOpen && 'rotate-45'
                      )}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.4} />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-6">
                      <p className="border-l-[3px] border-[#c9f25b] pl-4 text-[14.5px] sm:text-[15px] leading-[1.65] text-[var(--lp-fg-soft)]">
                        {item.answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </m.section>
  );
}

export function LandingClosingCtaAndFooter({
  prefersReduced,
  demoRoleLoading,
  onLaunchDemo,
}: {
  prefersReduced: boolean;
  demoRoleLoading: 'OWNER' | 'STAFF' | null;
  onLaunchDemo: (role: 'OWNER' | 'STAFF') => void;
}) {
  return (
    <>
      <m.section {...getRevealProps(prefersReduced)} className="bg-[var(--lp-bg)] py-20 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-[28px] lp-dot-grid-emerald px-6 sm:px-10 md:px-14 pt-12 sm:pt-14 pb-0 text-white shadow-[0_30px_60px_-30px_rgb(8_163_91/0.55)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
              <div className="lg:col-span-7 pb-12 sm:pb-14">
                <h2 className="text-[36px] sm:text-[48px] lg:text-[58px] font-extrabold leading-[1.04] tracking-[-0.045em] text-white">
                  Lindungi margin kuliner Anda{' '}
                  <span className="text-[#c9f25b]">mulai hari ini.</span>
                </h2>
                <p className="mt-4 max-w-[48ch] text-[15.5px] sm:text-[17px] leading-[1.6] text-white/88">
                  Masuk langsung dengan satu klik untuk mencoba Dasbor Margin, Simulator
                  Price-Shock, Taka Copilot AI, dan Mode Dapur Staff terhubung ke Neon PostgreSQL.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={demoRoleLoading !== null}
                    onClick={() => onLaunchDemo('OWNER')}
                    className="lp-pill-lime cursor-pointer disabled:opacity-60 fy-focus-ring"
                  >
                    {demoRoleLoading === 'OWNER' && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Coba Demo Owner</span>
                    <span className="lp-pill-bubble bg-[#08140f] text-[#c9f25b]">
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                  </button>

                  <Link
                    to="/login?mode=register"
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-white/12 px-6 text-[15px] font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.32)] hover:bg-white/20 transition-colors fy-focus-ring"
                  >
                    <span>Buat Usaha Baru</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <p className="mt-6 font-mono text-[12px] text-white/75">
                  Traspac Competition 2027 · Go + React + Neon DB · Setup &lt; 5 Menit
                </p>
              </div>

              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <div className="w-full max-w-[348px] rounded-t-[36px] bg-[#04291a] px-5 pt-4 pb-6 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14),0_-10px_40px_-10px_rgb(4_41_26/0.6)]">
                  <div className="mx-auto flex items-center justify-center gap-1.5 rounded-full bg-[#02170e] px-3.5 py-1.5 font-mono text-[11px] text-white/75">
                    <Lock className="h-3 w-3 text-[#c9f25b]" />
                    <span>taka-murex.vercel.app</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <TakaLogoMark size={22} onDark />
                      <span className="text-[13.5px] font-semibold text-white">
                        Taka Mobile Web
                      </span>
                    </div>
                    <span className="rounded-full bg-[#c9f25b]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#c9f25b]">
                      RESPONSIF
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2.5">
                    <div className="rounded-[18px] bg-white/10 p-3.5 backdrop-blur-sm shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#c9f25b]">
                          <Activity className="h-3.5 w-3.5" />
                          Simulator Shock
                        </span>
                        <span className="font-mono text-white/70">AYAM +25% · CABAI +80%</span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-[1.45] text-white/92">
                        Margin Nasi Ayam Geprek turun ke{' '}
                        <strong className="font-mono text-[#fca5a5]">4,14% (KRITIS)</strong>. Opsi A
                        Ceiling Rp500: naikkan jual ke{' '}
                        <strong className="font-mono text-[#c9f25b]">Rp 24.000</strong>.
                      </p>
                    </div>

                    <div className="rounded-[18px] bg-white/8 p-3.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                          <ChefHat className="h-3.5 w-3.5 text-[#c9f25b]" />
                          Mode Dapur Staff
                        </span>
                        <span className="font-mono text-[#c9f25b]">0% HPP · 10x</span>
                      </div>
                      <p className="mt-1 text-[12px] leading-[1.45] text-white/80">
                        Dada Ayam Fillet: <span className="font-mono text-white">1.200 g</span> saji
                        (ambil mentah gudang{' '}
                        <span className="font-mono text-[#c9f25b]">1.500 g</span>).
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-4 gap-1 rounded-[14px] bg-[#02170e]/90 p-1.5 text-center font-mono text-[10px] text-white/65">
                    <span className="rounded-[10px] bg-white/12 py-1.5 font-semibold text-[#c9f25b]">
                      Dasbor
                    </span>
                    <span className="py-1.5">Simulasi</span>
                    <span className="py-1.5">Resep</span>
                    <span className="py-1.5">Bahan</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </m.section>

      <footer className="border-t border-[var(--lp-border)] bg-[var(--lp-bg)] pt-14 pb-10">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <TakaLogoMark size={34} />
                <span className="text-[19px] font-extrabold tracking-[-0.035em] text-[var(--lp-fg)]">
                  Taka
                </span>
              </div>
              <p className="mt-3 max-w-[38ch] text-[14px] leading-[1.6] text-[var(--lp-fg-soft)]">
                Platform intelijen HPP kuliner, normalisasi susut masak AP → EP, simulator lonjakan
                harga bahan baku, dan asisten Taka Copilot untuk UMKM &amp; TEFA SMK.
              </p>
              <a
                href="https://github.com/ALIFKA-HUB/taka"
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--lp-muted)] px-4 py-2 text-[13px] font-semibold text-[var(--lp-fg)] shadow-[inset_0_0_0_1px_var(--lp-border)] hover:bg-[var(--lp-mint-soft)] transition-colors fy-focus-ring"
              >
                <span>GitHub · ALIFKA-HUB/taka</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#08a35b]" />
              </a>
            </div>

            <div className="md:col-span-2">
              <p className="text-[13px] font-bold text-[var(--lp-fg)]">Produk</p>
              <ul className="mt-3.5 space-y-2.5 text-[14px] text-[var(--lp-fg-soft)]">
                <li>
                  <a href="#tantangan" className="hover:text-[var(--lp-fg)] transition-colors">
                    Tantangan HPP
                  </a>
                </li>
                <li>
                  <a href="#fitur" className="hover:text-[var(--lp-fg)] transition-colors">
                    Mesin Inti
                  </a>
                </li>
                <li>
                  <a href="#simulasi" className="hover:text-[var(--lp-fg)] transition-colors">
                    Simulasi Live
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[var(--lp-fg)] transition-colors">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-[13px] font-bold text-[var(--lp-fg)]">Akses Demo</p>
              <ul className="mt-3.5 space-y-2.5 text-[14px] text-[var(--lp-fg-soft)]">
                <li>
                  <button
                    type="button"
                    onClick={() => onLaunchDemo('OWNER')}
                    className="hover:text-[var(--lp-fg)] transition-colors cursor-pointer"
                  >
                    Dasbor Owner
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onLaunchDemo('STAFF')}
                    className="hover:text-[var(--lp-fg)] transition-colors cursor-pointer"
                  >
                    Mode Dapur Staff
                  </button>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[var(--lp-fg)] transition-colors">
                    Halaman Login
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-[13px] font-bold text-[var(--lp-fg)]">Dokumentasi Teknis</p>
              <ul className="mt-3.5 space-y-2.5 text-[14px] text-[var(--lp-fg-soft)]">
                <li>
                  <a
                    href="https://github.com/ALIFKA-HUB/taka/blob/main/docs/ARCHITECTURE.md"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--lp-fg)] transition-colors"
                  >
                    Arsitektur &amp; ERD
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/ALIFKA-HUB/taka/blob/main/docs/SECURITY.md"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--lp-fg)] transition-colors"
                  >
                    Peta Keamanan
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/ALIFKA-HUB/taka/blob/main/DESIGN.md"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--lp-fg)] transition-colors"
                  >
                    DESIGN.md System
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/ALIFKA-HUB/taka/blob/main/README.md"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--lp-fg)] transition-colors"
                  >
                    Panduan Setup Lokal
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[var(--lp-border)] pt-6 flex flex-wrap items-center justify-between gap-4 text-[12.5px] text-[var(--lp-fg-faint)]">
            <span>© 2026 Taka · Intelijen HPP Kuliner UMKM &amp; TEFA SMK</span>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--lp-fg-soft)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#08a35b]" />
                HttpOnly · CSRF · RBAC
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#05663a] dark:text-[#7bd93a]">
                <span className="h-2 w-2 rounded-full bg-[#08a35b]" />
                All systems operational
              </span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
