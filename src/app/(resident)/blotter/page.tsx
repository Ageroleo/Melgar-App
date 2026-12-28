import type { Metadata } from 'next';
import Link from 'next/link';
import { FilePlus2, Lock, ShieldAlert } from 'lucide-react';
import { ResidentBlotterList } from '@/components/blotter/resident-blotter-list';
import { SAMPLE_BLOTTER_REPORTS } from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { BlotterReport } from '@/types/database';

export const metadata: Metadata = {
  title: 'Incident & Blotter Reports',
};

export default async function ResidentBlotterPage() {
  const { userId, configured } = await getCurrentUserAndProfile();
  let reports: BlotterReport[] = [];
  let isDemoData = false;

  if (!configured) {
    reports = SAMPLE_BLOTTER_REPORTS;
    isDemoData = true;
  } else if (userId) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('blotter_reports')
      .select('*')
      .eq('complainant_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    reports = data ?? [];
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <ShieldAlert className="h-3.5 w-3.5" />
              Katarungang Pambarangay
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Private Incident &amp; Blotter Reports
            </h1>
            <p className="max-w-2xl text-sm text-slate-600">
              File confidential barangay complaints, upload private evidence
              photos, and track scheduled Lupong Tagapamayapa mediation
              sessions.
            </p>
          </div>

          <Link
            href="/blotter/new"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
          >
            <FilePlus2 className="h-4 w-4" />
            File Incident Report
          </Link>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" />
          <p>
            <span className="font-semibold">Strict Database Privacy (RLS):</span>{' '}
            Your blotter filings, mediation hearings, and evidence photos are
            accessible exclusively to you (the complainant), the Barangay
            Secretary, and the Punong Barangay. Other residents and Barangay
            Treasurer accounts have zero access.
          </p>
        </div>
      </section>

      <ResidentBlotterList reports={reports} isDemoData={isDemoData} />
    </div>
  );
}
