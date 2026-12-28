import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PhoneCall, ShieldCheck } from 'lucide-react';
import { AdminHotlinesManager } from '@/components/admin/admin-hotlines-manager';
import {
  getDefaultRouteForRole,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { EmergencyHotlineRow } from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Emergency Hotlines Manager',
};

export default async function AdminHotlinesPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let hotlines: EmergencyHotlineRow[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('emergency_hotlines')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('agency_name', { ascending: true });

    if (data && data.length > 0) {
      hotlines = data;
    } else if (data) {
      hotlines = [];
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <PhoneCall className="h-3.5 w-3.5" />
              Secretary &amp; Kapitan Directory Desk
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Emergency Hotlines Manager
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Update Barangay Tanod, BHS, MDRRMO Naujan, PNP, BFP, and ORMECO
              hotline numbers directly from the dashboard without editing code.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live Directory' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminHotlinesManager
        initialHotlines={hotlines}
        isLive={configured}
      />
    </div>
  );
}
