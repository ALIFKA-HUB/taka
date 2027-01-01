import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  Activity,
  BookOpen,
  ChefHat,
  History,
  LayoutDashboard,
  Package,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppSidebar, type ShellNavItem } from '@/components/layout/app-sidebar';
import { AppTopBar } from '@/components/layout/app-top-bar';
import { StaffManagementModal } from '@/features/auth/components/staff-management-modal';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { TakaCopilotModal } from '@/features/copilot/components/taka-copilot-panel';
import { useDialogFocus } from '@/hooks/use-dialog-focus';
import { cn } from '@/lib/utils';

const OWNER_PRIMARY_LINKS: ShellNavItem[] = [
  {
    to: '/dashboard',
    label: 'Dasbor Utama',
    shortLabel: 'Dasbor',
    icon: LayoutDashboard,
    keywords: 'dasbor dashboard ringkasan untung margin bep balik modal',
  },
  {
    to: '/simulator',
    label: 'Simulasi Harga',
    shortLabel: 'Simulasi',
    icon: Activity,
    keywords: 'simulasi simulator shock harga ayam cabai naik rekomendasi',
  },
  {
    to: '/recipes',
    label: 'Resep & Takaran',
    shortLabel: 'Resep',
    icon: UtensilsCrossed,
    keywords: 'resep menu takaran bom modal hpp susut tambah',
  },
  {
    to: '/ingredients',
    label: 'Daftar Bahan',
    shortLabel: 'Bahan',
    icon: Package,
    keywords: 'bahan baku daftar belanja susut rendemen yield harga pasar',
  },
];

const OWNER_SECONDARY_LINKS: ShellNavItem[] = [
  {
    to: '/ledger',
    label: 'Riwayat Harga',
    shortLabel: 'Riwayat',
    icon: History,
    keywords: 'riwayat price ledger buku besar catatan perubahan harga',
  },
  {
    to: '/guide',
    label: 'Panduan & Istilah',
    shortLabel: 'Panduan',
    icon: BookOpen,
    keywords: 'panduan istilah rumus arsitektur keamanan dokumentasi',
  },
];

const STAFF_LINKS: ShellNavItem[] = [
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

const desktop = window.matchMedia('(min-width: 64rem)');
function subscribeDesktop(onChange: () => void) {
  desktop.addEventListener('change', onChange);
  return () => desktop.removeEventListener('change', onChange);
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, workspace, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotInitialQuery, setCopilotInitialQuery] = useState('');
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  const isOwner = user?.role === 'OWNER';
  const isDesktop = useSyncExternalStore(subscribeDesktop, () => desktop.matches);
  const copilotLabel = isOwner ? 'Tanya Taka' : 'Asisten Dapur';
  const mobileTabs = isOwner ? OWNER_PRIMARY_LINKS : STAFF_LINKS;
  const allNavItems = isOwner ? [...OWNER_PRIMARY_LINKS, ...OWNER_SECONDARY_LINKS] : STAFF_LINKS;

  useDialogFocus(!isDesktop && mobileOpen, mobileDrawerRef);

  const openCopilotWith = (initial = '') => {
    setCopilotInitialQuery(initial);
    setCopilotOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.repeat && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCopilotOpen(prev => {
          if (prev) {
            setCopilotInitialQuery('');
            return false;
          }
          setCopilotInitialQuery('');
          return true;
        });
      } else if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      }
    };
    const onOpenStaff = () => setStaffModalOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('taka:open-staff-modal', onOpenStaff);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('taka:open-staff-modal', onOpenStaff);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    toast.success('Sesi berhasil diakhiri dengan aman.');
    navigate('/login', { replace: true });
  };

  const sidebar = (
    <AppSidebar
      isOwner={isOwner}
      primaryLinks={OWNER_PRIMARY_LINKS}
      secondaryLinks={OWNER_SECONDARY_LINKS}
      staffLinks={STAFF_LINKS}
      copilotLabel={copilotLabel}
      onCloseMobile={() => setMobileOpen(false)}
      onOpenStaffModal={() => setStaffModalOpen(true)}
      onOpenCopilot={() => openCopilotWith('')}
    />
  );

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] p-2.5 md:p-[14px] flex gap-[14px] overflow-x-clip">
      {isDesktop && (
        <aside
          data-tour="sidebar-nav"
          className="hidden lg:block w-[252px] shrink-0 sticky top-[14px] h-[calc(100dvh-28px)]"
        >
          {sidebar}
        </aside>
      )}

      <AnimatePresence>
        {!isDesktop && mobileOpen && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 lg:hidden flex bg-[#0a0e0b]/45 backdrop-blur-[2px] p-3"
            onClick={e => {
              if (e.target === e.currentTarget) setMobileOpen(false);
            }}
          >
            <m.div
              ref={mobileDrawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              tabIndex={-1}
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="w-[268px] max-w-[84vw] h-full outline-none"
            >
              {sidebar}
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col gap-[14px]">
        <AppTopBar
          user={user}
          workspace={workspace}
          isOwner={isOwner}
          copilotLabel={copilotLabel}
          navItems={allNavItems}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenCopilot={openCopilotWith}
          onLogout={() => void handleLogout()}
        />

        <main className="flex-1 rounded-[20px] md:rounded-[26px] bg-[var(--muted)] p-4 sm:p-6 md:p-7 pb-24 lg:pb-8">
          <div className="mx-auto w-full max-w-[1320px]">{children}</div>
        </main>
      </div>

      <nav
        data-tour="mobile-nav"
        aria-label="Navigasi cepat mobile"
        className="lg:hidden fixed bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-[480px] z-40 flex items-center justify-around gap-1 rounded-full bg-[var(--card)]/95 backdrop-blur-md p-1.5 shadow-[var(--shadow-overlay)]"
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
                <m.span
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

      <TakaCopilotModal
        open={copilotOpen}
        initialQuery={copilotInitialQuery}
        onClose={() => {
          setCopilotOpen(false);
          setCopilotInitialQuery('');
        }}
      />

      {isOwner && (
        <StaffManagementModal open={staffModalOpen} onClose={() => setStaffModalOpen(false)} />
      )}
    </div>
  );
}
