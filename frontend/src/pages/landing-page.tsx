import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChefHat,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { TakaLogoMark, type TakaMood } from '@/components/brand/taka-mascot';
import { TakaMascot3D, type TakaTrick } from '@/components/brand/taka-mascot-3d';
import { ThemeToggleButton } from '@/components/ui/theme-toggle-button';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { HeroShowcaseWindow } from '@/features/landing/components/hero-showcase-window';
import {
  ArchitectureHubSection,
  CapabilityBentoSection,
  PainScatterSection,
} from '@/features/landing/components/landing-animated-sections';
import { MiniShockPreview } from '@/features/landing/components/mini-shock-preview';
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
      'Bahan mentah yang dibeli di pasar (As Purchased) menyusut saat dikupas, dibuang tulang, atau digoreng menjadi berat siap saji (Edible Portion). Jika 1 kg dada ayam seharga Rp 42.000 hanya menyisakan 800 g matang (yield 80%), biaya efektif riilnya menjadi Rp 52,5/g atau 25% lebih mahal. Taka mengonversi ini otomatis dengan aritmetika desimal eksak.',
    keywords: 'yield susut ap ep ayam hpp rendemen desimal',
  },
  {
    id: 'rbac',
    question: 'Apakah staf dapur benar-benar tidak bisa melihat modal dan margin?',
    answer:
      'Benar. Isolasi peran RBAC ditegakkan langsung di backend Go dan DTO respons API. Akun STAFF diblokir 403 pada seluruh endpoint finansial, dan endpoint dapur (/api/v1/staff/recipes) hanya mengirim gramasi takaran, batch scaling 1x sampai 50x, serta catatan SOP tanpa field HPP, harga beli, atau margin.',
    keywords: 'staff dapur rbac hpp bocor modal keamanan isolasi',
  },
  {
    id: 'copilot',
    question: 'Apakah Taka Copilot AI tetap jalan tanpa kunci API Gemini?',
    answer:
      'Ya. Taka Copilot memakai arsitektur hybrid. Jika GEMINI_API_KEY dikonfigurasi di server, narasi diperkaya model Gemini. Jika kosong atau sedang offline, mesin analitik deterministik di backend Go tetap menjawab cepat langsung dari data resep, sensitivitas bahan, dan simulasi Neon PostgreSQL.',
    keywords: 'copilot ai gemini offline local analytics hybrid',
  },
  {
    id: 'recommendation',
    question: 'Bagaimana Taka menghitung Opsi A (Ceiling Rp500) dan Opsi B (Gramasi)?',
    answer:
      'Opsi A mencari harga jual ideal untuk memulihkan target margin (misal 30%) lalu membulatkannya ke atas ke kelipatan Rp 500 terdekat agar tetap natural di daftar menu. Opsi B menghitung pengurangan gramasi bahan paling dominan dengan batas kualitas kuliner maksimal 20% agar porsi tidak mengecewakan pelanggan.',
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

const HERO_MOODS: Array<{ id: TakaMood; label: string; line: string; trick: TakaTrick }> = [
  {
    id: 'happy',
    label: 'Senang',
    line: 'Margin sehat di atas 30%! Klik atau putar aku buat lihat trik.',
    trick: 'double-bounce',
  },
  {
    id: 'thinking',
    label: 'Mikir',
    line: 'Lagi menimbang susut ayam 80% dan titik impas bulanan...',
    trick: 'weigh-check',
  },
  {
    id: 'alert',
    label: 'Waspada',
    line: 'Harga ayam mulai naik +25%! Siapkan Opsi A Ceiling Rp 500.',
    trick: 'wave-balance',
  },
  {
    id: 'panic',
    label: 'Panik',
    line: 'Cabai +80%! Margin menu kritis, ayo koreksi harga sekarang!',
    trick: 'spin-hop',
  },
];

const TRICK_LINES: Record<TakaTrick, { badge: string; line: string }> = {
  'spin-hop': {
    badge: 'Putar 360°',
    line: 'Wiuuu! Siap jaga margin katalog dari lonjakan pasar.',
  },
  'wave-balance': {
    badge: 'Joget Timbangan',
    line: 'Timbangan daun seimbang, HPP dan harga jual ikut tenang!',
  },
  'double-bounce': {
    badge: 'Lompat Ganda',
    line: 'Boing-boing! Semua 5 menu terpantau dengan desimal eksak.',
  },
  'peek-wink': {
    badge: 'Kedip Rahasia',
    line: 'Psst... di Mode Dapur, staf tetap 0% melihat angka HPP!',
  },
  'weigh-check': {
    badge: 'Timbang AP → EP',
    line: '1 kg ayam mentah = 800 g siap saji. Semua susut tercatat!',
  },
};

function MaskedWordLine({
  words,
  startIndex = 0,
  reduced = false,
  align = 'center',
}: {
  words: Array<{ text: string; gradient?: boolean }>;
  startIndex?: number;
  reduced?: boolean;
  align?: 'center' | 'left';
}) {
  return (
    <span
      className={cn(
        'flex flex-wrap gap-x-[0.25em]',
        align === 'left' ? 'justify-center lg:justify-start' : 'justify-center'
      )}
    >
      {words.map((item, idx) => (
        <span
          key={`${item.text}-${idx}`}
          className="inline-block overflow-hidden align-bottom pb-[0.06em]"
        >
          <motion.span
            initial={reduced ? false : { y: '108%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{
              duration: 0.55,
              delay: (startIndex + idx) * 0.045,
              ease: EASE_OUT,
            }}
            className={cn('inline-block', item.gradient && 'lp-grad-text')}
          >
            {item.text}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = Boolean(useReducedMotion());
  const [demoRoleLoading, setDemoRoleLoading] = useState<'OWNER' | 'STAFF' | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string>('yield');
  const [heroMood, setHeroMood] = useState<TakaMood>('happy');
  const [heroBubble, setHeroBubble] = useState<{ badge: string; line: string }>({
    badge: 'Taka 3D Live',
    line: 'Klik aku buat lihat 5 trik animasi, atau drag buat putar 360°!',
  });
  const [heroTrickSignal, setHeroTrickSignal] = useState<{ id: number; trick?: TakaTrick } | null>(
    null
  );
  const heroTrickSeq = useRef(0);
  const skipNextTrickBubble = useRef(false);

  const handleHeroTrick = useCallback((trick: TakaTrick) => {
    if (skipNextTrickBubble.current) {
      skipNextTrickBubble.current = false;
      return;
    }
    setHeroBubble(TRICK_LINES[trick]);
  }, []);

  const triggerHeroTrick = (trick?: TakaTrick) => {
    heroTrickSeq.current += 1;
    setHeroTrickSignal({ id: heroTrickSeq.current, trick });
  };

  const selectHeroMood = (moodOption: (typeof HERO_MOODS)[number]) => {
    setHeroMood(moodOption.id);
    setHeroBubble({ badge: `Mood ${moodOption.label}`, line: moodOption.line });
    skipNextTrickBubble.current = true;
    triggerHeroTrick(moodOption.trick);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const launchDemo = async (role: 'OWNER' | 'STAFF') => {
    if (user && user.role === role) {
      navigate(role === 'OWNER' ? '/dashboard' : '/recipes');
      return;
    }
    setDemoRoleLoading(role);
    try {
      const email = role === 'OWNER' ? 'owner@takarmargin.id' : 'staff@takarmargin.id';
      const authed = await login(email, 'TakarDemo2027!');
      toast.success(`Masuk sebagai ${authed.name}`);
      navigate(authed.role === 'OWNER' ? '/dashboard' : '/recipes');
    } catch {
      toast.error('Gagal masuk otomatis. Mengalihkan ke halaman login.');
      navigate('/login');
    } finally {
      setDemoRoleLoading(null);
    }
  };

  const revealMotion = prefersReduced
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.16 },
        transition: { duration: 0.5, ease: EASE_OUT },
      };

  return (
    <div className="lp-root min-h-[100dvh] font-sans antialiased">
      {/* BAND 1A: Sticky Frosted Navigation Header (76px) */}
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 h-[76px] transition-[background-color,box-shadow,backdrop-filter] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
          scrolled
            ? 'bg-[var(--lp-bg)]/88 backdrop-blur-md shadow-[0_1px_0_0_var(--lp-border),0_12px_30px_-22px_rgb(8_20_15/0.24)]'
            : 'bg-transparent'
        )}
      >
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl py-1 fy-focus-ring"
            aria-label="Beranda Taka"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#08a35b] shadow-[0_8px_18px_-8px_rgb(8_163_91/0.7)]">
              <TakaLogoMark size={20} onDark />
            </span>
            <span className="text-[19px] font-extrabold tracking-[-0.035em] text-[var(--lp-fg)]">
              Taka
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama landing page"
            className="hidden md:flex items-center gap-7 text-[14.5px] font-medium text-[var(--lp-fg-soft)]"
          >
            <a href="#tantangan" className="hover:text-[var(--lp-fg)] transition-colors">
              Tantangan
            </a>
            <a href="#fitur" className="hover:text-[var(--lp-fg)] transition-colors">
              Mesin Inti
            </a>
            <a href="#simulasi" className="hover:text-[var(--lp-fg)] transition-colors">
              Simulasi Live
            </a>
            <a href="#keamanan" className="hover:text-[var(--lp-fg)] transition-colors">
              Keamanan
            </a>
            <a href="#faq" className="hover:text-[var(--lp-fg)] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggleButton
              className="h-10 w-10 md:h-10 md:w-10 bg-[var(--lp-bg)] text-[var(--lp-fg)] shadow-[var(--lp-shadow-pill)]"
              iconClassName="h-[17px] w-[17px]"
            />
            {user ? (
              <Link
                to={user.role === 'OWNER' ? '/dashboard' : '/recipes'}
                className="lp-pill-primary !h-10 !pl-4 !pr-1.5 !text-[13.5px] fy-focus-ring"
              >
                <span>Buka Aplikasi</span>
                <span className="lp-pill-bubble !h-7 !w-7 bg-white/22 text-white">
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex h-10 items-center px-3 text-[14px] font-semibold text-[var(--lp-fg)] hover:text-[#08a35b] transition-colors rounded-full fy-focus-ring"
                >
                  Masuk
                </Link>
                <button
                  type="button"
                  disabled={demoRoleLoading !== null}
                  onClick={() => void launchDemo('OWNER')}
                  className="lp-pill-primary !h-10 !pl-4 !pr-1.5 !text-[13.5px] cursor-pointer disabled:opacity-60 fy-focus-ring"
                >
                  {demoRoleLoading === 'OWNER' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  <span>Coba Demo</span>
                  <span className="lp-pill-bubble !h-7 !w-7 bg-white/22 text-white">
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* BAND 1B: Luminous Dot-Grid Hero + Prominent 3D Taka Mascot Spotlight + Floating Showcase */}
        <section className="relative overflow-hidden bg-[var(--lp-bg)] lp-dot-grid pt-[104px] sm:pt-[118px] pb-20 sm:pb-28">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
              {/* Left 7 Cols: Editorial Copy & Dual Pill CTAs */}
              <div className="lg:col-span-7 text-center lg:text-left">
                {/* Announcement Pill */}
                <motion.a
                  href="#simulasi"
                  initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: EASE_OUT }}
                  className="inline-flex items-center gap-2.5 rounded-full bg-[var(--lp-bg)] py-1.5 pl-1.5 pr-3.5 text-[12.5px] font-medium text-[var(--lp-fg)] shadow-[var(--lp-shadow-pill)] hover:brightness-98 transition-[filter] fy-focus-ring"
                >
                  <span className="rounded-full bg-[#08a35b] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Baru
                  </span>
                  <span>Taka Copilot AI &amp; Maskot 3D interaktif kini aktif</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#08a35b]" />
                </motion.a>

                {/* Masked Word-by-Word 800 Display Headline (2 crisp balanced lines) */}
                <h1 className="mt-6 text-[36px] sm:text-[50px] lg:text-[48px] xl:text-[56px] font-extrabold leading-[1.05] tracking-[-0.044em] text-[var(--lp-fg)]">
                  <MaskedWordLine
                    words={[{ text: 'Tutup' }, { text: 'bocor' }, { text: 'margin' }]}
                    startIndex={0}
                    reduced={prefersReduced}
                    align="left"
                  />
                  <MaskedWordLine
                    words={[
                      { text: 'dengan' },
                      { text: 'intelijen', gradient: true },
                      { text: 'HPP.', gradient: true },
                    ]}
                    startIndex={3}
                    reduced={prefersReduced}
                    align="left"
                  />
                </h1>

                {/* Subheadline */}
                <motion.p
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.22, ease: EASE_OUT }}
                  className="mx-auto lg:mx-0 mt-5 max-w-[52ch] text-[15.5px] sm:text-[17px] leading-[1.6] text-[var(--lp-fg-soft)]"
                >
                  Hitung susut masak AP → EP secara eksak, uji lonjakan harga bahan baku 60fps, dan
                  pisahkan rahasia modal dari takaran dapur lewat RBAC.
                </motion.p>

                {/* Dual Signature Pill CTAs with Rotating Arrow Bubbles */}
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.3, ease: EASE_OUT }}
                  className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3.5"
                >
                  <button
                    type="button"
                    disabled={demoRoleLoading !== null}
                    onClick={() => void launchDemo('OWNER')}
                    className="lp-pill-primary cursor-pointer disabled:opacity-60 fy-focus-ring"
                  >
                    {demoRoleLoading === 'OWNER' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    <span>Coba Demo Owner (1 Klik)</span>
                    <span className="lp-pill-bubble bg-white/22 text-white">
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={demoRoleLoading !== null}
                    onClick={() => void launchDemo('STAFF')}
                    className="lp-pill-secondary cursor-pointer disabled:opacity-60 fy-focus-ring"
                  >
                    {demoRoleLoading === 'STAFF' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#08a35b]" />
                    ) : (
                      <ChefHat className="h-4 w-4 text-[#08a35b]" />
                    )}
                    <span>Mode Dapur Staff</span>
                    <span className="lp-pill-bubble bg-[var(--lp-mint-soft)] text-[#08a35b] dark:text-[#7bd93a]">
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                  </button>
                </motion.div>

                {/* Verified Stack Proof Line */}
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.45, delay: 0.38, ease: EASE_OUT }}
                  className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 font-mono text-[12px] text-[var(--lp-fg-faint)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#08a35b]" />
                    Go + PostgreSQL Neon
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#08a35b]" />
                    Aritmetika Desimal Eksak
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#08a35b]" />
                    RBAC 0% Bocor HPP
                  </span>
                </motion.div>
              </div>

              {/* Right 5 Cols: Flagship Interactive 3D Taka Mascot Spotlight */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT }}
                className="lg:col-span-5 relative flex flex-col items-center"
              >
                {/* Luminous Emerald-Lime Aura Halo behind pure 3D figurine */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-radial from-[#7bd93a]/30 via-[#08a35b]/16 to-transparent blur-2xl dark:from-[#19c46e]/22 dark:via-[#08a35b]/12"
                />

                {/* Live Interactive Speech Bubble */}
                <div className="mb-2 min-h-[64px] w-full max-w-[340px] flex items-end justify-center">
                  <motion.div
                    key={`${heroBubble.badge}:${heroBubble.line}`}
                    data-testid="hero-mascot-bubble"
                    initial={prefersReduced ? false : { opacity: 0, y: 5, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="relative rounded-[18px] bg-[var(--lp-bg)] px-4 py-2.5 text-center shadow-[var(--lp-shadow-card)]"
                  >
                    <div className="flex items-center justify-center gap-1.5 font-mono text-[10.5px] font-medium uppercase text-[#05663a] dark:text-[#7bd93a]">
                      <Sparkles className="h-3 w-3" />
                      <span>{heroBubble.badge}</span>
                    </div>
                    <p className="mt-0.5 text-[12.5px] font-medium leading-[1.4] text-[var(--lp-fg)]">
                      {heroBubble.line}
                    </p>
                  </motion.div>
                </div>

                {/* Pure Frameless Giant 3D Taka Figurine */}
                <div className="relative flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 bottom-2 h-10 rounded-full bg-radial from-[#08a35b]/25 to-transparent blur-md dark:from-[#19c46e]/25"
                  />
                  <TakaMascot3D
                    mood={heroMood}
                    size={212}
                    width={236}
                    trackWindowPointer
                    onTrick={handleHeroTrick}
                    trickSignal={heroTrickSignal}
                    label="Maskot 3D Taka interaktif. Klik untuk melihat trik animasi atau geser untuk memutar."
                  />
                </div>

                {/* Interactive Mood Switcher + Trick Playground Bar */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Pilih ekspresi maskot Taka"
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--lp-bg)] p-1 shadow-[var(--lp-shadow-pill)]"
                  >
                    {HERO_MOODS.map(item => {
                      const active = heroMood === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => selectHeroMood(item)}
                          className={cn(
                            'rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer fy-focus-ring',
                            active
                              ? 'bg-[#08140f] text-white dark:bg-[#19c46e] dark:text-[#04291a]'
                              : 'text-[var(--lp-fg-soft)] hover:text-[var(--lp-fg)]'
                          )}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerHeroTrick()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#c9f25b] px-3.5 py-2 text-[11.5px] font-bold text-[#08140f] shadow-[0_8px_18px_-10px_rgb(8_20_15/0.4)] hover:bg-[#d6f778] active:scale-95 transition-[background-color,transform] cursor-pointer fy-focus-ring"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Coba Trik</span>
                  </button>
                </div>

                <p className="mt-2 font-mono text-[11px] text-[var(--lp-fg-faint)]">
                  Klik untuk 5 trik animasi · Drag untuk putar 360°
                </p>
              </motion.div>
            </div>

            {/* Floating Interactive Hero Product Window (Astra 6.3) */}
            <div className="mt-12 sm:mt-16">
              <HeroShowcaseWindow
                onLaunchOwnerDemo={() => void launchDemo('OWNER')}
                demoLoading={demoRoleLoading === 'OWNER'}
              />
            </div>
          </div>
        </section>

        {/* BAND 2: Operational Pain-Point Scatter (Astra 6.3) */}
        <PainScatterSection />

        {/* BAND 3: Four Core Capabilities 2x2 Animated Bento Grid (Astra 6.3) */}
        <CapabilityBentoSection />

        {/* BAND 4: Live Interactive Mini Price-Shock Workbench */}
        <motion.section
          id="simulasi"
          {...revealMotion}
          className="bg-[var(--lp-muted)] py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="mx-auto max-w-[680px] text-center mb-12">
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--lp-fg)] shadow-[var(--lp-shadow-pill)]">
                <span className="h-2 w-2 rounded-full bg-[#08a35b]" />
                <span>Simulasi langsung</span>
              </span>
              <h2 className="mt-5 text-[34px] sm:text-[46px] lg:text-[54px] font-extrabold leading-[1.06] tracking-[-0.04em] text-[var(--lp-fg)]">
                Uji dampak harga pasar <span className="lp-grad-text">sebelum login.</span>
              </h2>
              <p className="mt-4 text-[15.5px] sm:text-[17px] leading-[1.6] text-[var(--lp-fg-soft)]">
                Geser persentase lonjakan ayam dan cabai di bawah ini. Lihat HPP riil, status
                margin, dan saran harga bulat Rp 500 diperbarui seketika.
              </p>
            </div>

            <MiniShockPreview
              onTryOwnerDemo={() => void launchDemo('OWNER')}
              demoLoading={demoRoleLoading === 'OWNER'}
            />
          </div>
        </motion.section>

        {/* BAND 5: Luminous Emerald Dot-Grid Spotlight Band (4-Step Workflow + Pine Telemetry) */}
        <motion.section
          id="tahapan"
          {...revealMotion}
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

            {/* 4 Step Cards */}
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

            {/* Dark Pine Telemetry Strip */}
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
                disabled={demoRoleLoading !== null}
                onClick={() => void launchDemo('OWNER')}
                className="lp-pill-lime cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                <span>Jalankan Demo Sekarang</span>
                <span className="lp-pill-bubble bg-[#08140f] text-[#c9f25b]">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                </span>
              </button>
            </div>
          </div>
        </motion.section>

        {/* BAND 6: Architecture & Security Stack Hub (Astra 6.3) */}
        <ArchitectureHubSection />

        {/* BAND 7: Searchable Expandable FAQ with 3px Lime Accent Bar */}
        <motion.section id="faq" {...revealMotion} className="bg-[var(--lp-muted)] py-20 sm:py-28">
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

            {/* Search Pill Input */}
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

            {/* Accordion Rows */}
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
        </motion.section>

        {/* BAND 8A: Closing Emerald Dot-Grid CTA Banner + Dark Pine Mobile Notification Stage */}
        <motion.section {...revealMotion} className="bg-[var(--lp-bg)] py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="relative overflow-hidden rounded-[28px] lp-dot-grid-emerald px-6 sm:px-10 md:px-14 pt-12 sm:pt-14 pb-0 text-white shadow-[0_30px_60px_-30px_rgb(8_163_91/0.55)]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
                {/* Left Copy & CTAs */}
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
                      onClick={() => void launchDemo('OWNER')}
                      className="lp-pill-lime cursor-pointer disabled:opacity-60 fy-focus-ring"
                    >
                      {demoRoleLoading === 'OWNER' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : null}
                      <span>Coba Demo Owner</span>
                      <span className="lp-pill-bubble bg-[#08140f] text-[#c9f25b]">
                        <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                      </span>
                    </button>

                    <Link
                      to="/login"
                      className="inline-flex h-12 items-center gap-2 rounded-full bg-white/12 px-6 text-[15px] font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.32)] hover:bg-white/20 transition-colors fy-focus-ring"
                    >
                      <span>Halaman Login</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  <p className="mt-6 font-mono text-[12px] text-white/75">
                    Traspac Competition 2027 · Go + React + Neon DB · Setup &lt; 5 Menit
                  </p>
                </div>

                {/* Right Dark Pine Mobile Alert Hardware Preview */}
                <div className="lg:col-span-5 flex justify-center lg:justify-end">
                  <div className="w-full max-w-[340px] rounded-t-[40px] bg-[#04291a] px-6 pt-5 pb-8 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14),0_-10px_40px_-10px_rgb(4_41_26/0.6)]">
                    {/* Dynamic Notch */}
                    <div className="mx-auto h-5 w-24 rounded-full bg-[#02170e]" />
                    <div className="mt-5 text-center">
                      <p className="font-mono text-[11px] text-white/65">Senin, 28 Desember</p>
                      <p className="mt-0.5 text-[42px] font-extrabold leading-none tracking-[-0.04em] text-white num-tabular">
                        07:02
                      </p>
                    </div>

                    {/* Stacked Notification Cards */}
                    <div className="mt-6 space-y-2.5">
                      <div className="rounded-[18px] bg-white/10 p-3.5 backdrop-blur-sm shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#c9f25b]">
                            <Bell className="h-3 w-3" />
                            Taka Alert · 06:45
                          </span>
                          <span className="font-mono text-white/60">AYAM +25%</span>
                        </div>
                        <p className="mt-1.5 text-[12.5px] leading-[1.45] text-white/92">
                          Margin Nasi Ayam Geprek turun ke 17,2%. Opsi A siap: naikkan harga ke Rp
                          19.000 (+Rp 1.500).
                        </p>
                      </div>

                      <div className="rounded-[18px] bg-white/8 p-3.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                            <Sparkles className="h-3 w-3 text-[#c9f25b]" />
                            Mode Dapur · Siap
                          </span>
                          <span className="font-mono text-[#c9f25b]">0% HPP</span>
                        </div>
                        <p className="mt-1 text-[12px] text-white/78">
                          Batch 25 porsi katering terkalibrasi otomatis untuk tim dapur pagi.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      </main>

      {/* BAND 8B: Crisp Four-Column Editorial Footer */}
      <footer className="border-t border-[var(--lp-border)] bg-[var(--lp-bg)] pt-14 pb-10">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#08a35b]">
                  <TakaLogoMark size={20} onDark />
                </span>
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
                    onClick={() => void launchDemo('OWNER')}
                    className="hover:text-[var(--lp-fg)] transition-colors cursor-pointer"
                  >
                    Dasbor Owner
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => void launchDemo('STAFF')}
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
    </div>
  );
}
