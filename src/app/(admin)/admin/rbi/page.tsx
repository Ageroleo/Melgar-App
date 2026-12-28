import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ClipboardList, ShieldCheck } from 'lucide-react';
import { AdminRbiDashboard } from '@/components/admin/admin-rbi-dashboard';
import {
  compareSitios,
  getDefaultRouteForRole,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  HouseholdWithMembers,
  RbiSitioSummary,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — RBI Census & Vulnerability Dashboard',
};

export default async function AdminRbiPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  const canVerifyAndExport = !configured || isExecutiveRole(profile?.role);

  let households: HouseholdWithMembers[] = [];
  let sitioSummaries: RbiSitioSummary[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const [{ data: summaryRows }, { data: hhRows }] = await Promise.all([
      supabase.rpc('get_rbi_sitio_summary'),
      supabase
        .from('households')
        .select(
          '*, head:profiles!households_household_head_id_fkey(id, full_name, sitio, contact_number, is_verified), members:household_members(*)'
        )
        .order('sitio', { ascending: true })
        .order('updated_at', { ascending: false })
        .limit(200),
    ]);

    sitioSummaries = [...((summaryRows ?? []) as RbiSitioSummary[])].sort(
      (a, b) => compareSitios(a.sitio, b.sitio)
    );
    households = [
      ...((hhRows ?? []) as unknown as HouseholdWithMembers[]),
    ].sort((a, b) => compareSitios(a.sitio, b.sitio));
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <ClipboardList className="h-3.5 w-3.5" />
              Registry of Barangay Inhabitants (Digital RBI)
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Barangay Census &amp; Vulnerability Dashboard
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Monitor registered households, Senior Citizens, PWDs, Solo
              Parents, Pregnant/Lactating mothers, and 4Ps beneficiaries grouped
              by Sitio for BDRRMC rescue planning and Ayuda masterlists.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live RBI Census' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminRbiDashboard
        initialHouseholds={households}
        sitioSummaries={sitioSummaries}
        canVerifyAndExport={canVerifyAndExport}
        isLive={configured}
      />
    </div>
  );
}
