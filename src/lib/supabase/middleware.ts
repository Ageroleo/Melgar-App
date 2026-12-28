import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database, UserRole } from '@/types/database';
import {
  getDefaultRouteForRole,
  isExecutiveRole,
  isKapitanRole,
  isOfficialRole,
  isTreasuryRole,
} from '@/lib/constants/barangay';
import {
  DEMO_SESSION_COOKIE,
  findDemoAccountById,
} from '@/lib/auth/demo-accounts';
import { isSupabaseConfigured } from '@/lib/supabase/config';

const AUTH_ROUTES = ['/login', '/register', '/official-login'];

const PROTECTED_RESIDENT_PREFIXES = [
  '/certificates',
  '/complaints',
  '/blotter',
  '/bookings',
  '/facilities',
  '/household',
  '/profile',
];

const EXECUTIVE_ONLY_PREFIXES = [
  '/admin/secretary',
  '/admin/blotter',
  '/admin/certificates',
  '/admin/rbi',
  '/admin/residents',
  '/admin/hotlines',
];

const NON_TREASURER_ADMIN_PREFIXES = [
  '/admin/complaints',
  '/admin/announcements',
  '/admin/health',
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isOfficialAllowedOnAdminRoute(
  pathname: string,
  role: UserRole
): boolean {
  // Kapitan (Super Admin) has unrestricted access to every /admin module
  if (isKapitanRole(role)) return true;

  // Kapitan command & officials manager is strictly Kapitan-only
  if (matchesPrefix(pathname, ['/admin/kapitan'])) {
    return false;
  }

  // Treasurer workspace is Kapitan + Treasurer only (blocked for Secretary & Konsehal)
  if (matchesPrefix(pathname, ['/admin/treasurer'])) {
    return isTreasuryRole(role);
  }

  // Konsehal Sitio workspace is Kapitan + Konsehal only
  if (matchesPrefix(pathname, ['/admin/konsehal'])) {
    return role === 'konsehal';
  }

  // Executive operations (Secretary workspace, Certificates, Blotter, RBI, Hotlines)
  if (matchesPrefix(pathname, EXECUTIVE_ONLY_PREFIXES)) {
    return isExecutiveRole(role);
  }

  // Equipment & Court Borrowing Queue: Kapitan, Secretary, Treasurer
  if (matchesPrefix(pathname, ['/admin/bookings'])) {
    return role === 'secretary' || role === 'treasurer';
  }

  // Announcements and Health Station: Kapitan, Secretary, Konsehal (blocked for Treasurer)
  if (matchesPrefix(pathname, NON_TREASURER_ADMIN_PREFIXES)) {
    return role === 'secretary' || role === 'konsehal';
  }

  return true;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const { pathname } = request.nextUrl;
  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isProtectedResidentRoute = matchesPrefix(
    pathname,
    PROTECTED_RESIDENT_PREFIXES
  );

  const demoAccount = findDemoAccountById(
    request.cookies.get(DEMO_SESSION_COOKIE)?.value
  );

  const applyDemoRouting = () => {
    if (!demoAccount) return null;
    const role = demoAccount.profile.role;

    if (isAuthRoute) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = getDefaultRouteForRole(role);
      targetUrl.search = '';
      return NextResponse.redirect(targetUrl);
    }

    if (pathname === '/admin') {
      const roleHomeUrl = request.nextUrl.clone();
      roleHomeUrl.pathname = getDefaultRouteForRole(role);
      return NextResponse.redirect(roleHomeUrl);
    }

    if (isAdminRoute && !isOfficialAllowedOnAdminRoute(pathname, role)) {
      const fallbackUrl = request.nextUrl.clone();
      fallbackUrl.pathname = getDefaultRouteForRole(role);
      fallbackUrl.searchParams.set('notice', 'restricted');
      return NextResponse.redirect(fallbackUrl);
    }

    return null;
  };

  if (!isSupabaseConfigured()) {
    const demoRedirect = applyDemoRouting();
    if (demoRedirect) return demoRedirect;
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Always verify user via auth server rather than trusting cookie payload alone
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Unauthenticated redirects -> unified /login (or dev demo session if present)
  if (!user) {
    if (process.env.NODE_ENV !== 'production' && demoAccount) {
      const demoRedirect = applyDemoRouting();
      if (demoRedirect) return demoRedirect;
      return supabaseResponse;
    }

    if (isAdminRoute || isProtectedResidentRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(loginUrl);
    }

    return supabaseResponse;
  }

  // Fetch user role only when routing decisions depend on profiles.role
  if (isAuthRoute || isAdminRoute) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .maybeSingle();

    const role: UserRole = profile?.role ?? 'resident';
    const isActiveOfficial =
      isOfficialRole(role) && profile?.is_active !== false;

    // Redirect signed-in users away from /login, /register, and /official-login
    if (isAuthRoute) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = isActiveOfficial
        ? getDefaultRouteForRole(role)
        : '/';
      targetUrl.search = '';
      return NextResponse.redirect(targetUrl);
    }

    // All /admin routes require an active Barangay Official role
    if (isAdminRoute && !isActiveOfficial) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = '/';
      homeUrl.searchParams.set('notice', 'unauthorized');
      return NextResponse.redirect(homeUrl);
    }

    // Redirect bare /admin to the official's tailored role workspace
    if (pathname === '/admin') {
      const roleHomeUrl = request.nextUrl.clone();
      roleHomeUrl.pathname = getDefaultRouteForRole(role);
      return NextResponse.redirect(roleHomeUrl);
    }

    // Granular per-role module guard (zero cross-module leaks)
    if (isAdminRoute && !isOfficialAllowedOnAdminRoute(pathname, role)) {
      const fallbackUrl = request.nextUrl.clone();
      fallbackUrl.pathname = getDefaultRouteForRole(role);
      fallbackUrl.searchParams.set('notice', 'restricted');
      return NextResponse.redirect(fallbackUrl);
    }
  }

  return supabaseResponse;
}
