import { createServerClient as createSupabaseServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database, Profile } from '@/types/database';
import { getSupabaseEnv, isSupabaseConfigured } from '@/lib/supabase/config';
import {
  DEMO_SESSION_COOKIE,
  findDemoAccountById,
} from '@/lib/auth/demo-accounts';

export async function createServerClient() {
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createSupabaseServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is not permitted.
          // Middleware handles refreshing auth session cookies.
        }
      },
    },
  });
}

export async function getCurrentUserAndProfile(): Promise<{
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  configured: boolean;
}> {
  const cookieStore = await cookies();
  const demoAccount = findDemoAccountById(
    cookieStore.get(DEMO_SESSION_COOKIE)?.value
  );

  if (!isSupabaseConfigured()) {
    if (demoAccount) {
      return {
        userId: demoAccount.profile.id,
        email: demoAccount.email,
        profile: demoAccount.profile,
        configured: false,
      };
    }

    return {
      userId: null,
      email: null,
      profile: null,
      configured: false,
    };
  }

  try {
    const supabase = await createServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      if (process.env.NODE_ENV !== 'production' && demoAccount) {
        return {
          userId: demoAccount.profile.id,
          email: demoAccount.email,
          profile: demoAccount.profile,
          configured: false,
        };
      }

      return {
        userId: null,
        email: null,
        profile: null,
        configured: true,
      };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    return {
      userId: user.id,
      email: user.email ?? null,
      profile: profile ?? null,
      configured: true,
    };
  } catch {
    if (process.env.NODE_ENV !== 'production' && demoAccount) {
      return {
        userId: demoAccount.profile.id,
        email: demoAccount.email,
        profile: demoAccount.profile,
        configured: false,
      };
    }

    return {
      userId: null,
      email: null,
      profile: null,
      configured: true,
    };
  }
}
