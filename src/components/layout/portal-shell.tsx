'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Coins,
  FileBadge2,
  FileCheck2,
  HeartPulse,
  Home,
  HousePlus,
  Landmark,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  Scale,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import { ModalDialog } from '@/components/ui/modal-dialog';
import type { Profile, UserRole } from '@/types/database';
import {
  BARANGAY_INFO,
  getDefaultRouteForRole,
  isOfficialRole,
  ROLE_META,
} from '@/lib/constants/barangay';
import { cn, getInitials } from '@/lib/utils';
import { logoutAction } from '@/app/actions/auth';

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  exact?: boolean;
}

interface PortalShellProps {
  mode: 'resident' | 'admin';
  profile: Profile | null;
  email: string | null;
  children: React.ReactNode;
}

function getResidentNavItems(): NavItem[] {
  return [
    {
      label: 'Home Portal',
      shortLabel: 'Home',
      href: '/',
      icon: Home,
      exact: true,
    },
    {
      label: 'Certificates',
      shortLabel: 'Certs',
      href: '/certificates',
      icon: FileCheck2,
    },
    {
      label: 'Complaints',
      shortLabel: 'Complaints',
      href: '/complaints',
      icon: MessageSquareWarning,
    },
    {
      label: 'Health Station',
      shortLabel: 'Health',
      href: '/health',
      icon: HeartPulse,
    },
    {
      label: 'Emergency Hotlines',
      shortLabel: 'Hotlines',
      href: '/hotlines',
      icon: PhoneCall,
    },
    {
      label: 'My Household (RBI)',
      shortLabel: 'RBI',
      href: '/household',
      icon: HousePlus,
    },
    {
      label: 'Sitio Notices',
      shortLabel: 'Notices',
      href: '/announcements',
      icon: Megaphone,
    },
    {
      label: 'Borrow & Court',
      shortLabel: 'Bookings',
      href: '/bookings',
      icon: CalendarClock,
    },
    {
      label: 'Incident & Blotter',
      shortLabel: 'Blotter',
      href: '/blotter',
      icon: ShieldAlert,
    },
  ];
}

function getAdminNavItems(
  role: UserRole | null | undefined,
  assignedSitio?: string | null
): NavItem[] {
  // Treasurer: Strictly financial collections, OR #, Cedula & paid rental logs (zero Blotter/RBI)
  if (role === 'treasurer') {
    return [
      {
        label: 'Treasurer Desk',
        shortLabel: 'Treasury',
        href: '/admin/treasurer',
        icon: Coins,
        exact: true,
      },
      {
        label: 'Equipment Rentals',
        shortLabel: 'Bookings',
        href: '/admin/bookings',
        icon: CalendarRange,
      },
    ];
  }

  // Konsehal: Strictly assigned Sitio complaints, emergency dispatch, Sitio notices & BHS
  if (role === 'konsehal') {
    return [
      {
        label: 'My Sitio Desk',
        shortLabel: 'My Sitio',
        href: '/admin/konsehal',
        icon: MapPin,
        badge: assignedSitio ?? 'Sitio',
        exact: true,
      },
      {
        label: 'Sitio Complaints',
        shortLabel: 'Complaints',
        href: '/admin/complaints',
        icon: MessageSquareWarning,
      },
      {
        label: 'Sitio Announcements',
        shortLabel: 'Notices',
        href: '/admin/announcements',
        icon: Megaphone,
      },
      {
        label: 'Health Station (BHS)',
        shortLabel: 'Health',
        href: '/admin/health',
        icon: HeartPulse,
      },
    ];
  }

  // Secretary: Certificates, Blotter & Lupon, Announcements, RBI Census, Bookings, Hotlines (zero Treasury)
  if (role === 'secretary') {
    return [
      {
        label: 'Secretary Desk',
        shortLabel: 'Desk',
        href: '/admin/secretary',
        icon: ClipboardCheck,
        exact: true,
      },
      {
        label: 'Certificates Queue',
        shortLabel: 'Certs',
        href: '/admin/certificates',
        icon: FileBadge2,
      },
      {
        label: 'KP Blotter Cases',
        shortLabel: 'Blotter',
        href: '/admin/blotter',
        icon: Scale,
        badge: 'Private',
      },
      {
        label: 'Citizen Complaints',
        shortLabel: 'Complaints',
        href: '/admin/complaints',
        icon: MessageSquareWarning,
      },
      {
        label: 'Announcements',
        shortLabel: 'Notices',
        href: '/admin/announcements',
        icon: Megaphone,
      },
      {
        label: 'RBI Census',
        shortLabel: 'RBI',
        href: '/admin/rbi',
        icon: ClipboardList,
      },
      {
        label: 'Equipment Bookings',
        shortLabel: 'Bookings',
        href: '/admin/bookings',
        icon: CalendarRange,
      },
      {
        label: 'Health Station (BHS)',
        shortLabel: 'Health',
        href: '/admin/health',
        icon: HeartPulse,
      },
      {
        label: 'Emergency Hotlines',
        shortLabel: 'Hotlines',
        href: '/admin/hotlines',
        icon: PhoneCall,
      },
      {
        label: 'Resident Accounts',
        shortLabel: 'Accounts',
        href: '/admin/residents',
        icon: Users,
      },
    ];
  }

  // Kapitan (Super Admin) & Preview Mode: Full oversight across all desks and Sitios
  return [
    {
      label: 'Kapitan Command',
      shortLabel: 'Command',
      href: '/admin/kapitan',
      icon: ShieldCheck,
      exact: true,
    },
    {
      label: 'Officials & Sitios',
      shortLabel: 'Officials',
      href: '/admin/kapitan/officials',
      icon: UserCog,
    },
    {
      label: 'Secretary Desk',
      shortLabel: 'Secretary',
      href: '/admin/secretary',
      icon: ClipboardCheck,
    },
    {
      label: 'Treasurer Desk',
      shortLabel: 'Treasury',
      href: '/admin/treasurer',
      icon: Coins,
    },
    {
      label: 'Konsehal Sitio View',
      shortLabel: 'Sitios',
      href: '/admin/konsehal',
      icon: MapPin,
    },
    {
      label: 'Certificates Queue',
      shortLabel: 'Certs',
      href: '/admin/certificates',
      icon: FileBadge2,
    },
    {
      label: 'KP Blotter Cases',
      shortLabel: 'Blotter',
      href: '/admin/blotter',
      icon: Scale,
      badge: 'Private',
    },
    {
      label: 'Citizen Complaints',
      shortLabel: 'Complaints',
      href: '/admin/complaints',
      icon: MessageSquareWarning,
    },
    {
      label: 'RBI Census',
      shortLabel: 'RBI',
      href: '/admin/rbi',
      icon: ClipboardList,
    },
    {
      label: 'Equipment Bookings',
      shortLabel: 'Bookings',
      href: '/admin/bookings',
      icon: CalendarRange,
    },
    {
      label: 'Announcements',
      shortLabel: 'Notices',
      href: '/admin/announcements',
      icon: Megaphone,
    },
    {
      label: 'Health Station (BHS)',
      shortLabel: 'Health',
      href: '/admin/health',
      icon: HeartPulse,
    },
    {
      label: 'Emergency Hotlines',
      shortLabel: 'Hotlines',
      href: '/admin/hotlines',
      icon: PhoneCall,
    },
    {
      label: 'Resident Accounts',
      shortLabel: 'Accounts',
      href: '/admin/residents',
      icon: Users,
    },
  ];
}

export function PortalShell({
  mode,
  profile,
  email,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerDragOffset, setDrawerDragOffset] = useState(0);
  const touchSwipeRef = useRef<{
    startX: number;
    startY: number;
    lockedHorizontal: boolean | null;
  } | null>(null);

  // Close mobile drawer automatically whenever navigation completes (links, back/forward)
  useEffect(() => {
    setMobileMenuOpen(false);
    setDrawerDragOffset(0);
  }, [pathname]);

  function handleDrawerTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchSwipeRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      lockedHorizontal: null,
    };
  }

  function handleDrawerTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    const state = touchSwipeRef.current;
    if (!state || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - state.startX;
    const dy = t.clientY - state.startY;

    if (state.lockedHorizontal === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      state.lockedHorizontal = Math.abs(dx) > Math.abs(dy);
    }

    if (state.lockedHorizontal && dx < 0) {
      setDrawerDragOffset(Math.max(dx, -220));
    }
  }

  function handleDrawerTouchEnd() {
    if (drawerDragOffset <= -64) {
      setMobileMenuOpen(false);
    }
    setDrawerDragOffset(0);
    touchSwipeRef.current = null;
  }

  const navItems =
    mode === 'admin'
      ? getAdminNavItems(profile?.role, profile?.assigned_sitio)
      : getResidentNavItems();

  // Keep mobile bottom navigation crisp at max 5 tabs, centering primary Home/Desk button
  const slicedMobile = navItems.slice(0, 5);
  const mobileNavItems =
    slicedMobile.length === 5
      ? [
          slicedMobile[1],
          slicedMobile[2],
          slicedMobile[0],
          slicedMobile[3],
          slicedMobile[4],
        ]
      : slicedMobile;
  const centerMobileHref = slicedMobile[0]?.href;
  const userIsOfficial = isOfficialRole(profile?.role);
  const officialHomeHref = userIsOfficial
    ? getDefaultRouteForRole(profile?.role)
    : '/admin';

  const isActive = (item: NavItem) => {
    if (item.exact || item.href === '/' || item.href === '/admin') {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const roleSubtitle =
    mode === 'admin'
      ? profile
        ? profile.role === 'konsehal' && profile.assigned_sitio
          ? `Konsehal • ${profile.assigned_sitio}`
          : ROLE_META[profile.role].label
        : 'Barangay Hall Officials'
      : 'Resident Portal';

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EFF6FF]/90 via-[#F8FAFC] to-[#ECFDF5]/45 text-[#0F172A] md:flex">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Primary sidebar navigation"
        className={cn(
          'hidden md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col border-r border-slate-200/80 bg-white transition-[width] duration-200 ease-in-out',
          sidebarCollapsed ? 'md:w-20' : 'md:w-68'
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link
            href={mode === 'admin' ? officialHomeHref : '/'}
            className={cn(
              'flex items-center gap-3 overflow-hidden',
              sidebarCollapsed && 'justify-center'
            )}
          >
            <BarangayLogo size="md" priority />
            {!sidebarCollapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-bold tracking-tight text-[#0F172A]">
                  {BARANGAY_INFO.name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {roleSubtitle}
                </p>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-expanded={!sidebarCollapsed}
            aria-label={
              sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F172A]',
              sidebarCollapsed && 'hidden'
            )}
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Expand button when collapsed */}
        {sidebarCollapsed && (
          <div className="flex justify-center border-b border-slate-100 py-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-expanded={false}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!sidebarCollapsed && (
            <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {mode === 'admin'
                ? profile?.role === 'treasurer'
                  ? 'Treasury & Collections'
                  : profile?.role === 'konsehal'
                    ? `${profile.assigned_sitio ?? 'Sitio'} Governance`
                    : 'Hall Operations'
                : 'Citizen Services'}
            </p>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] font-semibold text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#1D4ED8]',
                  sidebarCollapsed && 'justify-center px-0'
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'h-5 w-5 shrink-0 transition-colors',
                    active
                      ? 'text-[#FDE047]'
                      : 'text-slate-500 group-hover:text-[#2563EB]'
                  )}
                />
                {!sidebarCollapsed && (
                  <span className="flex-1 truncate">{item.label}</span>
                )}
                {!sidebarCollapsed && item.badge && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          {/* Cross-portal switch for officials */}
          {mode === 'resident' && userIsOfficial && (
            <div className="pt-4">
              {!sidebarCollapsed && (
                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Barangay Hall
                </p>
              )}
              <Link
                href={officialHomeHref}
                title={
                  sidebarCollapsed ? 'Barangay Hall Dashboard' : undefined
                }
                className={cn(
                  'flex items-center gap-3 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2.5 text-sm font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]/70',
                  sidebarCollapsed && 'justify-center px-0'
                )}
              >
                <Building2 className="h-5 w-5 shrink-0 text-[#3B82F6]" />
                {!sidebarCollapsed && (
                  <span className="truncate">Officials Dashboard</span>
                )}
              </Link>
            </div>
          )}

          {mode === 'admin' && (
            <div className="pt-4">
              {!sidebarCollapsed && (
                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Public Portal
                </p>
              )}
              <Link
                href="/"
                title={sidebarCollapsed ? 'Resident Portal View' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100',
                  sidebarCollapsed && 'justify-center px-0'
                )}
              >
                <Landmark className="h-5 w-5 shrink-0 text-slate-500" />
                {!sidebarCollapsed && (
                  <span className="truncate">Resident Portal</span>
                )}
              </Link>
            </div>
          )}
        </nav>

        {/* Bottom Account Panel */}
        <div className="border-t border-slate-100 p-3">
          {profile ? (
            <div className="space-y-2">
              <Link
                href="/profile"
                title={sidebarCollapsed ? profile.full_name : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-slate-50',
                  sidebarCollapsed && 'justify-center'
                )}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#1D4ED8]">
                  {getInitials(profile.full_name)}
                </div>
                {!sidebarCollapsed && (
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {profile.full_name}
                      </p>
                      {profile.is_verified && (
                        <CheckCircle2
                          aria-label="Verified Account"
                          className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]"
                        />
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {ROLE_META[profile.role].shortLabel} &middot;{' '}
                      {profile.role === 'konsehal' && profile.assigned_sitio
                        ? profile.assigned_sitio
                        : profile.sitio}
                    </p>
                  </div>
                )}
              </Link>

              <form action={logoutAction}>
                <button
                  type="submit"
                  title={sidebarCollapsed ? 'Sign Out' : undefined}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700',
                    sidebarCollapsed && 'justify-center px-0'
                  )}
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span>Sign Out</span>}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                href="/login"
                title={sidebarCollapsed ? 'Sign In' : undefined}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]',
                  sidebarCollapsed && 'px-0'
                )}
              >
                <LogIn className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span>Sign In</span>}
              </Link>
              {!sidebarCollapsed && mode === 'resident' && (
                <Link
                  href="/register"
                  className="block text-center text-xs font-medium text-slate-500 hover:text-[#3B82F6]"
                >
                  New resident? Register
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Top Mobile & Compact Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-[#1D4ED8] via-[#10B981] to-[#FACC15]"
          />
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
            {/* Mobile Menu Trigger + Brand */}
            <div className="flex items-center gap-2.5 md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label="Open navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-[#0F172A] shadow-2xs transition-all duration-150 hover:border-[#93C5FD] hover:bg-[#EFF6FF] active:scale-95"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <Link
                href={mode === 'admin' ? officialHomeHref : '/'}
                className="flex items-center gap-2.5"
              >
                <BarangayLogo size="sm" priority />
                <div className="leading-tight">
                  <p className="text-sm font-bold text-[#0F172A]">
                    {BARANGAY_INFO.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {mode === 'admin'
                      ? roleSubtitle
                      : BARANGAY_INFO.municipality}
                  </p>
                </div>
              </Link>
            </div>

            {/* Desktop Context Bar */}
            <div className="hidden items-center gap-2.5 md:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#1D4ED8]">
                <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                {BARANGAY_INFO.municipality}
              </span>
              {mode === 'admin' && profile && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
                    ROLE_META[profile.role].badgeClass
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {ROLE_META[profile.role].shortLabel}
                  {profile.role === 'konsehal' && profile.assigned_sitio
                    ? ` • ${profile.assigned_sitio}`
                    : ''}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-emerald-500"
                />
                Office Hours: {BARANGAY_INFO.officeHours}
              </span>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2">
              {profile ? (
                <>
                  {mode === 'resident' && userIsOfficial && (
                    <Link
                      href={officialHomeHref}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] md:hidden"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      Hall
                    </Link>
                  )}
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#DBEAFE] hover:bg-[#EFF6FF]/60"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#1D4ED8]">
                      {getInitials(profile.full_name)}
                    </span>
                    <span className="hidden max-w-36 truncate sm:inline">
                      {profile.full_name}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      {profile.role === 'konsehal' && profile.assigned_sitio
                        ? profile.assigned_sitio
                        : profile.sitio}
                    </span>
                  </Link>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors hover:bg-slate-50"
                  >
                    <User className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="hidden min-h-10 items-center rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] sm:inline-flex"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 focus:outline-none sm:px-6 lg:px-8 md:pb-10"
        >
          {children}
        </main>

        {/* Subtle Footer on Desktop */}
        <footer className="hidden border-t border-slate-200/70 bg-white/70 py-4 md:block">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-slate-500 lg:px-8">
            <p>
              &copy; {new Date().getFullYear()} {BARANGAY_INFO.name},{' '}
              {BARANGAY_INFO.municipality}.
            </p>
            <p>
              {email ? `Signed in as ${email}` : BARANGAY_INFO.hallAddress}
            </p>
          </div>
        </footer>
      </div>

      {/* Vibrant Royal-Blue Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#1E40AF] text-white shadow-[0_-6px_24px_rgba(30,58,138,0.2)] pb-safe md:hidden"
      >
        <div
          className={cn(
            'mx-auto grid max-w-lg items-end px-1.5 pt-1.5',
            mobileNavItems.length === 5
              ? 'grid-cols-5'
              : mobileNavItems.length === 4
                ? 'grid-cols-4'
                : mobileNavItems.length === 3
                  ? 'grid-cols-3'
                  : 'grid-cols-2'
          )}
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            const isCenterPrimary =
              mobileNavItems.length === 5 && item.href === centerMobileHref;

            if (isCenterPrimary) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className="flex min-w-0 flex-col items-center justify-center gap-1 pb-1 text-xs font-bold text-[#FDE047]"
                >
                  <span
                    className={cn(
                      '-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#F59E0B] text-[#0F172A] shadow-lg ring-4 transition-transform duration-150 active:scale-95',
                      active ? 'ring-white scale-105' : 'ring-white/90'
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="max-w-full truncate leading-none">
                    {item.shortLabel}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'font-bold text-[#FDE047]'
                    : 'text-blue-100 hover:text-white'
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-11 items-center justify-center rounded-full transition-all duration-150',
                    active
                      ? 'bg-white/20 text-[#FDE047] ring-1 ring-[#FDE047]/50'
                      : 'bg-transparent'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate leading-none">
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Mobile Full Navigation Drawer (Native Top-Layer <dialog>, Left-Anchored) */}
      <ModalDialog
        open={mobileMenuOpen}
        onClose={() => {
          setMobileMenuOpen(false);
          setDrawerDragOffset(0);
        }}
        placement="drawer-left"
        ariaLabelledBy="mobile-nav-title"
        panelClassName="max-w-[19rem] border-r border-slate-200/90"
      >
        <div
          id="mobile-nav-drawer"
          onTouchStart={handleDrawerTouchStart}
          onTouchMove={handleDrawerTouchMove}
          onTouchEnd={handleDrawerTouchEnd}
          style={
            drawerDragOffset < 0
              ? {
                  transform: `translate3d(${drawerDragOffset}px, 0, 0)`,
                  transition: 'none',
                }
              : undefined
          }
          className="pt-safe pb-safe flex h-full flex-col bg-white text-[#0F172A]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
            <Link
              href={mode === 'admin' ? officialHomeHref : '/'}
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-w-0 items-center gap-2.5"
            >
              <BarangayLogo size="md" />
              <div className="min-w-0">
                <h2
                  id="mobile-nav-title"
                  className="truncate text-sm font-bold text-[#0F172A]"
                >
                  {BARANGAY_INFO.name}
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {roleSubtitle}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F172A] active:scale-95"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav
            aria-label="Mobile drawer navigation"
            className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4"
          >
            <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {mode === 'admin'
                ? profile?.role === 'treasurer'
                  ? 'Treasury & Collections'
                  : profile?.role === 'konsehal'
                    ? `${profile.assigned_sitio ?? 'Sitio'} Governance`
                    : 'Hall Operations'
                : 'Citizen Services'}
            </p>

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.99]',
                    active
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] font-semibold text-white shadow-sm'
                      : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      'h-5 w-5 shrink-0',
                      active ? 'text-[#FDE047]' : 'text-slate-500'
                    )}
                  />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {mode === 'resident' && userIsOfficial && (
              <div className="pt-3">
                <Link
                  href={officialHomeHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2.5 text-sm font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]/70"
                >
                  <Building2
                    className="h-5 w-5 shrink-0 text-[#3B82F6]"
                    aria-hidden="true"
                  />
                  <span>Officials Dashboard</span>
                </Link>
              </div>
            )}

            {mode === 'admin' && (
              <div className="pt-3">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <Landmark
                    className="h-5 w-5 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                  <span>Resident Portal</span>
                </Link>
              </div>
            )}
          </nav>

          {profile ? (
            <div className="space-y-2 border-t border-slate-100 bg-[#F8FAFC]/80 p-3">
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#1D4ED8]">
                  {getInitials(profile.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {profile.full_name}
                    </p>
                    {profile.is_verified && (
                      <CheckCircle2
                        aria-label="Verified Account"
                        className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]"
                      />
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {ROLE_META[profile.role].shortLabel} &middot;{' '}
                    {profile.role === 'konsehal' && profile.assigned_sitio
                      ? profile.assigned_sitio
                      : profile.sitio}
                  </p>
                </div>
              </Link>

              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 bg-[#F8FAFC]/80 p-3">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <LogIn className="h-4 w-4 text-[#3B82F6]" aria-hidden="true" />
                Sign In
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#3B82F6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
