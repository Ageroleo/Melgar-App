import type { Metadata } from 'next';
import { MessageSquareWarning, ShieldCheck } from 'lucide-react';
import { ResidentComplaintsHub } from '@/components/complaints/resident-complaints-hub';
import { SAMPLE_BARANGAY_COMPLAINTS } from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { BarangayComplaint } from '@/types/database';

export const metadata: Metadata = {
  title: 'Barangay Complaints & Feedback',
  description:
    'Submit community complaints, infrastructure repair requests, sanitation issues, and service feedback to Barangay Hall.',
};

export default async function ResidentComplaintsPage() {
  const { userId, profile, configured } = await getCurrentUserAndProfile();
  let complaints: BarangayComplaint[] = [];
  let isDemoData = false;

  if (!configured) {
    complaints = SAMPLE_BARANGAY_COMPLAINTS;
    isDemoData = true;
  } else if (userId) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('barangay_complaints')
      .select('*')
      .eq('resident_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    complaints = data ?? [];
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <MessageSquareWarning className="h-3.5 w-3.5" />
              Citizen Complaints &amp; Concerns Desk
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Submit &amp; Track Barangay Complaints
            </h1>
            <p className="max-w-2xl text-sm text-slate-600">
              Send concerns about roads, streetlights, drainage, garbage pickup,
              curfew/noise, or office services directly to Barangay Hall and your
              assigned Sitio Konsehal.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Direct Hall Dispatch' : 'Preview Mode'}
          </span>
        </div>
      </section>

      <ResidentComplaintsHub
        complaints={complaints}
        defaultSitio={profile?.sitio ?? 'Balunbon'}
        isDemoData={isDemoData}
      />
    </div>
  );
}
