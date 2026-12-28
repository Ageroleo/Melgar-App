import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { BlotterCaseManager } from '@/components/admin/blotter-case-manager';
import {
  getDefaultRouteForRole,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  BlotterHearing,
  BlotterReportWithDetails,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Case Investigation & Lupon Scheduler',
};

interface AdminBlotterDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminBlotterDetailPage({
  params,
}: AdminBlotterDetailPageProps) {
  const { id } = await params;
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let caseRecord: BlotterReportWithDetails | null = null;
  let hearings: BlotterHearing[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const [{ data: report }, { data: hearingRows }] = await Promise.all([
      supabase
        .from('blotter_reports')
        .select(
          '*, complainant:profiles!blotter_reports_complainant_id_fkey(id, full_name, sitio, contact_number, address, is_verified)'
        )
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('blotter_hearings')
        .select('*')
        .eq('blotter_id', id)
        .order('hearing_number', { ascending: true }),
    ]);

    if (report) {
      caseRecord = report as unknown as BlotterReportWithDetails;
      hearings = hearingRows ?? [];
    }
  }

  if (!caseRecord) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/blotter"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Confidential KP Docket
        </Link>

        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          <Lock className="h-3 w-3 text-[#3B82F6]" />
          Restricted Official Case File
        </span>
      </div>

      <BlotterCaseManager
        initialCase={caseRecord}
        initialHearings={hearings}
        isLive={configured}
      />
    </div>
  );
}
