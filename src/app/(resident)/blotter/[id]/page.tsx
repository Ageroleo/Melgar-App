import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileOutput,
  FileText,
  Handshake,
  Lock,
  MapPin,
  User,
} from 'lucide-react';
import { BlotterStatusBadge } from '@/components/blotter/blotter-status-badge';
import { EvidenceGallery } from '@/components/blotter/evidence-gallery';
import { MediationTimeline } from '@/components/blotter/mediation-timeline';
import {
  BLOTTER_STATUS_META,
  SAMPLE_BLOTTER_REPORTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  BlotterHearing,
  BlotterReportWithDetails,
} from '@/types/database';
import { formatFullDateTime } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Confidential Case Details',
};

interface ResidentBlotterDetailProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filed?: string }>;
}

export default async function ResidentBlotterDetailPage({
  params,
  searchParams,
}: ResidentBlotterDetailProps) {
  const { id } = await params;
  const query = await searchParams;
  const { configured } = await getCurrentUserAndProfile();

  let caseRecord: BlotterReportWithDetails | null = null;
  let hearings: BlotterHearing[] = [];

  if (!configured) {
    const sample =
      SAMPLE_BLOTTER_REPORTS.find((item) => item.id === id) ??
      SAMPLE_BLOTTER_REPORTS[0];
    caseRecord = sample;
    hearings = sample.hearings ?? [];
  } else {
    const supabase = await createServerClient();
    const [{ data: report }, { data: hearingRows }] = await Promise.all([
      supabase.from('blotter_reports').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('blotter_hearings')
        .select('*')
        .eq('blotter_id', id)
        .order('hearing_number', { ascending: true }),
    ]);

    if (report) {
      caseRecord = report;
      hearings = hearingRows ?? [];
    }
  }

  if (!caseRecord) {
    notFound();
  }

  const statusMeta = BLOTTER_STATUS_META[caseRecord.status];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/blotter"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Blotter Reports
        </Link>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          <Lock className="h-3 w-3 text-[#3B82F6]" />
          Private Complainant Record
        </span>
      </div>

      {query.filed === '1' && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">
              Confidential report filed ({caseRecord.case_number})
            </p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Your complaint has been logged in the Katarungang Pambarangay
              docket. Scheduled Lupon mediation sessions will appear below once
              assigned by the Punong Barangay or Secretary.
            </p>
          </div>
        </div>
      )}

      {/* Case Header Card */}
      <section className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-1 font-mono text-sm font-extrabold text-[#1D4ED8]">
                {caseRecord.case_number}
              </span>
              <BlotterStatusBadge status={caseRecord.status} size="md" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              {caseRecord.incident_type}
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              {statusMeta.description}
            </p>
          </div>

          <div className="text-right text-xs text-slate-500">
            <p className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Filed {formatFullDateTime(caseRecord.created_at)}
            </p>
          </div>
        </div>

        {/* Resolution Card when Settled or CFA Issued */}
        {(caseRecord.status === 'settled' ||
          caseRecord.status === 'cfa_issued') &&
          caseRecord.resolution_summary && (
            <div
              className={
                caseRecord.status === 'settled'
                  ? 'mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-950'
                  : 'mt-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-950'
              }
            >
              {caseRecord.status === 'settled' ? (
                <Handshake className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <FileOutput className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              )}
              <div className="space-y-1">
                <p className="text-sm font-bold">
                  {caseRecord.status === 'settled'
                    ? 'Amicable Settlement Recorded'
                    : 'Certificate to File Action (CFA) Issued'}
                </p>
                <p className="leading-relaxed">
                  {caseRecord.resolution_summary}
                </p>
                {caseRecord.settled_at && (
                  <p className="text-xs font-semibold text-emerald-800">
                    Settled on {formatFullDateTime(caseRecord.settled_at)}
                  </p>
                )}
              </div>
            </div>
          )}
      </section>

      {/* Lupon Mediation Sessions Timeline */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
        <MediationTimeline hearings={hearings} />
      </section>

      {/* Case Details & Statement */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <FileText className="h-4 w-4 text-[#3B82F6]" />
          <h2 className="text-base font-bold text-[#0F172A]">
            Filed Incident Statement &amp; Evidence
          </h2>
        </div>

        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-[#F8FAFC] p-3.5">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <User className="h-3.5 w-3.5 text-[#3B82F6]" />
              Respondent
            </dt>
            <dd className="mt-1 font-bold text-[#0F172A]">
              {caseRecord.respondent_name}
              {caseRecord.respondent_sitio && (
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  ({caseRecord.respondent_sitio})
                </span>
              )}
            </dd>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] p-3.5">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-[#3B82F6]" />
              Date &amp; Time of Incident
            </dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">
              {formatFullDateTime(caseRecord.incident_date)}
              {caseRecord.incident_time ? ` (${caseRecord.incident_time})` : ''}
            </dd>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] p-3.5 sm:col-span-2">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
              Incident Location
            </dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">
              {caseRecord.location_sitio}
              {caseRecord.location_landmark
                ? ` — ${caseRecord.location_landmark}`
                : ''}
            </dd>
          </div>
        </dl>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Detailed Narrative
          </p>
          <p className="mt-2 whitespace-pre-line rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-sm leading-relaxed text-slate-700">
            {caseRecord.narrative}
          </p>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            Private Evidence Photos
          </p>
          <EvidenceGallery
            blotterId={caseRecord.id}
            evidenceCount={caseRecord.evidence_urls?.length ?? 0}
          />
        </div>
      </section>
    </div>
  );
}
