import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Lock, Scale, ShieldCheck } from 'lucide-react';
import { AdminBlotterDocket } from '@/components/admin/admin-blotter-docket';
import {
  getDefaultRouteForRole,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { BlotterReportWithDetails } from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Confidential KP Blotter Docket',
};

export default async function AdminBlotterPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let cases: BlotterReportWithDetails[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('blotter_reports')
      .select(
        '*, complainant:profiles!blotter_reports_complainant_id_fkey(id, full_name, sitio, contact_number, address, is_verified), hearings:blotter_hearings(*)'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    cases = (data ?? []) as unknown as BlotterReportWithDetails[];
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                <Scale className="h-3.5 w-3.5" />
                Katarungang Pambarangay
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                <Lock className="h-3 w-3 text-[#3B82F6]" />
                Kapitan &amp; Secretary Only (Strict RLS)
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Confidential Blotter &amp; Lupon Case Docket
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Investigate private resident complaints, schedule 1st–3rd Lupon
              mediation summons, record amicable settlements, or issue
              Certificates to File Action (CFA).
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live Private Docket' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminBlotterDocket cases={cases} />
    </div>
  );
}
