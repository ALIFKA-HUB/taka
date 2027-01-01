import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Database, LogOut, Menu, Search, UtensilsCrossed } from 'lucide-react';
import { TakaMascot, TakaMiniIcon } from '@/components/brand/taka-mascot';
import type { ShellNavItem } from '@/components/layout/app-sidebar';
import { ThemeToggleButton } from '@/components/ui/theme-toggle-button';
import type { AuthUser, Workspace } from '@/types/api';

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

interface AppTopBarProps {
  user: AuthUser | null;
  workspace: Workspace | null;
  isOwner: boolean;
  copilotLabel: string;
  navItems: ShellNavItem[];
  onOpenMobileMenu: () => void;
  onOpenCopilot: (initial?: string) => void;
  onLogout: () => void;
}

export function AppTopBar({
  user,
  workspace,
  isOwner,
  copilotLabel,
  navItems,
  onOpenMobileMenu,
  onOpenCopilot,
  onLogout,
}: AppTopBarProps) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const statusWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (statusWrapRef.current && !statusWrapRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
    };
    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setStatusOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onDocKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onDocKeyDown);
    };
  }, []);

  const quickResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const extra: ShellNavItem[] = isOwner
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
    return [...navItems, ...extra].filter(
      item => item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
    );
  }, [isOwner, navItems, searchQuery]);

  const submitSearchCopilot = () => {
    const q = searchQuery.trim();
    setSearchQuery('');
    setSearchFocused(false);
    onOpenCopilot(q);
  };

  const initials = (user?.name ?? 'TK')
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-2.5 md:top-[14px] z-30 flex items-center justify-between gap-2 sm:gap-3 rounded-[20px] md:rounded-[26px] bg-[var(--muted)] px-3 sm:px-5 py-2.5 sm:py-3 shadow-[0_2px_10px_rgb(19_26_21/0.04)] dark:shadow-[0_2px_12px_rgb(0_0_0/0.3)]">
      <div className="flex items-center gap-2 sm:gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-[var(--foreground)] fy-focus-ring"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => onOpenCopilot('')}
          aria-label="Buka Taka Copilot AI"
          className="sm:hidden flex-1 min-w-0 h-10 inline-flex items-center justify-between gap-2 rounded-full bg-[var(--card)] px-3.5 text-left text-[13px] font-medium text-[var(--muted-foreground)] active:scale-[0.98] transition-transform fy-focus-ring"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <TakaMiniIcon className="h-4 w-4 shrink-0 text-[var(--fy-accent-ink)]" />
            <span className="truncate text-[var(--foreground)]">{copilotLabel}</span>
          </span>
          <span className="shrink-0 rounded-full bg-[var(--fy-100)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--fy-accent-ink)]">
            AI
          </span>
        </button>

        <div ref={searchWrapRef} className="hidden sm:block relative flex-1 min-w-0 max-w-[460px]">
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
                submitSearchCopilot();
              }
            }}
            placeholder={
              isOwner
                ? 'Cari halaman atau tanya Taka... (Ctrl+K)'
                : 'Tanya takaran porsi ke Taka... (Ctrl+K)'
            }
            aria-label="Pencarian cepat dan Taka Copilot"
            className="h-11 md:h-12 w-full min-w-0 rounded-full border-0 bg-[var(--card)] pl-11 pr-[102px] text-[14px] text-[var(--foreground)] placeholder:text-[var(--fy-faint)] outline-none transition-shadow duration-200 focus-visible:shadow-[0_0_0_3px_var(--muted),0_0_0_5px_#43865f]"
          />

          <button
            type="button"
            onClick={submitSearchCopilot}
            aria-label="Buka Taka Copilot AI"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 md:h-9 items-center gap-1.5 rounded-full bg-[var(--fy-100)] px-3 text-[12px] font-medium text-[var(--fy-accent-ink)] hover:brightness-95 transition-[filter,transform] active:scale-[0.96] cursor-pointer fy-focus-ring"
          >
            <TakaMiniIcon className="h-4 w-4" />
            <span>Taka AI</span>
          </button>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-[20px] bg-[var(--card)] p-2 shadow-[var(--shadow-overlay)] space-y-1">
              <button
                type="button"
                onClick={submitSearchCopilot}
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
                        <span className="truncate">{highlightMatch(item.label, searchQuery)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <ThemeToggleButton className="h-10 w-10 sm:h-11 sm:w-11 md:h-12 md:w-12" />

        <div ref={statusWrapRef} className="relative">
          <button
            type="button"
            onClick={() => setStatusOpen(prev => !prev)}
            aria-label="Status koneksi database dan sesi"
            aria-expanded={statusOpen}
            aria-haspopup="dialog"
            className="relative grid h-10 w-10 sm:h-11 sm:w-11 md:h-12 md:w-12 place-items-center rounded-full bg-[var(--card)] text-[var(--foreground)] cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 fy-focus-ring"
          >
            <Database
              aria-hidden="true"
              className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px]"
              strokeWidth={1.8}
            />
            <span
              aria-hidden="true"
              className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 h-2 w-2 rounded-full bg-[#1d7347] dark:bg-[#7daa8d] shadow-[0_0_0_2px_var(--card)]"
            />
          </button>

          {statusOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-64 max-w-[calc(100vw-2rem)] rounded-[20px] bg-[var(--card)] p-4 shadow-[var(--shadow-overlay)] text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--foreground)]">Status Sistem Taka</span>
                <span className="rounded-[6px] bg-[var(--fy-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-accent-ink)] shadow-[inset_0_0_0_1px_currentColor]">
                  Aktif
                </span>
              </div>
              <p className="mt-2 text-[var(--muted-foreground)] leading-relaxed">
                Workspace{' '}
                <strong className="font-medium text-[var(--foreground)]">{workspace?.name}</strong>{' '}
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

        <div className="hidden md:flex items-center gap-2.5 pl-0.5">
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[13px] font-semibold tracking-[0.02em] text-[#131a15]/80"
            style={{ backgroundColor: isOwner ? '#f4c9b4' : '#cdeccf' }}
            title={`${user?.name ?? ''} (${user?.email ?? ''})`}
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className="hidden xl:block min-w-0 leading-tight">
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
          onClick={onLogout}
          aria-label="Keluar dari akun"
          title="Keluar Akun"
          className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-full bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--fy-rose)] hover:bg-[var(--fy-rose-bg)] transition-colors cursor-pointer fy-focus-ring"
        >
          <LogOut aria-hidden="true" className="h-[17px] w-[17px]" strokeWidth={1.85} />
        </button>
      </div>
    </header>
  );
}
