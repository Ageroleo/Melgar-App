'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import { registerAction, type AuthActionState } from '@/app/(auth)/actions';
import { BARANGAY_SITIOS } from '@/lib/constants/barangay';

const initialState: AuthActionState = {};

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#BFDBFE]/90 bg-white shadow-lg">
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-[#1D4ED8] via-[#10B981] to-[#FACC15]"
      />
      <div className="p-6 sm:p-8">
      <div className="mb-6 space-y-1.5 text-center">
        <span className="inline-flex items-center rounded-full bg-gradient-to-r from-[#DBEAFE] to-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
          Resident Onboarding
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Create your resident account
        </h1>
        <p className="text-sm text-slate-500">
          Register with your Sitio details to access online Barangay Hall
          services.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{state.error}</span>
        </div>
      )}

      {state.success && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div className="space-y-1">
            <p className="font-medium">{state.success}</p>
            <Link
              href="/login"
              className="inline-block text-xs font-semibold text-emerald-700 underline"
            >
              Proceed to Sign In &rarr;
            </Link>
          </div>
        </div>
      )}

      <form action={formAction} className="space-y-4">
        {/* Full Name */}
        <div>
          <label
            htmlFor="full_name"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Full Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="full_name"
              name="full_name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              placeholder="Juan M. Dela Cruz"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>
        </div>

        {/* Contact Number */}
        <div>
          <label
            htmlFor="contact_number"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Contact Number <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="contact_number"
              name="contact_number"
              type="tel"
              autoComplete="tel"
              required
              placeholder="0917-123-4567"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>
        </div>

        {/* Sitio (Required) */}
        <div>
          <label
            htmlFor="sitio"
            className="mb-1.5 flex items-center justify-between text-sm font-medium text-[#0F172A]"
          >
            <span>
              Sitio <span className="text-rose-500">*</span>
            </span>
            <span className="text-xs font-medium text-slate-500">Required</span>
          </label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <select
              id="sitio"
              name="sitio"
              required
              aria-required="true"
              defaultValue=""
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-[#0F172A] transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            >
              <option value="" disabled>
                Select your Sitio...
              </option>
              {BARANGAY_SITIOS.map((sitio) => (
                <option key={sitio} value={sitio}>
                  {sitio}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-500"
            >
              ▾
            </span>
          </div>
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-[#0F172A]"
          >
            Email Address <span className="text-rose-500">*</span>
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

        {/* Passwords */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[#0F172A]"
            >
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="Min. 8 characters"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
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

          <div>
            <label
              htmlFor="confirm_password"
              className="mb-1.5 block text-sm font-medium text-[#0F172A]"
            >
              Confirm Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="confirm_password"
                name="confirm_password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>
          </div>
        </div>

        <p className="rounded-xl bg-[#EFF6FF] px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
          New registrations are created with the{' '}
          <span className="font-semibold text-[#1D4ED8]">Resident</span> role.
          Your Barangay Secretary will verify your RBI residency record for
          faster document release.
        </p>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#059669] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-[#1D4ED8] hover:to-[#047857] active:scale-[0.99] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating resident profile...
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Create Resident Account
            </>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        Already have a portal account?{' '}
        <Link
          href="/login"
          className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
        >
          Sign in instead
        </Link>
      </div>
      </div>
    </div>
  );
}
