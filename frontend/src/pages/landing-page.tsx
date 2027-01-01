import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { m, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, CheckCircle2, ChefHat, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { TakaLogoMark } from '@/components/brand/taka-mascot';
import { TakaMascot3D } from '@/components/brand/taka-mascot-3d';
import { ThemeToggleButton } from '@/components/ui/theme-toggle-button';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { HeroShowcaseWindow } from '@/features/landing/components/hero-showcase-window';
import {
  ArchitectureHubSection,
  CapabilityBentoSection,
  PainScatterSection,
} from '@/features/landing/components/landing-animated-sections';
import {
  LandingClosingCtaAndFooter,
  LandingFaqSection,
  LandingWorkflowBand,
} from '@/features/landing/components/landing-footer-sections';
import { MiniShockPreview } from '@/features/landing/components/mini-shock-preview';
import { cn } from '@/lib/utils';
import type { AuthUser } from '@/types/api';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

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
        <span key={item.text} className="inline-block overflow-hidden align-bottom pb-[0.06em]">
          <m.span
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
          </m.span>
        </span>
      ))}
    </span>
  );
}

function LandingNavbar({
  user,
  scrolled,
  demoRoleLoading,
  onLaunchOwnerDemo,
}: {
  user: AuthUser | null;
  scrolled: boolean;
  demoRoleLoading: 'OWNER' | 'STAFF' | null;
  onLaunchOwnerDemo: () => void;
}) {
  return (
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
          <TakaLogoMark size={34} />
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
                onClick={onLaunchOwnerDemo}
                className="lp-pill-primary !h-10 !pl-4 !pr-1.5 !text-[13.5px] cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                {demoRoleLoading === 'OWNER' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
  );
}

function LandingHeroSection({
  prefersReduced,
  demoRoleLoading,
  onLaunchDemo,
}: {
  prefersReduced: boolean;
  demoRoleLoading: 'OWNER' | 'STAFF' | null;
  onLaunchDemo: (role: 'OWNER' | 'STAFF') => void;
}) {
  return (
    <section className="relative overflow-hidden bg-[var(--lp-bg)] lp-dot-grid pt-[104px] sm:pt-[118px] pb-20 sm:pb-28">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
          <div className="lg:col-span-7 text-center lg:text-left">
            <m.a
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
            </m.a>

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

            <m.p
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.22, ease: EASE_OUT }}
              className="mx-auto lg:mx-0 mt-5 max-w-[52ch] text-[15.5px] sm:text-[17px] leading-[1.6] text-[var(--lp-fg-soft)]"
            >
              Hitung susut masak dari berat mentah ke siap saji secara eksak, uji lonjakan harga
              bahan baku seketika, dan pisahkan rahasia modal dari takaran staf dapur.
            </m.p>

            <m.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.3, ease: EASE_OUT }}
              className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3.5"
            >
              <button
                type="button"
                disabled={demoRoleLoading !== null}
                onClick={() => onLaunchDemo('OWNER')}
                className="lp-pill-primary cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                {demoRoleLoading === 'OWNER' && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Coba Demo Pemilik (1 Klik)</span>
                <span className="lp-pill-bubble bg-white/22 text-white">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                </span>
              </button>

              <button
                type="button"
                disabled={demoRoleLoading !== null}
                onClick={() => onLaunchDemo('STAFF')}
                className="lp-pill-secondary cursor-pointer disabled:opacity-60 fy-focus-ring"
              >
                {demoRoleLoading === 'STAFF' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#08a35b]" />
                ) : (
                  <ChefHat className="h-4 w-4 text-[#08a35b]" />
                )}
                <span>Mode Dapur Staf</span>
                <span className="lp-pill-bubble bg-[var(--lp-mint-soft)] text-[#08a35b] dark:text-[#7bd93a]">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                </span>
              </button>

              <Link
                to="/login?mode=register"
                className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold text-[var(--lp-fg)] hover:text-[#08a35b] transition-colors fy-focus-ring"
              >
                <span>Buat Usaha Baru</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </m.div>

            <m.div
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
            </m.div>
          </div>

          <m.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT }}
            className="lg:col-span-5 relative flex items-center justify-center"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-radial from-[#7bd93a]/28 via-[#08a35b]/16 to-transparent blur-2xl dark:from-[#19c46e]/22 dark:via-[#08a35b]/12"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 h-10 w-52 rounded-full bg-radial from-[#08a35b]/24 to-transparent blur-md dark:from-[#19c46e]/24"
            />
            <TakaMascot3D
              mood="happy"
              size={308}
              width={336}
              trackWindowPointer
              label="Maskot 3D Taka interaktif. Klik untuk melihat trik animasi atau geser untuk memutar."
            />
          </m.div>
        </div>

        <div className="mt-12 sm:mt-16">
          <HeroShowcaseWindow
            onLaunchOwnerDemo={() => onLaunchDemo('OWNER')}
            demoLoading={demoRoleLoading === 'OWNER'}
          />
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = Boolean(useReducedMotion());
  const [demoRoleLoading, setDemoRoleLoading] = useState<'OWNER' | 'STAFF' | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const scrollSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinel = scrollSentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => setScrolled(!entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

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
        viewport: { once: true, amount: 0.04 },
        transition: { duration: 0.5, ease: EASE_OUT },
      };

  return (
    <div className="lp-root relative min-h-[100dvh] font-sans antialiased">
      <div
        ref={scrollSentinelRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-[18px] w-px"
      />
      <LandingNavbar
        user={user}
        scrolled={scrolled}
        demoRoleLoading={demoRoleLoading}
        onLaunchOwnerDemo={() => void launchDemo('OWNER')}
      />

      <main>
        <LandingHeroSection
          prefersReduced={prefersReduced}
          demoRoleLoading={demoRoleLoading}
          onLaunchDemo={role => void launchDemo(role)}
        />

        <PainScatterSection />

        <CapabilityBentoSection />

        <m.section id="simulasi" {...revealMotion} className="bg-[var(--lp-muted)] py-20 sm:py-28">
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
        </m.section>

        <LandingWorkflowBand
          prefersReduced={prefersReduced}
          demoLoading={demoRoleLoading !== null}
          onLaunchOwnerDemo={() => void launchDemo('OWNER')}
        />

        <ArchitectureHubSection />

        <LandingFaqSection prefersReduced={prefersReduced} />

        <LandingClosingCtaAndFooter
          prefersReduced={prefersReduced}
          demoRoleLoading={demoRoleLoading}
          onLaunchDemo={role => void launchDemo(role)}
        />
      </main>
    </div>
  );
}
