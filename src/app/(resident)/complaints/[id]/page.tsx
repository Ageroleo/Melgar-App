import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
} from 'lucide-react';
import { ComplaintPhotosGallery } from '@/components/complaints/complaint-photos-gallery';
import {
  COMPLAINT_CATEGORY_META,
  COMPLAINT_STATUS_META,
  COMPLAINT_URGENCY_META,
  SAMPLE_BARANGAY_COMPLAINTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { BarangayComplaintWithResident } from '@/types/database';
import { cn, formatFullDateTime } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Complaint Ticket Details',
};

interface ComplaintDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}

const PROGRESS_STEPS = [
  'Submitted',
  'Acknowledged',
  'In Progress',
  'Resolved',
] as const;

export default async function ComplaintDetailPage({
  params,
  searchParams,
}: ComplaintDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const { userId, configured } = await getCurrentUserAndProfile();

  let complaint: BarangayComplaintWithResident | null = null;

  if (!configured) {
    complaint =
      SAMPLE_BARANGAY_COMPLAINTS.find((item) => item.id === id) ??
      SAMPLE_BARANGAY_COMPLAINTS[0];
  } else if (userId) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('barangay_complaints')
      .select(
        '*, handler:profiles!barangay_complaints_handled_by_fkey(id, full_name, role)'
      )
      .eq('id', id)
      .maybeSingle();

    complaint = (data ?? null) as unknown as BarangayComplaintWithResident | null;
  }

  if (!complaint) {
    notFound();
  }

  const statusMeta = COMPLAINT_STATUS_META[complaint.status];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/complaints"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Complaints Tab
      </Link>

      {query.submitted === '1' && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">
              Complaint submitted! Ticket {complaint.ticket_number} is now
              queued for Barangay Hall review.
            </p>
            <p className="mt-0.5 text-xs text-emerald-800">
              You can return to this page anytime to read official updates from
              Barangay Hall or your Sitio Konsehal.
            </p>
          </div>
        </div>
      )}

      <article className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                {complaint.ticket_number}
              </span>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  statusMeta.badgeClass
                )}
              >
                {statusMeta.label}
              </span>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  COMPLAINT_URGENCY_META[complaint.urgency].badgeClass
                )}
              >
                {COMPLAINT_URGENCY_META[complaint.urgency].label}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold text-[#0F172A]">
              {complaint.subject}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Category: {COMPLAINT_CATEGORY_META[complaint.category].label}
            </p>
          </div>

          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            Filed {formatFullDateTime(complaint.created_at)}
          </span>
        </div>

        {/* Status Step Tracker */}
        {complaint.status !== 'dismissed' && (
          <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#F8FAFC] p-3">
            {PROGRESS_STEPS.map((label, idx) => {
              const reached = statusMeta.stepIndex >= idx;
              return (
                <div key={label} className="text-center">
                  <div
                    className={cn(
                      'mx-auto mb-1.5 h-2 w-full rounded-full',
                      reached ? 'bg-[#3B82F6]' : 'bg-slate-200'
                    )}
                  />
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      reached ? 'text-[#1D4ED8]' : 'text-slate-500'
                    )}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#3B82F6]" />
            <strong className="text-[#0F172A]">
              {complaint.location_sitio}
            </strong>
            {complaint.specific_location
              ? ` — ${complaint.specific_location}`
              : ''}
          </span>
        </div>

        <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Submitted Statement
          </p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
            {complaint.description}
          </p>
        </div>

        <ComplaintPhotosGallery
          complaintId={complaint.id}
          photoCount={(complaint.photo_urls ?? []).length}
          isLive={configured}
        />

        {/* Official Response Box */}
        <div
          className={cn(
            'rounded-xl border p-4',
            complaint.official_response
              ? 'border-emerald-200 bg-emerald-50/50'
              : 'border-slate-200 bg-slate-50/60'
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
              <MessageSquare className="h-4 w-4 text-[#3B82F6]" />
              Barangay Hall Action &amp; Official Response
            </p>
            {complaint.handler && (
              <span className="text-xs font-medium text-slate-500">
                Handled by {complaint.handler.full_name}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-slate-700">
            {complaint.official_response ||
              'Awaiting acknowledgment from the Barangay Secretary, Kapitan, or your Sitio Konsehal.'}
          </p>
          {complaint.resolved_at && (
            <p className="mt-2 text-xs font-semibold text-emerald-700">
              Resolved on {formatFullDateTime(complaint.resolved_at)}
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
