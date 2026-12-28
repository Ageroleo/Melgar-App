import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ShieldCheck, UserCog } from 'lucide-react';
import { KapitanOfficialsManager } from '@/components/admin/kapitan-officials-manager';
import {
  compareSitios,
  getDefaultRouteForRole,
  isKapitanRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export const metadata: Metadata = {
  title: 'Kapitan — Officials & 7-Sitio Assignment Manager',
  description:
    'Assign and manage Barangay Officials, 7 Sitio Konsehals, committee designations, and account status.',
};

export default async function KapitanOfficialsPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (profile && !isKapitanRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let profiles: Profile[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('sitio', { ascending: true })
      .order('role', { ascending: true })
      .order('full_name', { ascending: true })
      .limit(200);

    profiles = [...(data ?? [])].sort(
      (a, b) =>
        compareSitios(a.sitio, b.sitio) ||
        a.full_name.localeCompare(b.full_name)
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
        <Link
          href="/admin/kapitan"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Kapitan Command Dashboard
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <UserCog className="h-3.5 w-3.5" />
              Punong Barangay Exclusive Access
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Barangay Officials &amp; 7-Sitio Assignment Manager
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Assign each of the 7 Barangay Konsehals to Balunbon through Sitio
              7, manage committee titles, promote resident accounts to official
              roles, or deactivate former officials.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live RBAC Directory' : 'Database Offline'}
          </span>
        </div>
      </div>

      <KapitanOfficialsManager
        initialProfiles={profiles}
        currentUserId={profile?.id ?? null}
        isConfigured={configured}
      />
    </div>
  );
}
