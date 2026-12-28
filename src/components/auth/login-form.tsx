'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
} from 'lucide-react';
import { loginAction, type AuthActionState } from '@/app/actions/auth';

interface LoginFormProps {
  redirectTo?: string;
  initialError?: string;
  initialNotice?: string;
}

const initialState: AuthActionState = {};

export function LoginForm({
  redirectTo,
  initialError,
  initialNotice,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );
  const [showPassword, setShowPassword] = useState(false);

  const displayError = state.error || initialError;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#BFDBFE]/90 bg-white shadow-lg">
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-[#1D4ED8] via-[#0EA5E9] to-[#FACC15]"
      />
      <div className="p-6 sm:p-8">
      <div className="mb-6 space-y-1.5 text-center">
        <span className="inline-flex items-center rounded-full bg-gradient-to-r from-[#DBEAFE] to-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
          Barangay Digital Portal
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Sign in to your account
        </h1>
        <p className="text-sm text-slate-500">
          Access barangay certificates, Sitio advisories, health bookings, and
          community services.
        </p>
      </div>

      {initialNotice && !displayError && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{initialNotice}</span>
        </div>
      )}

      {displayError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{displayError}</span>
        </div>
      )}

      <form action={formAction} className="space-y-4">
        {redirectTo && (
          <input type="hidden" name="redirectTo" value={redirectTo} />
        )}

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="juan.delacruz@example.com"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Password
            </label>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-[#1D4ED8] hover:to-[#1E40AF] active:scale-[0.99] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              Sign In
            </>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        New resident in the barangay?{' '}
        <Link
          href="/register"
          className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
        >
          Register an account
        </Link>
      </div>
      </div>
    </div>
  );
}
