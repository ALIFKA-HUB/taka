import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Check,
  ChefHat,
  Database,
  History,
  Layers,
  Loader2,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import { TakaLogoMark, TakaMascot } from '@/components/brand/taka-mascot';
import { ThemeToggleButton } from '@/components/ui/theme-toggle-button';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { MiniShockPreview } from '@/features/landing/components/mini-shock-preview';

const CAPABILITY_STRIP = [
  { label: 'Aritmetika Desimal', sub: 'shopspring/decimal', icon: Calculator },
  { label: 'Yield-Loss AP → EP', sub: 'Susut masak presisi', icon: Scale },
  { label: 'Price-Shock 60fps', sub: 'Simulasi real-time', icon: Activity },
  { label: 'Taka Copilot AI', sub: 'Hybrid DB + Gemini', icon: Sparkles },
  { label: 'Isolasi RBAC Staff', sub: '0% kebocoran HPP', icon: ChefHat },
  { label: 'ACID Price Ledger', sub: 'Row lock PostgreSQL', icon: History },
];

const MANUAL_PAIN_POINTS = [
  'Susut kupas, tulang, dan goreng 15-25% sering terlewat',
  'Harga ayam & cabai melonjak, baru sadar saat tutup buku',
  'File spreadsheet tersebar; staf dapur ikut melihat HPP rahasia',
  'Naik harga jual asal tebak tanpa hitung BEP porsi bulanan',
  'Riwayat kenaikan harga supplier hilang di chat WhatsApp',
];

const TAKA_ENGINE_PILLARS = [
  {
    title: 'Konversi Susut AP → EP Otomatis',
    desc: 'Harga beli bahan mentah langsung dinormalisasi terhadap rendemen dapur menjadi biaya efektif per gram atau ml.',
    badge: 'Presisi Desimal',
  },
  {
    title: 'Simulator Shock & Rekomendasi Dual-Opsi',
    desc: 'Uji kenaikan beberapa bahan sekaligus dan dapatkan saran Opsi A (Ceiling Rp500) serta Opsi B (Efisiensi Gramasi).',
    badge: 'Ceiling Rp500',
  },
  {
    title: 'Taka Copilot & Isolasi Peran Dapur',
    desc: 'Pemilik konsultasi margin berbasis data Neon DB asli, sementara staf dapur hanya melihat takaran bersih dan batch scaling.',
    badge: 'RBAC Terisolasi',
  },
];

const MATURITY_LEVELS = [
  {
    level: 'L1',
    title: 'Master Bahan & Yield',
    desc: 'Catat harga beli, satuan, dan persentase rendemen dapur secara terstruktur.',
    heightClass: 'md:min-h-[146px]',
    featured: false,
  },
  {
    level: 'L2',
    title: 'Resep & BOM Eksak',
    desc: 'Rakit komposisi porsi, kemasan, overhead, hingga target margin dan BEP.',
    heightClass: 'md:min-h-[188px]',
    featured: false,
  },
  {
    level: 'L3',
    title: 'Simulator Price-Shock',
    desc: 'Deteksi menu kritis sebelum merugi dan jalankan penyesuaian harga terukur.',
    heightClass: 'md:min-h-[234px]',
    featured: false,
  },
  {
    level: 'L4',
    title: 'Copilot & Operasi Tim',
    desc: 'Owner memantau strategi margin bersama AI, staf dapur mengeksekusi batch porsi tanpa ekspos HPP.',
    heightClass: 'md:min-h-[282px]',
    featured: true,
  },
];

const GOVERNANCE_PILLS = [
  { label: 'Cookie HttpOnly + SameSite', icon: Lock },
  { label: 'CSRF Origin Guard', icon: ShieldCheck },
  { label: 'RBAC Owner & Staff', icon: Layers },
  { label: 'Row Lock FOR UPDATE', icon: History },
  { label: 'Neon Serverless DB', icon: Database },
];

const EASE_BOTANICAL = [0.22, 1, 0.36, 1] as const;

export function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const [demoRoleLoading, setDemoRoleLoading] = useState<'OWNER' | 'STAFF' | null>(null);

  const launchDemo = async (role: 'OWNER' | 'STAFF') => {
    if (user) {
      if (user.role === role) {
        navigate(role === 'OWNER' ? '/dashboard' : '/recipes');
        return;
      }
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
        transition: { duration: 0.55, ease: EASE_BOTANICAL },
      };

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] text-[var(--foreground)] p-2.5 sm:p-3.5 md:p-[14px]">
      <div className="mx-auto max-w-[1380px] space-y-[14px]">
        {/* SECTION 1: Hero & Navigation (Relevance AI 01-section architecture in Botanical Forest Canopy) */}
        <section className="relative isolate overflow-hidden rounded-[26px] bg-[#071d12] text-[#eef6f1] shadow-[var(--shadow-swirl)]">
          {/* Botanical canopy gradient + subtle concentric horizon glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                'radial-gradient(62% 52% at 50% 82%, rgb(125 170 141 / 0.52) 0%, rgb(29 115 71 / 0.44) 38%, transparent 72%), radial-gradient(85% 55% at 50% 0%, #071d12 0%, #0d3521 55%, #165736 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 opacity-30"
            style={{
              background:
                'repeating-radial-gradient(circle at 50% 92%, transparent 0 22px, rgb(185 230 203 / 0.16) 23px 24px)',
            }}
          />

          {/* Top Navigation Bar */}
          <header className="relative z-20 mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8 md:px-10 pt-5 pb-4">
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-xl py-1 fy-focus-ring"
              aria-label="Beranda Taka"
            >
              <TakaLogoMark size={32} onDark />
              <span className="text-[20px] font-semibold tracking-[-0.035em] text-[#f1f8f3]">
                Taka
              </span>
            </Link>

            <nav
              aria-label="Navigasi landing page"
              className="hidden md:flex items-center gap-7 text-[14px] font-normal text-[#d5e9dc]"
            >
              <a href="#tantangan" className="hover:text-[#f1f8f3] transition-colors">
                Tantangan
              </a>
              <a href="#simulasi" className="hover:text-[#f1f8f3] transition-colors">
                Simulasi Live
              </a>
              <a href="#tahapan" className="hover:text-[#f1f8f3] transition-colors">
                Cara Kerja
              </a>
              <a href="#keamanan" className="hover:text-[#f1f8f3] transition-colors">
                Keamanan
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <ThemeToggleButton
                className="h-10 w-10 md:h-10 md:w-10 bg-[#f1f8f3]/12 text-[#f1f8f3] hover:bg-[#f1f8f3]/20 shadow-[inset_0_0_0_1px_rgb(185_230_203/0.25)]"
                iconClassName="h-[17px] w-[17px]"
              />
              {user ? (
                <Link
                  to={user.role === 'OWNER' ? '/dashboard' : '/recipes'}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#f1f8f3] px-4 text-[13.5px] font-semibold text-[#0d3521] hover:bg-[#e2ece5] transition-colors fy-focus-ring"
                >
                  <span>Buka Aplikasi</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="hidden sm:inline-flex h-10 items-center px-3 text-[13.5px] font-medium text-[#d5e9dc] hover:text-[#f1f8f3] transition-colors rounded-full fy-focus-ring"
                  >
                    Masuk
                  </Link>
                  <button
                    type="button"
                    disabled={demoRoleLoading !== null}
                    onClick={() => void launchDemo('OWNER')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#f1f8f3] px-4 text-[13.5px] font-semibold text-[#0d3521] hover:bg-[#e2ece5] transition-colors cursor-pointer disabled:opacity-60 fy-focus-ring"
                  >
                    {demoRoleLoading === 'OWNER' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    <span>Coba Demo</span>
                  </button>
                </>
              )}
            </div>
          </header>

          {/* Center Hero Content */}
          <div className="relative z-10 mx-auto max-w-[920px] px-5 sm:px-8 pt-10 sm:pt-14 md:pt-16 pb-32 sm:pb-36 md:pb-40 text-center">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_BOTANICAL }}
              className="inline-flex items-center gap-2 rounded-full bg-[#f1f8f3]/10 px-3.5 py-1.5 text-[12px] font-medium text-[#b9e6cb] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.28)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Intelijen HPP Kuliner · UMKM &amp; TEFA SMK</span>
            </motion.div>

            <motion.h1
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.06, ease: EASE_BOTANICAL }}
              className="mt-6 text-[34px] sm:text-[48px] md:text-[56px] font-semibold tracking-[-0.038em] leading-[1.06] text-[#f1f8f3]"
            >
              Jaga margin kuliner
              <br />
              sebelum pasar melonjak.
            </motion.h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12, ease: EASE_BOTANICAL }}
              className="mx-auto mt-5 max-w-[58ch] text-[15px] sm:text-[16.5px] leading-[1.55] text-[#d4eadb]"
            >
              Ubah pencatatan bahan baku menjadi sistem pelindung laba. Taka menghitung susut masak
              AP→EP secara eksak, mensimulasikan lonjakan harga pasar, dan mendampingi keputusan
              harga lewat Taka Copilot.
            </motion.p>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.18, ease: EASE_BOTANICAL }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <button
                type="button"
                disabled={demoRoleLoading !== null}
                onClick={() => void launchDemo('OWNER')}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#f1f8f3] px-6 text-[14.5px] font-semibold text-[#0d3521] hover:bg-[#e2ece5] transition-colors cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                {demoRoleLoading === 'OWNER' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>Coba Demo Owner (1 Klik)</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={demoRoleLoading !== null}
                onClick={() => void launchDemo('STAFF')}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#f1f8f3]/12 px-6 text-[14.5px] font-medium text-[#f1f8f3] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.35)] hover:bg-[#f1f8f3]/20 transition-colors cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                {demoRoleLoading === 'STAFF' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ChefHat className="h-4 w-4 text-[#b9e6cb]" />
                )}
                <span>Coba Mode Dapur Staff</span>
              </button>
            </motion.div>
          </div>

          {/* Layered Botanical Horizon Waves + Peeking Taka Mascot (echoing Relevance AI 01-section) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[155px] sm:h-[185px]">
            {/* Back misty sage wave */}
            <svg
              viewBox="0 0 1440 200"
              preserveAspectRatio="none"
              className="absolute inset-x-0 bottom-0 h-full w-full"
              aria-hidden="true"
            >
              <path
                d="M0,74 C280,18 520,96 780,68 C1040,40 1240,22 1440,66 L1440,200 L0,200 Z"
                fill="#7daa8d"
                fillOpacity="0.28"
              />
              <path
                d="M0,104 C320,66 560,126 860,96 C1120,70 1280,82 1440,104 L1440,200 L0,200 Z"
                fill="#43865f"
                fillOpacity="0.46"
              />
            </svg>

            {/* Peeking Taka Mascot rising right from behind the foreground forest ridge */}
            <motion.div
              initial={prefersReduced ? false : { y: 26, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.22, ease: EASE_BOTANICAL }}
              className="pointer-events-auto absolute left-1/2 bottom-[24px] sm:bottom-[30px] -translate-x-1/2 z-10 flex flex-col items-center"
            >
              <div className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5">
                <TakaMascot mood="happy" size={88} onDark label="Maskot Taka menyapa di beranda" />
              </div>
            </motion.div>

            {/* Foreground deep forest wave crest */}
            <svg
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              className="absolute inset-x-0 bottom-0 z-20 h-[62px] sm:h-[74px] w-full"
              aria-hidden="true"
            >
              <path
                d="M0,36 C310,82 540,12 820,46 C1080,76 1270,22 1440,42 L1440,120 L0,120 Z"
                fill="#165736"
                fillOpacity="0.88"
              />
              <path
                d="M0,66 C340,34 610,88 920,62 C1170,42 1320,62 1440,54 L1440,120 L0,120 Z"
                fill="#0d3521"
              />
            </svg>
          </div>
        </section>

        {/* SECTION 2: Capability Strip (Relevance AI 02-section clean divided horizontal grid) */}
        <motion.section
          {...revealMotion}
          className="rounded-[26px] bg-[var(--muted)] px-5 sm:px-8 md:px-10 py-8 sm:py-10"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <p className="text-[14.5px] font-medium text-[var(--foreground)]">
                Dirancang khusus untuk operasional UMKM kuliner &amp; TEFA SMK
              </p>
              <a
                href="#simulasi"
                className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[var(--fy-accent-ink)] hover:underline"
              >
                <span>Coba simulator interaktif</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 overflow-hidden rounded-[20px] bg-[var(--card)] shadow-[var(--shadow-card)] divide-x divide-y divide-[var(--border)]">
              {CAPABILITY_STRIP.map(item => (
                <div
                  key={item.label}
                  className="group relative flex flex-col justify-between p-4 sm:p-5 min-h-[108px] transition-colors hover:bg-[var(--fy-100)]/45"
                >
                  <div className="flex items-center justify-between">
                    <item.icon className="h-4 w-4 text-[var(--fy-accent-ink)]" strokeWidth={1.85} />
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--fy-faint)] opacity-50 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                  </div>
                  <div className="mt-4">
                    <p className="text-[13.5px] font-medium tracking-[-0.015em] text-[var(--foreground)]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--muted-foreground)]">
                      {item.sub}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* SECTION 3: Split Contrast (Relevance AI 03-section: "Agents do work. Factories deliver outcomes.") */}
        <motion.section
          {...revealMotion}
          className="rounded-[26px] bg-[var(--muted)] px-5 sm:px-8 md:px-10 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-[1160px]">
            <h2 className="text-[30px] sm:text-[40px] md:text-[44px] font-semibold tracking-[-0.035em] leading-[1.1] text-[var(--foreground)]">
              Catatan manual menebak.
              <br />
              <span className="text-[var(--fy-accent-ink)]">Taka menjaga margin tetap utuh.</span>
            </h2>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
              {/* Left Column: Manual / Spreadsheet Reality (Muted & Fading) */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-[20px] bg-[var(--card)]/70 p-6 sm:p-7">
                <div>
                  <div className="flex items-center gap-2.5 text-[15px] font-medium text-[var(--muted-foreground)]">
                    <UtensilsCrossed className="h-4 w-4 opacity-70" />
                    <span>Spreadsheet atau catatan biasa</span>
                  </div>

                  <ul className="mt-6 space-y-3.5">
                    {MANUAL_PAIN_POINTS.map((point, idx) => (
                      <li
                        key={point}
                        style={{ opacity: Math.max(0.32, 1 - idx * 0.16) }}
                        className="flex items-start gap-2.5 text-[14px] leading-[1.45] text-[var(--muted-foreground)]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--fy-faint)] shrink-0"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-10 pt-6 border-t border-[var(--border)]">
                  <p className="text-[44px] sm:text-[52px] font-semibold tracking-[-0.04em] leading-none text-[var(--fy-faint)]/65 num-tabular">
                    -11,4%
                  </p>
                  <p className="mt-2 text-[13px] text-[var(--muted-foreground)]">
                    rata-rata selisih margin tergerus akibat susut masak yang tidak dihitung
                  </p>
                </div>
              </div>

              {/* Right Column: Taka Margin Engine (Crisp Stacked Rows) */}
              <div className="lg:col-span-7 flex flex-col justify-between fy-card p-6 sm:p-8">
                <div>
                  <div className="flex items-center gap-2.5">
                    <TakaLogoMark size={26} />
                    <span className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--fy-accent-ink)]">
                      Taka Margin Engine
                    </span>
                  </div>

                  <div className="mt-6 divide-y divide-[var(--border)]">
                    {TAKA_ENGINE_PILLARS.map(pillar => (
                      <div
                        key={pillar.title}
                        className="py-5 first:pt-2 last:pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="max-w-[46ch]">
                          <h3 className="text-[17px] font-medium tracking-[-0.02em] text-[var(--foreground)]">
                            {pillar.title}
                          </h3>
                          <p className="mt-1 text-[13.5px] leading-[1.5] text-[var(--muted-foreground)]">
                            {pillar.desc}
                          </p>
                        </div>
                        <span className="self-start sm:self-center shrink-0 rounded-[6px] bg-[var(--fy-100)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--fy-accent-ink)]">
                          {pillar.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-[var(--border)] flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[44px] sm:text-[52px] font-semibold tracking-[-0.04em] leading-none text-[var(--fy-accent-ink)] num-tabular">
                      30 dtk
                    </p>
                    <p className="mt-2 text-[13px] text-[var(--muted-foreground)]">
                      deteksi menu kritis &amp; dapatkan rekomendasi harga ceiling Rp500 siap jual
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={demoRoleLoading !== null}
                    onClick={() => void launchDemo('OWNER')}
                    className="inline-flex h-11 items-center gap-2 rounded-full fy-btn-primary px-5 text-[13.5px] font-semibold cursor-pointer disabled:opacity-60 fy-focus-ring"
                  >
                    <span>Lihat Dasbor Live</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* SECTION 4: Dark Forest Challenge Block (Relevance AI 04-section: 3 elevated dark cards) */}
        <motion.section
          id="tantangan"
          {...revealMotion}
          className="fy-swirl !rounded-[26px] px-5 sm:px-8 md:px-12 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-[1160px]">
            <h2 className="max-w-[26ch] text-[30px] sm:text-[40px] md:text-[44px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#f1f8f3]">
              Tantangan: Harga bahan naik tiap pekan.{' '}
              <span className="text-[#8fc2a3]">Harga menu Anda tidak.</span>
            </h2>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Challenge Card 1: Hidden Cooking Yield */}
              <div className="flex flex-col justify-between rounded-[20px] bg-[#0e281a]/90 p-6 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                <div>
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#f1f8f3]">
                    Susut masak tersembunyi
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.55] text-[#b9d4c3]">
                    Beli 1 kg dada ayam mentah hanya menghasilkan 800 g porsi matang. Tanpa rumus
                    AP→EP, HPP terlihat lebih murah 25% dari kenyataan.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  {[
                    'Ayam Fillet 80%',
                    'Cabai Rawit 85%',
                    'Minyak Goreng 90%',
                    'Beras 100%',
                    'Kopi Bubuk 95%',
                    'Susu UHT 98%',
                  ].map(tag => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#163d28] px-3 py-1 text-[11.5px] font-medium text-[#cdeedb] shadow-[inset_0_0_0_1px_rgb(125_170_141/0.26)] num-tabular"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Challenge Card 2: Silent Margin Blindspot */}
              <div className="flex flex-col justify-between rounded-[20px] bg-[#0e281a]/90 p-6 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                <div>
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#f1f8f3]">
                    Laba bersih tidak terbaca
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.55] text-[#b9d4c3]">
                    Omzet ramai di kasir belum tentu untung. Banyak kedai baru sadar menu terlaris
                    masuk zona kritis di bawah 15% saat akhir bulan.
                  </p>
                </div>
                <div className="mt-6 flex flex-col items-center justify-center rounded-[16px] bg-[#081d12] py-8 px-4 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.16)]">
                  <span className="text-[48px] font-semibold leading-none text-[#7daa8d]">?</span>
                  <p className="mt-2 text-[12px] text-[#9ebea9]">Margin riil per menu hari ini</p>
                </div>
              </div>

              {/* Challenge Card 3: Domino Inflation */}
              <div className="flex flex-col justify-between rounded-[20px] bg-[#0e281a]/90 p-6 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                <div>
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#f1f8f3]">
                    Efek domino bahan dominan
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.55] text-[#b9d4c3]">
                    Satu bahan pokok yang naik 25% serentak menggerus margin banyak menu sekaligus
                    dan memanjangkan titik impas (BEP) bulanan.
                  </p>
                </div>
                <div className="mt-6 rounded-[16px] bg-[#081d12] p-4 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.16)]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[22px] font-semibold text-[#f1f8f3] num-tabular">
                      Rp 52.500
                    </span>
                    <span className="rounded-[6px] bg-[#f0b45a]/15 px-2 py-0.5 text-[11px] font-medium text-[#f0b45a] num-tabular">
                      +25% Ayam
                    </span>
                  </div>
                  <div className="mt-4 flex items-end gap-2 h-14">
                    {[34, 42, 48, 56, 72, 92].map((h, i) => (
                      <div
                        key={h}
                        style={{ height: `${h}%` }}
                        className={
                          i === 5
                            ? 'flex-1 rounded-t-full bg-[#7daa8d]'
                            : 'flex-1 rounded-t-full bg-[#1d7347]/65'
                        }
                      />
                    ))}
                  </div>
                  <div className="mt-2.5 flex justify-between text-[11px] text-[#9ebea9] num-tabular">
                    <span>3 menu terdampak</span>
                    <span>Margin rata-rata -5,9 pp</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* SECTION 5: Interactive Workspace Showcase + 2-Column Platform Bento (Relevance AI 05 + 07) */}
        <motion.section
          id="simulasi"
          {...revealMotion}
          className="rounded-[26px] bg-[var(--muted)] px-5 sm:px-8 md:px-10 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-[1160px]">
            <div className="max-w-[680px] mb-8">
              <h2 className="text-[30px] sm:text-[40px] md:text-[44px] font-semibold tracking-[-0.035em] leading-[1.1] text-[var(--foreground)]">
                Uji dampak lonjakan harga
                <br />
                <span className="text-[var(--fy-accent-ink)]">langsung sebelum login.</span>
              </h2>
              <p className="mt-3 text-[15px] leading-[1.55] text-[var(--muted-foreground)]">
                Geser dua bahan paling sensitif di bawah ini dan lihat rumus HPP, status margin,
                saran Ceiling Rp500, hingga ekspresi Taka Copilot berubah secara instan.
              </p>
            </div>

            <MiniShockPreview
              onTryOwnerDemo={() => void launchDemo('OWNER')}
              demoLoading={demoRoleLoading === 'OWNER'}
            />

            {/* 2-Column Platform Capabilities Bento (Relevance AI 07-section pattern) */}
            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Wide Column: Build BOM Flow */}
              <div className="lg:col-span-7 fy-card p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-accent-ink)]">
                    <Scale className="h-3.5 w-3.5" />
                    Recipe BOM &amp; Yield-Loss
                  </span>
                  <h3 className="mt-2 text-[22px] font-semibold tracking-[-0.025em] text-[var(--foreground)]">
                    Normalisasi AP → EP tanpa hitung manual
                  </h3>
                  <p className="mt-1.5 text-[14px] text-[var(--muted-foreground)] leading-relaxed">
                    Masukkan harga beli pasar, satuan, dan rendemen sekali di Master Bahan. Setiap
                    resep otomatis menarik biaya efektif dan menampilkan penalti susut masak.
                  </p>
                </div>

                <div className="mt-6 rounded-[18px] bg-[var(--muted)] p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                    {[
                      { step: '1. Harga Pasar (AP)', val: 'Rp 42.000/kg', sub: 'Dada Ayam Fillet' },
                      { step: '2. Rendemen Dapur', val: '80% Yield', sub: 'Susut 200 g/kg' },
                      { step: '3. Biaya Efektif (EP)', val: 'Rp 52,5/g', sub: 'Otomatis naik 25%' },
                      { step: '4. Takaran Porsi', val: 'Rp 6.300', sub: '120 g EP / porsi' },
                    ].map(node => (
                      <div
                        key={node.step}
                        className="rounded-[14px] bg-[var(--card)] p-3.5 shadow-[var(--shadow-card)]"
                      >
                        <p className="text-[11px] font-medium text-[var(--fy-faint)]">
                          {node.step}
                        </p>
                        <p className="mt-1 text-[16px] font-semibold text-[var(--foreground)] num-tabular">
                          {node.val}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[var(--muted-foreground)]">
                          {node.sub}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Taka Copilot & RBAC Checks */}
              <div className="lg:col-span-5 fy-card p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-accent-ink)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Taka Copilot &amp; Verifikasi
                  </span>
                  <h3 className="mt-2 text-[22px] font-semibold tracking-[-0.025em] text-[var(--foreground)]">
                    Analitik berbasis database asli
                  </h3>
                  <p className="mt-1.5 text-[14px] text-[var(--muted-foreground)] leading-relaxed">
                    Tekan Ctrl+K di dalam aplikasi untuk bertanya langsung pada data menu,
                    sensitivitas bahan, atau estimasi yield.
                  </p>
                </div>

                <div className="mt-6 space-y-2.5">
                  {[
                    {
                      label: 'Deteksi menu paling rentan inflasi cabai',
                      status: 'Terukur',
                    },
                    {
                      label: 'Rekomendasi harga bulat kelipatan Rp500',
                      status: 'Otomatis',
                    },
                    {
                      label: 'Isolasi penuh HPP & margin untuk akun STAFF',
                      status: '0% Bocor',
                    },
                  ].map(row => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--muted)] px-3.5 py-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--fy-100)] text-[var(--fy-accent-ink)]">
                          <Check className="h-3 w-3" strokeWidth={2.4} />
                        </span>
                        <span className="text-[13px] text-[var(--foreground)] truncate">
                          {row.label}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)]">
                        {row.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* SECTION 6: 4-Level Ascending Staircase (Relevance AI 11-section architecture) */}
        <motion.section
          id="tahapan"
          {...revealMotion}
          className="rounded-[26px] bg-[var(--muted)] px-5 sm:px-8 md:px-10 py-12 sm:py-16"
        >
          <div className="mx-auto max-w-[1160px]">
            <h2 className="max-w-[26ch] text-[30px] sm:text-[40px] md:text-[44px] font-semibold tracking-[-0.035em] leading-[1.1] text-[var(--foreground)]">
              Dari catatan kasar ke kendali penuh dalam{' '}
              <span className="text-[var(--fy-accent-ink)]">4 tahap terukur.</span>
            </h2>

            <div className="mt-10 rounded-[22px] bg-[var(--card)]/75 p-5 sm:p-7 shadow-[var(--shadow-card)]">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                {MATURITY_LEVELS.map(step => (
                  <div key={step.level} className="flex flex-col">
                    <div
                      className={
                        step.featured
                          ? `fy-hero p-5 flex flex-col justify-between ${step.heightClass}`
                          : `fy-card p-5 flex flex-col justify-between ${step.heightClass}`
                      }
                    >
                      <div>
                        <span
                          className={
                            step.featured
                              ? 'text-[11.5px] font-semibold tracking-[0.04em] text-[#b9e6cb] num-tabular'
                              : 'text-[11.5px] font-semibold tracking-[0.04em] text-[var(--fy-faint)] num-tabular'
                          }
                        >
                          {step.level}
                        </span>
                        <h3
                          className={
                            step.featured
                              ? 'mt-1 text-[18px] font-semibold tracking-[-0.02em] text-[#f1f8f3]'
                              : 'mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[var(--foreground)]'
                          }
                        >
                          {step.title}
                        </h3>
                      </div>

                      {step.featured ? (
                        <div className="mt-6 flex items-center gap-2.5">
                          <TakaMascot mood="happy" size={38} onDark label="Taka L4" />
                          <span className="text-[12px] font-medium text-[#b9e6cb]">
                            Owner + Staff selaras
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <p className="mt-3 px-1 text-[13px] leading-[1.5] text-[var(--muted-foreground)] md:min-h-[60px]">
                      {step.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
                <div className="text-[var(--fy-faint)] md:text-center">
                  Fondasi data bahan &amp; resep (L1 sampai L2)
                </div>
                <div className="font-semibold text-[var(--fy-accent-ink)] md:text-center">
                  Dampak proteksi margin terbesar (L3 sampai L4)
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* SECTION 7: Dark Forest Control Center Hub-and-Spoke (Relevance AI 10-section architecture) */}
        <motion.section
          id="keamanan"
          {...revealMotion}
          className="fy-swirl !rounded-[26px] px-5 sm:px-8 md:px-12 py-12 sm:py-16 text-center"
        >
          <div className="mx-auto max-w-[1040px]">
            <h2 className="text-[30px] sm:text-[40px] md:text-[44px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#f1f8f3]">
              Satu pusat kendali <span className="text-[#8fc2a3]">untuk Pemilik &amp; Dapur.</span>
            </h2>
            <p className="mx-auto mt-3.5 max-w-[56ch] text-[14.5px] sm:text-[15.5px] leading-[1.55] text-[#b9d4c3]">
              Autentikasi cookie HttpOnly, proteksi CSRF lintas-origin, isolasi peran RBAC, dan
              pencatatan Price Ledger ACID terpasang langsung di server Go + PostgreSQL Neon.
            </p>

            {/* Hub-and-Spoke Diagram */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-12 items-center gap-6">
              {/* Left 2 Nodes */}
              <div className="md:col-span-4 space-y-5 text-left md:text-right">
                <div className="rounded-[16px] bg-[#0e281a]/85 px-4 py-3.5 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                  <p className="text-[14.5px] font-medium text-[#f1f8f3]">
                    Dasbor Kesehatan Margin
                  </p>
                  <p className="text-[12px] text-[#9ebea9] mt-0.5">
                    KPI margin, BEP bulanan &amp; Top 5 bahan sensitif
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#0e281a]/85 px-4 py-3.5 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                  <p className="text-[14.5px] font-medium text-[#f1f8f3]">Simulator Price-Shock</p>
                  <p className="text-[12px] text-[#9ebea9] mt-0.5">
                    Slider multi-bahan &amp; saran harga Rp500
                  </p>
                </div>
              </div>

              {/* Center Glowing Taka Core + Connector Lines */}
              <div className="md:col-span-4 relative flex items-center justify-center py-4">
                <svg
                  viewBox="0 0 260 130"
                  className="hidden md:block absolute inset-0 h-full w-full pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M0,30 C60,30 75,65 130,65"
                    stroke="#7daa8d"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                    fill="none"
                  />
                  <path
                    d="M0,100 C60,100 75,65 130,65"
                    stroke="#7daa8d"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                    fill="none"
                  />
                  <path
                    d="M260,30 C200,30 185,65 130,65"
                    stroke="#7daa8d"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                    fill="none"
                  />
                  <path
                    d="M260,100 C200,100 185,65 130,65"
                    stroke="#7daa8d"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                    fill="none"
                  />
                </svg>

                <div className="relative z-10 grid h-24 w-24 place-items-center rounded-full bg-[#165736]/55 shadow-[0_0_0_12px_rgb(29_115_71/0.18),0_0_0_24px_rgb(125_170_141/0.08)]">
                  <TakaMascot mood="happy" size={64} onDark label="Pusat kendali Taka" />
                </div>
              </div>

              {/* Right 2 Nodes */}
              <div className="md:col-span-4 space-y-5 text-left">
                <div className="rounded-[16px] bg-[#0e281a]/85 px-4 py-3.5 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                  <p className="text-[14.5px] font-medium text-[#f1f8f3]">Price Ledger ACID</p>
                  <p className="text-[12px] text-[#9ebea9] mt-0.5">
                    Audit kronologis perubahan harga dengan FOR UPDATE
                  </p>
                </div>
                <div className="rounded-[16px] bg-[#0e281a]/85 px-4 py-3.5 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                  <p className="text-[14.5px] font-medium text-[#f1f8f3]">Mode Dapur Staff</p>
                  <p className="text-[12px] text-[#9ebea9] mt-0.5">
                    Batch scaling 1x sampai 50x porsi, 0% data HPP
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom 5 Security & Governance Pills */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
              {GOVERNANCE_PILLS.map(pill => (
                <span
                  key={pill.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0e281a]/90 px-3.5 py-1.5 text-[12px] font-medium text-[#cdeedb] shadow-[inset_0_0_0_1px_rgb(125_170_141/0.28)]"
                >
                  <pill.icon className="h-3.5 w-3.5 text-[#7daa8d]" />
                  <span>{pill.label}</span>
                </span>
              ))}
            </div>
          </div>
        </motion.section>

        {/* SECTION 8: Closing CTA + Footer (Relevance AI 14-section dark rounded container) */}
        <footer className="relative isolate overflow-hidden rounded-[26px] bg-[#071d12] text-[#eef6f1] px-5 sm:px-8 md:px-12 pt-12 sm:pt-14 pb-8 shadow-[var(--shadow-swirl)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                'radial-gradient(60% 60% at 88% 18%, rgb(29 115 71 / 0.35), transparent 65%), radial-gradient(50% 50% at 15% 100%, rgb(125 170 141 / 0.2), transparent 60%)',
            }}
          />

          <div className="mx-auto max-w-[1160px]">
            {/* Top Closing CTA Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-[#eef6f1]/12 items-start">
              <div className="lg:col-span-7">
                <h2 className="text-[30px] sm:text-[38px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#f1f8f3]">
                  Jaga margin kuliner Anda
                  <br />
                  mulai hari ini.
                </h2>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={demoRoleLoading !== null}
                    onClick={() => void launchDemo('OWNER')}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#f1f8f3] px-5 text-[13.5px] font-semibold text-[#0d3521] hover:bg-[#e2ece5] transition-colors cursor-pointer disabled:opacity-60 fy-focus-ring"
                  >
                    <span>Coba Demo Owner</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <Link
                    to="/login"
                    className="inline-flex h-11 items-center rounded-full bg-[#f1f8f3]/10 px-5 text-[13.5px] font-medium text-[#f1f8f3] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.3)] hover:bg-[#f1f8f3]/18 transition-colors fy-focus-ring"
                  >
                    Halaman Login
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-[20px] bg-[#0e281a]/80 p-5 sm:p-6 shadow-[inset_0_0_0_1px_rgb(125_170_141/0.2)]">
                <p className="text-[15.5px] font-medium text-[#f1f8f3]">
                  Traspac Competition 2027 · Web/Mobile Apps
                </p>
                <p className="mt-1.5 text-[13px] leading-[1.55] text-[#b9d4c3]">
                  Dibangun end-to-end dengan Go (Gin + PostgreSQL Neon), React + Tailwind v4, Hybrid
                  Taka Copilot AI, dan setup lokal di bawah 5 menit.
                </p>
                <a
                  href="https://github.com/ALIFKA-HUB/taka"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#165736] px-4 py-2 text-[12.5px] font-medium text-[#f1f8f3] hover:bg-[#1d7347] transition-colors fy-focus-ring"
                >
                  <span>Lihat Source Code GitHub</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Clean Directory Columns */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 py-9 text-[13.5px]">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#8fc2a3]">
                  Fitur Inti
                </p>
                <ul className="mt-3 space-y-2 text-[#cdeedb]/85">
                  <li>
                    <a href="#simulasi" className="hover:text-[#f1f8f3] transition-colors">
                      Simulator Price-Shock
                    </a>
                  </li>
                  <li>
                    <a href="#tantangan" className="hover:text-[#f1f8f3] transition-colors">
                      Yield-Loss AP → EP
                    </a>
                  </li>
                  <li>
                    <a href="#tahapan" className="hover:text-[#f1f8f3] transition-colors">
                      Recipe BOM &amp; BEP
                    </a>
                  </li>
                  <li>
                    <a href="#keamanan" className="hover:text-[#f1f8f3] transition-colors">
                      Taka Copilot AI
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#8fc2a3]">
                  Akses Demo
                </p>
                <ul className="mt-3 space-y-2 text-[#cdeedb]/85">
                  <li>
                    <button
                      type="button"
                      onClick={() => void launchDemo('OWNER')}
                      className="hover:text-[#f1f8f3] transition-colors cursor-pointer"
                    >
                      Dasbor Owner (1 Klik)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => void launchDemo('STAFF')}
                      className="hover:text-[#f1f8f3] transition-colors cursor-pointer"
                    >
                      Mode Dapur Staff
                    </button>
                  </li>
                  <li>
                    <Link to="/login" className="hover:text-[#f1f8f3] transition-colors">
                      Masuk Manual
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#8fc2a3]">
                  Dokumentasi
                </p>
                <ul className="mt-3 space-y-2 text-[#cdeedb]/85">
                  <li>
                    <a
                      href="https://github.com/ALIFKA-HUB/taka/blob/main/docs/ARCHITECTURE.md"
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#f1f8f3] transition-colors"
                    >
                      Arsitektur &amp; ERD
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://github.com/ALIFKA-HUB/taka/blob/main/docs/SECURITY.md"
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#f1f8f3] transition-colors"
                    >
                      Peta Keamanan
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://github.com/ALIFKA-HUB/taka/blob/main/README.md"
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#f1f8f3] transition-colors"
                    >
                      Panduan Setup Lokal
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            {/* Bottom Copyright Bar */}
            <div className="pt-6 border-t border-[#eef6f1]/12 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#9ebea9]">
              <div className="flex items-center gap-2">
                <TakaLogoMark size={20} onDark />
                <span>© 2026 Taka · Intelijen HPP Kuliner UMKM &amp; TEFA SMK</span>
              </div>
              <span>Go · React · PostgreSQL Neon · Vercel</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
