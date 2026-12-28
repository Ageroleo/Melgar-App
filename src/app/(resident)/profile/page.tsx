import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BadgeCheck,
  Clock,
  Home,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Shield,
} from 'lucide-react';
import { logoutAction } from '@/app/(auth)/actions';
import { ROLE_META } from '@/lib/constants/barangay';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';
import { cn, getInitials } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'My Resident Profile',
};

export default async function ResidentProfilePage() {
  const { profile, email } = await getCurrentUserAndProfile();

  if (!profile) {
    return (
      <div className="rounded-xl border border-slate-200/85 bg-white p-8 text-center shadow-xs">
        <h1 className="text-lg font-bold text-[#0F172A]">
          Sign in to view your resident profile
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Your Sitio details and RBI verification status appear here once signed
          in.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex items-center rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2563EB]"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  const roleMeta = ROLE_META[profile.role];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DBEAFE] text-lg font-bold text-[#1D4ED8]">
              {getInitials(profile.full_name)}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">
                {profile.full_name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                    roleMeta.badgeClass
                  )}
                >
                  <Shield className="h-3 w-3" />
                  {roleMeta.label}
                </span>
                {profile.is_verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <BadgeCheck className="h-3 w-3" />
                    Verified RBI
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                    <Clock className="h-3 w-3" />
                    Pending RBI Verification
                  </span>
                )}
              </div>
            </div>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </form>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50/80 p-3.5">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
              Assigned Sitio
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
              {profile.sitio}
            </dd>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Phone className="h-3.5 w-3.5 text-[#3B82F6]" />
              Contact Number
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
              {profile.contact_number || 'Not provided'}
            </dd>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Mail className="h-3.5 w-3.5 text-[#3B82F6]" />
              Email Address
            </dt>
            <dd className="mt-1 truncate text-sm font-semibold text-[#0F172A]">
              {email || 'Not available'}
            </dd>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Home className="h-3.5 w-3.5 text-[#3B82F6]" />
              Street Address
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
              {profile.address || 'Not provided'}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
