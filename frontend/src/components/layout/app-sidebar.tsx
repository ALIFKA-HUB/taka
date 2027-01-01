import { Link, NavLink } from 'react-router-dom';
import { m } from 'motion/react';
import { Users, X, type LucideIcon } from 'lucide-react';
import { TakaLogoMark } from '@/components/brand/taka-mascot';
import { TakaMascot3D } from '@/components/brand/taka-mascot-3d';
import { cn } from '@/lib/utils';

export interface ShellNavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  keywords: string;
}

interface AppSidebarProps {
  isOwner: boolean;
  primaryLinks: ShellNavItem[];
  secondaryLinks: ShellNavItem[];
  staffLinks: ShellNavItem[];
  copilotLabel: string;
  onCloseMobile: () => void;
  onOpenStaffModal: () => void;
  onOpenCopilot: () => void;
}

function SidebarNavList({
  items,
  onCloseMobile,
}: {
  items: ShellNavItem[];
  onCloseMobile: () => void;
}) {
  return (
    <ul className="space-y-0.5">
      {items.map(item => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            onClick={onCloseMobile}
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
                  <m.span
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
}

export function AppSidebar({
  isOwner,
  primaryLinks,
  secondaryLinks,
  staffLinks,
  copilotLabel,
  onCloseMobile,
  onOpenStaffModal,
  onOpenCopilot,
}: AppSidebarProps) {
  return (
    <div className="flex h-full flex-col rounded-[26px] bg-[var(--muted)] py-5">
      <div className="flex items-center justify-between px-6">
        <Link
          to={isOwner ? '/dashboard' : '/recipes'}
          onClick={onCloseMobile}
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
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-full bg-[var(--card)] text-[var(--muted-foreground)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto mt-7 space-y-5" aria-label="Navigasi utama">
        {isOwner ? (
          <>
            <div>
              <p className="px-7 pb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                Menu
              </p>
              <SidebarNavList items={primaryLinks} onCloseMobile={onCloseMobile} />
            </div>
            <div>
              <p className="px-7 pb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                Lainnya
              </p>
              <SidebarNavList items={secondaryLinks} onCloseMobile={onCloseMobile} />
              <div className="mt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile();
                    onOpenStaffModal();
                  }}
                  className="w-full relative flex items-center gap-3.5 px-7 py-2.5 text-[15.5px] leading-6 font-normal text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors duration-200 fy-focus-inset rounded-[10px] cursor-pointer text-left"
                >
                  <Users
                    className="h-[20px] w-[20px] shrink-0 text-[var(--muted-foreground)]"
                    strokeWidth={1.7}
                  />
                  <span className="truncate">Tim Dapur</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <div>
            <p className="px-7 pb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
              Mode Dapur
            </p>
            <SidebarNavList items={staffLinks} onCloseMobile={onCloseMobile} />
          </div>
        )}
      </nav>

      <div className="relative mx-auto mt-3 mb-6 shrink-0">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-2 h-11 rounded-full bg-radial from-[var(--fy-600)]/20 to-transparent to-70% dark:from-[var(--fy-400)]/20"
        />
        <TakaMascot3D
          size={164}
          width={180}
          mood={isOwner ? 'happy' : 'calm'}
          trackWindowPointer
          className="group"
          label={`${copilotLabel} · Ctrl+K`}
          onClick={() => {
            onCloseMobile();
            onOpenCopilot();
          }}
        >
          <span
            aria-hidden="true"
            className="absolute top-full inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[var(--card)] px-3 py-1 text-xs font-medium text-[var(--foreground)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100 motion-safe:transition-opacity"
          >
            <span className="size-1.5 rounded-full bg-[var(--fy-700)] dark:bg-[var(--fy-400)] motion-safe:group-hover:animate-pulse motion-safe:group-focus-visible:animate-pulse" />
            {copilotLabel}
            <span className="text-[var(--muted-foreground)]">· Ctrl+K</span>
          </span>
        </TakaMascot3D>
      </div>
    </div>
  );
}
