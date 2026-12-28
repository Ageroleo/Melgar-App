import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';
import { sanitizeRedirectPath } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Sign In',
  description:
    'Sign in to the Barangay Digital Portal to request certificates, file reports, and view Sitio updates.',
};

interface LoginPageProps {
  searchParams: Promise<{
    redirectTo?: string;
    error?: string;
    notice?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo = sanitizeRedirectPath(params.redirectTo) ?? undefined;

  const initialError =
    params.error === 'auth_callback_failed'
      ? 'We could not complete email verification. Please try signing in again.'
      : undefined;

  const initialNotice =
    params.notice === 'officials_only'
      ? 'This portal is restricted to Barangay Officials. Please use the Resident Login.'
      : undefined;

  return (
    <LoginForm
      redirectTo={redirectTo}
      initialError={initialError}
      initialNotice={initialNotice}
    />
  );
}
