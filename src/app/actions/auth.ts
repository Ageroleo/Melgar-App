'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  DEMO_SESSION_COOKIE,
  findDemoAccountByCredentials,
} from '@/lib/auth/demo-accounts';
import {
  BARANGAY_SITIOS,
  getDefaultRouteForRole,
  isOfficialRole,
} from '@/lib/constants/barangay';
import { sanitizeRedirectPath } from '@/lib/utils';
import type { Sitio } from '@/types/database';

export interface AuthActionState {
  error?: string;
  success?: string;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const redirectTo = sanitizeRedirectPath(
    String(formData.get('redirectTo') ?? '')
  );

  if (!email || !password) {
    return { error: 'Please enter both your email address and password.' };
  }

  const demoAccount = findDemoAccountByCredentials(email, password);
  const canUseDemoLogin =
    !isSupabaseConfigured() || process.env.NODE_ENV !== 'production';

  // Local Preview Mode (no Supabase env configured): authenticate via hardcoded official accounts
  if (!isSupabaseConfigured()) {
    if (!demoAccount) {
      return {
        error:
          'Invalid email or password. Use one of the hardcoded Barangay Official accounts or configure Supabase in .env.local.',
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(DEMO_SESSION_COOKIE, demoAccount.profile.id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    });

    revalidatePath('/', 'layout');
    const roleDefault = getDefaultRouteForRole(demoAccount.profile.role);
    const destination =
      redirectTo && redirectTo !== '/admin' ? redirectTo : roleDefault;
    redirect(destination);
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    // Allow local dev fallback to hardcoded official accounts if not yet seeded in Supabase Auth
    if (canUseDemoLogin && demoAccount) {
      const cookieStore = await cookies();
      cookieStore.set(DEMO_SESSION_COOKIE, demoAccount.profile.id, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24,
      });

      revalidatePath('/', 'layout');
      const roleDefault = getDefaultRouteForRole(demoAccount.profile.role);
      const destination =
        redirectTo && redirectTo !== '/admin' ? redirectTo : roleDefault;
      redirect(destination);
    }

    return {
      error:
        error?.message === 'Invalid login credentials'
          ? 'Invalid email or password. Please check your credentials and try again.'
          : error?.message || 'Unable to sign in right now. Please try again.',
    };
  }

  // Clear any leftover demo cookie once authenticated against live Supabase
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_SESSION_COOKIE);

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active, assigned_sitio')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profile && isOfficialRole(profile.role) && profile.is_active === false) {
    await supabase.auth.signOut();
    return {
      error:
        'This official account is currently deactivated. Please contact the Punong Barangay.',
    };
  }

  if (profile?.role === 'konsehal' && !profile.assigned_sitio) {
    await supabase.auth.signOut();
    return {
      error:
        'No Sitio assignment found for this Konsehal account. Please ask the Kapitan to assign your Sitio first.',
    };
  }

  revalidatePath('/', 'layout');

  const roleDefault = getDefaultRouteForRole(profile?.role);
  const destination =
    redirectTo && redirectTo !== '/admin' ? redirectTo : roleDefault;
  redirect(destination);
}

export async function officialLoginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file — or explore the Official Dashboards in Local Preview Mode from /admin.',
    };
  }

  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const redirectTo = sanitizeRedirectPath(
    String(formData.get('redirectTo') ?? '')
  );

  if (!email || !password) {
    return {
      error: 'Please enter both your official email address and password.',
    };
  }

  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return {
      error:
        error?.message === 'Invalid login credentials'
          ? 'Invalid official credentials. Please verify your Barangay Hall email and password.'
          : error?.message ||
            'Unable to verify official credentials right now. Please try again.',
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active, assigned_sitio')
    .eq('id', data.user.id)
    .maybeSingle();

  // Strictly block residents from entering via /official-login
  if (!profile || !isOfficialRole(profile.role)) {
    await supabase.auth.signOut();
    revalidatePath('/', 'layout');
    redirect('/login?notice=officials_only');
  }

  if (profile.is_active === false) {
    await supabase.auth.signOut();
    revalidatePath('/', 'layout');
    return {
      error:
        'Your Barangay Official account is currently deactivated. Please coordinate with the Punong Barangay (Kapitan).',
    };
  }

  if (profile.role === 'konsehal' && !profile.assigned_sitio) {
    await supabase.auth.signOut();
    revalidatePath('/', 'layout');
    return {
      error:
        'No Sitio assignment found for this Konsehal account. Please ask the Kapitan to assign your Sitio first.',
    };
  }

  revalidatePath('/', 'layout');

  const roleHome = getDefaultRouteForRole(profile.role);
  const destination =
    redirectTo && redirectTo.startsWith('/admin/') ? redirectTo : roleHome;
  redirect(destination);
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file.',
    };
  }

  const fullName = String(formData.get('full_name') ?? '').trim();
  const contactNumber = String(formData.get('contact_number') ?? '').trim();
  const sitioRaw = String(formData.get('sitio') ?? '').trim();
  const address = String(formData.get('address') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirm_password') ?? '');

  if (fullName.length < 2) {
    return { error: 'Please enter your full name (at least 2 characters).' };
  }

  const cleanedPhone = contactNumber.replace(/[\s\-()]/g, '');
  if (!/^(\+63|0)[0-9]{9,10}$/.test(cleanedPhone)) {
    return {
      error:
        'Please enter a valid Philippine mobile or landline number (e.g., 0917-123-4567).',
    };
  }

  if (!BARANGAY_SITIOS.includes(sitioRaw as Sitio)) {
    return {
      error:
        'Please select your Sitio (Balunbon, Ilaya 1, Ilaya 2, Hilltop, Centro, Centro-East, or Bonifacio).',
    };
  }

  if (!email || !email.includes('@')) {
    return { error: 'Please enter a valid email address.' };
  }

  if (password.length < 8) {
    return { error: 'Password must be at least 8 characters long.' };
  }

  if (password !== confirmPassword) {
    return { error: 'Passwords do not match. Please re-enter to confirm.' };
  }

  const headerList = await headers();
  const origin =
    headerList.get('origin') ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'http://localhost:3000';

  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        full_name: fullName,
        contact_number: contactNumber,
        sitio: sitioRaw,
        address: address || null,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  // If Supabase has email confirmations disabled, session is immediately active
  if (data.session) {
    revalidatePath('/', 'layout');
    redirect('/');
  }

  return {
    success:
      'Registration received! Please check your email inbox to verify your account before signing in.',
  };
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_SESSION_COOKIE);

  if (isSupabaseConfigured()) {
    const supabase = await createServerClient();
    await supabase.auth.signOut();
  }
  revalidatePath('/', 'layout');
  redirect('/login');
}
