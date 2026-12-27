import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  ChefHat,
  Database,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Search,
  Sparkles,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { TakaLogoMark, TakaMascot } from '@/components/brand/taka-mascot';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { TakaCopilotModal } from '@/features/copilot/components/taka-copilot-panel';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  keywords: string;
}

const OWNER_PRIMARY_LINKS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dasbor Margin',
    shortLabel: 'Dasbor',
    icon: LayoutDashboard,
    keywords: 'dasbor dashboard kpi margin bep sensitivitas',
  },
  {
    to: '/simulator',
    label: 'Simulator Shock',
    shortLabel: 'Simulasi',
    icon: Activity,
    keywords: 'simulator shock harga ayam cabai preset rekomendasi',
  },
  {
    to: '/recipes',
    label: 'Resep & BOM',
    shortLabel: 'Resep',
    icon: UtensilsCrossed,
    keywords: 'resep menu bom hpp yield loss tambah',
  },
  {
    to: '/ingredients',
    label: 'Master Bahan',
    shortLabel: 'Bahan',
    icon: Package,
    keywords: 'bahan baku master rendemen yield ap ep',
  },
];

const OWNER_SECONDARY_LINKS: NavItem[] = [
  {
    to: '/ledger',
    label: 'Price Ledger',
    shortLabel: 'Ledger',
    icon: History,
    keywords: 'price ledger buku besar riwayat audit harga',
  },
  {
    to: '/guide',
    label: 'Panduan & Rumus',
    shortLabel: 'Panduan',
    icon: BookOpen,
    keywords: 'panduan rumus arsitektur keamanan dokumentasi',
  },
];

const STAFF_LINKS: NavItem[] = [
  {
    to: '/recipes',
    label: 'Buku Resep Dapur',
    shortLabel: 'Dapur',
    icon: ChefHat,
    keywords: 'buku resep dapur batch scaling timbangan checklist',
  },
  {
    to: '/guide',
    label: 'Panduan Dapur',
    shortLabel: 'Panduan',
    icon: BookOpen,
    keywords: 'panduan sop dapur berat saji berat mentah',
  },
];

function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="fy-mark">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, workspace, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotInitialQuery, setCopilotInitialQuery] = useState('');

  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const statusWrapRef = useRef<HTMLDivElement | null>(null);

  const isOwner = user?.role === 'OWNER';

  const allNavItems = useMemo(
    () => (isOwner ? [...OWNER_PRIMARY_LINKS, ...OWNER_SECONDARY_LINKS] : STAFF_LINKS),
    [isOwner]
  );

  const mobileTabs = useMemo(() => (isOwner ? OWNER_PRIMARY_LINKS : STAFF_LINKS), [isOwner]);

  const quickResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const extra = isOwner
      ? [
          {
            to: '/recipes/new',
            label: 'Buat Resep & BOM Baru',
            shortLabel: 'Resep Baru',
            icon: UtensilsCrossed,
            keywords: 'tambah buat resep baru bom',
          },
          {
            to: '/simulator?preset=ayam-cabai',
            label: 'Preset Ayam +25% & Cabai +80%',
            shortLabel: 'Preset Shock',
            icon: Activity,
            keywords: 'preset ayam cabai lonjakan simulasi shock',
          },
        ]
      : [];
    return [...allNavItems, ...extra].filter(
      item => item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
    );
  }, [allNavItems, isOwner, searchQuery]);

  const openCopilotWith = (initial = '') => {
    setSearchFocused(false);
    setCopilotInitialQuery(initial);
    setCopilotOpen(true);
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (statusWrapRef.current && !statusWrapRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCopilotWith('');
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.success('Sesi berhasil diakhiri dengan aman.');
    navigate('/login', { replace: true });
  };

  const renderLinks = (items: NavItem[]) => (
    <ul className="space-y-0.5">
      {items.map(item => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-3.5 px-7 py-2.5 text-[15.5px] leading-6 transition-colors duration-200 fy-focus-inset rounded-[10px]',
                isActive
                  ? 'font-semibold text-[var(--foreground)]'
                  : 'font-normal text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="fy-sidebar-bar"
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[5px] h-9 rounded-r-[6px] bg-[#1d7347] dark:bg-[#7daa8d]"
                  />
                )}
                <item.icon
                  className={cn(
                    'h-[20px] w-[20px] shrink-0 transition-colors',
                    isActive
                      ? 'text-[#1d7347] dark:text-[#7daa8d]'
                      : 'text-[var(--muted-foreground)]'
                  )}
                  strokeWidth={isActive ? 2 : 1.7}
                />
                <span className="truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col rounded-[26px] bg-[var(--muted)] py-5">
      {/* Brand header */}
      <div className="flex items-center justify-between px-6">
        <Link
          to={isOwner ? '/dashboard' : '/recipes'}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 min-w-0 fy-focus-inset rounded-xl py-0.5"
        >
          <TakaLogoMark size={34} />
          <div className="min-w-0 leading-none">
            <span className="block text-[22px] font-semibold tracking-[-0.035em] text-[var(--foreground)]">
              Taka
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu"
          className="md:hidden flex h-9 w-9 items-center justify-center rounded-full bg-[var(--card)] text-[var(--muted-foreground)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto mt-7 space-y-5" aria-label="Navigasi utama">
        {isOwner ? (
          <>
            <div>
              <p className="px-7 pb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                Menu
              </p>
              {renderLinks(OWNER_PRIMARY_LINKS)}
            </div>
            <div>
              <p className="px-7 pb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                Lainnya
              </p>
              {renderLinks(OWNER_SECONDARY_LINKS)}
            </div>
          </>
        ) : (
          <div>
            <p className="px-7 pb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
              Mode Dapur
            </p>
            {renderLinks(STAFF_LINKS)}
          </div>
        )}
      </nav>

      {/* Concentric-ring dark swirl Taka Copilot card */}
      <div className="mx-4 mt-4 fy-swirl p-4">
        <div className="flex items-center justify-between gap-2">
          <TakaMascot mood={isOwner ? 'happy' : 'calm'} size={48} onDark label="Maskot Taka" />
          <span className="rounded-[6px] px-2 py-0.5 text-[10.5px] font-medium text-[#b9e6cb] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.4)]">
            Copilot AI
          </span>
        </div>
        <p className="mt-2.5 text-[17.5px] font-normal leading-[1.2] tracking-[-0.02em] text-[#eef6f1]">
          {isOwner ? 'Tanya Taka soal margin' : 'Asisten takaran dapur'}
        </p>
        <p className="mt-1 text-[12px] text-[#b9d4c3] truncate">
          {isOwner ? `${workspace?.name ?? 'UMKM Kuliner'} · Neon DB` : 'Read-only · 0% ekspos HPP'}
        </p>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#eef6f1]/20">
          <div className="h-full w-[72%] rounded-full bg-[#eef6f1]" />
        </div>
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            openCopilotWith('');
          }}
          className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#165736] px-3.5 py-2.5 text-[13.5px] font-semibold leading-[18px] text-[#eef6f1] transition-colors duration-150 hover:bg-[#1d7347] cursor-pointer focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_#eef6f1]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Tanya Taka
        </button>
      </div>
    </div>
  );

  const initials = (user?.name ?? 'TK')
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] p-2.5 md:p-[14px] flex gap-[14px]">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden md:block w-[252px] shrink-0 sticky top-[14px] h-[calc(100dvh-28px)]">
        {sidebarContent}
      </aside>

      {/* Mobile Off-Canvas Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 md:hidden flex bg-[#0a0e0b]/45 backdrop-blur-[2px] p-3"
            onClick={e => {
              if (e.target === e.currentTarget) setMobileOpen(false);
            }}
          >
            <motion.div
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="w-[268px] max-w-[84vw] h-full"
            >
              {sidebarContent}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Column: Top Header Bar + Main Bento Well */}
      <div className="flex-1 min-w-0 flex flex-col gap-[14px]">
        {/* Top Header Bar */}
        <header className="sticky top-2.5 md:top-[14px] z-30 flex items-center justify-between gap-3 rounded-[20px] md:rounded-[26px] bg-[var(--muted)] px-3.5 md:px-5 py-3 shadow-[0_2px_10px_rgb(19_26_21/0.04)] dark:shadow-[0_2px_12px_rgb(0_0_0/0.3)]">
          {/* Left: Mobile drawer button + Unified Pill Search & Taka Copilot Bar */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="md:hidden flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-[var(--foreground)] fy-focus-ring"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div ref={searchWrapRef} className="relative flex-1 max-w-[460px]">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[var(--foreground)]"
                strokeWidth={1.9}
              />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    e.preventDefault();
                    const q = searchQuery.trim();
                    setSearchQuery('');
                    openCopilotWith(q);
                  }
                }}
                placeholder={
                  isOwner
                    ? 'Cari halaman atau tanya Taka... (Ctrl+K)'
                    : 'Tanya takaran porsi ke Taka... (Ctrl+K)'
                }
                aria-label="Pencarian cepat dan Taka Copilot"
                className="h-11 md:h-12 w-full rounded-full border-0 bg-[var(--card)] pl-11 pr-[102px] text-[14px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none transition-shadow duration-200 focus-visible:shadow-[0_0_0_3px_var(--muted),0_0_0_5px_#43865f]"
              />

              {/* Integrated Taka Copilot Pill Trigger inside Search Bar */}
              <button
                type="button"
                onClick={() => {
                  const q = searchQuery.trim();
                  setSearchQuery('');
                  openCopilotWith(q);
                }}
                aria-label="Buka Taka Copilot AI"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 md:h-9 items-center gap-1.5 rounded-full bg-[var(--fy-100)] px-3 text-[12px] font-medium text-[var(--fy-accent-ink)] hover:brightness-95 transition-[filter,transform] active:scale-[0.96] cursor-pointer fy-focus-ring"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Taka AI</span>
              </button>

              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-[20px] bg-[var(--card)] p-2 shadow-[var(--shadow-overlay)] space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      const q = searchQuery.trim();
                      setSearchQuery('');
                      openCopilotWith(q);
                    }}
                    className="flex w-full items-center gap-3 rounded-[14px] bg-[var(--fy-100)] px-3 py-2.5 text-left text-[13.5px] font-medium text-[var(--fy-accent-ink)] hover:brightness-95 transition-[filter] cursor-pointer"
                  >
                    <TakaMascot mood="happy" size={28} label="Tanya Taka" />
                    <span className="truncate flex-1">
                      Tanya Taka Copilot: &ldquo;{searchQuery.trim()}&rdquo;
                    </span>
                    <span className="text-[11px] opacity-80 shrink-0">Enter ↵</span>
                  </button>

                  {quickResults.length > 0 && (
                    <ul className="space-y-0.5 pt-1 border-t border-[var(--border)]">
                      {quickResults.map(item => (
                        <li key={item.to}>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(item.to);
                              setSearchQuery('');
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-left text-[13.5px] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
                          >
                            <item.icon className="h-4 w-4 text-[var(--fy-accent-ink)] shrink-0" />
                            <span className="truncate">
                              {highlightMatch(item.label, searchQuery)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Theme Switch + Status Pill + Account Profile + Logout */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              className="grid h-11 w-11 md:h-12 md:w-12 place-items-center rounded-full bg-[var(--card)] text-[var(--foreground)] cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 fy-focus-ring"
            >
              {isDark ? (
                <Sun className="h-[19px] w-[19px]" strokeWidth={1.8} />
              ) : (
                <Moon className="h-[19px] w-[19px]" strokeWidth={1.8} />
              )}
            </button>

            <div ref={statusWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setStatusOpen(prev => !prev)}
                aria-label="Status koneksi database dan sesi"
                aria-expanded={statusOpen}
                className="relative grid h-11 w-11 md:h-12 md:w-12 place-items-center rounded-full bg-[var(--card)] text-[var(--foreground)] cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 fy-focus-ring"
              >
                <Database className="h-[19px] w-[19px]" strokeWidth={1.8} />
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-3 h-2 w-2 rounded-full bg-[#1d7347] dark:bg-[#7daa8d] shadow-[0_0_0_2px_var(--card)]"
                />
              </button>

              {statusOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-64 rounded-[20px] bg-[var(--card)] p-4 shadow-[var(--shadow-overlay)] text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--foreground)]">Status Sistem Taka</span>
                    <span className="rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                      Aktif
                    </span>
                  </div>
                  <p className="mt-2 text-[var(--muted-foreground)] leading-relaxed">
                    Workspace{' '}
                    <strong className="font-medium text-[var(--foreground)]">
                      {workspace?.name}
                    </strong>{' '}
                    terhubung ke PostgreSQL dengan Taka Copilot &amp; sesi cookie HttpOnly.
                  </p>
                  <div className="mt-3 pt-3 border-t border-[var(--border)] flex items-center justify-between text-[12px] text-[var(--fy-faint)]">
                    <span>Peran: {user?.role}</span>
                    <Link
                      to="/guide"
                      onClick={() => setStatusOpen(false)}
                      className="font-medium text-[var(--fy-accent-ink)] hover:underline"
                    >
                      Lihat Rumus
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* User identity cluster */}
            <div className="hidden sm:flex items-center gap-2.5 pl-1">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[13px] font-semibold tracking-[0.02em] text-[#131a15]/80"
                style={{ backgroundColor: isOwner ? '#f4c9b4' : '#cdeccf' }}
                aria-hidden="true"
              >
                {initials}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-[14px] font-medium text-[var(--foreground)] truncate max-w-[140px]">
                  {user?.name}
                </p>
                <p className="text-[12px] text-[var(--muted-foreground)] truncate max-w-[140px]">
                  {user?.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
              title="Keluar Akun"
              className="grid h-10 w-10 md:h-11 md:w-11 place-items-center rounded-full bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--fy-rose)] hover:bg-[var(--fy-rose-bg)] transition-colors cursor-pointer fy-focus-ring"
            >
              <LogOut className="h-[17px] w-[17px]" strokeWidth={1.85} />
            </button>
          </div>
        </header>

        {/* Main Bento Well */}
        <main className="flex-1 rounded-[20px] md:rounded-[26px] bg-[var(--muted)] p-4 sm:p-6 md:p-7 pb-24 md:pb-8">
          <div className="mx-auto w-full max-w-[1320px]">{children}</div>
        </main>
      </div>

      {/* Mobile Floating Pill Tab Bar */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 flex items-center justify-around gap-1 rounded-full bg-[var(--card)]/95 backdrop-blur-md p-1.5 shadow-[var(--shadow-overlay)]"
      >
        {mobileTabs.map(tab => {
          const active =
            tab.to === '/recipes'
              ? location.pathname.startsWith('/recipes')
              : location.pathname.startsWith(tab.to);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                'relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-medium transition-colors fy-focus-inset',
                active ? 'text-[#f2f8f4]' : 'text-[var(--muted-foreground)]'
              )}
            >
              {active && (
                <motion.span
                  layoutId="fy-mobile-tab"
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-full fy-btn-primary"
                />
              )}
              <tab.icon className="relative z-10 h-4 w-4" strokeWidth={1.9} />
              <span className="relative z-10">{tab.shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      {/* Taka Copilot Modal */}
      <TakaCopilotModal
        open={copilotOpen}
        initialQuery={copilotInitialQuery}
        onClose={() => {
          setCopilotOpen(false);
          setCopilotInitialQuery('');
        }}
      />
    </div>
  );
}
