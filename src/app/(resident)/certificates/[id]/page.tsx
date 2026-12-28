import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
} from 'lucide-react';
import { AttachmentPreview } from '@/components/certificates/attachment-preview';
import { QrClaimStub } from '@/components/certificates/qr-claim-stub';
import { CertificateProgressStepper } from '@/components/certificates/status-badge';
import {
  CERTIFICATE_STATUS_META,
  CERTIFICATE_TYPE_META,
  SAMPLE_CERTIFICATE_REQUESTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import {
  parseBusinessDetails,
  type CertificateRequestWithResident,
} from '@/types/database';
import { formatFullDateTime } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Certificate Claim Stub',
};

interface CertificateDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}

export default async function CertificateDetailPage({
  params,
  searchParams,
}: CertificateDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const { profile, configured } = await getCurrentUserAndProfile();

  let request: CertificateRequestWithResident | null = null;

  if (!configured) {
    request =
      SAMPLE_CERTIFICATE_REQUESTS.find((item) => item.id === id) ??
      SAMPLE_CERTIFICATE_REQUESTS[0];
  } else {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('certificate_requests')
      .select(
        '*, resident:profiles!certificate_requests_resident_id_fkey(id, full_name, sitio, contact_number, address, is_verified)'
      )
      .eq('id', id)
      .maybeSingle();

    if (data) {
      request = data as unknown as CertificateRequestWithResident;
    }
  }

  if (!request) {
    notFound();
  }

  const residentName =
    request.resident?.full_name || profile?.full_name || 'Barangay Resident';
  const residentSitio = request.resident?.sitio || profile?.sitio || 'Balunbon';
  const businessDetails = parseBusinessDetails(request.business_details);
  const typeMeta = CERTIFICATE_TYPE_META[request.certificate_type];
  const statusMeta = CERTIFICATE_STATUS_META[request.status];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Back navigation */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/certificates"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Certificates
        </Link>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          Last updated {formatFullDateTime(request.updated_at)}
        </span>
      </div>

      {/* Submission Confirmation Alert */}
      {query.created === '1' && (
        <div
          role="status"
          className="no-print flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">
              Certificate request submitted ({request.reference_code})!
            </p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Save or print your Digital QR Claim Stub below. Present this QR
              code at Barangay Hall Window 1 once your status changes to{' '}
              <span className="font-semibold">Ready for Pickup</span>.
            </p>
          </div>
        </div>
      )}

      {/* Printable Digital QR Claim Stub */}
      <QrClaimStub
        referenceCode={request.reference_code}
        qrToken={request.qr_token}
        residentName={residentName}
        sitio={residentSitio}
        certificateType={request.certificate_type}
        status={request.status}
        feeAmount={request.fee_amount}
        pickupPreference={request.pickup_preference}
        createdAt={request.created_at}
        remarks={request.remarks}
      />

      {/* Live Step-Progress Card */}
      <section className="no-print rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Application Status Progress
            </h2>
            <p className="text-xs text-slate-500">{statusMeta.description}</p>
          </div>
          {request.released_at && (
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">
              Released {formatFullDateTime(request.released_at)}
            </span>
          )}
        </div>

        <CertificateProgressStepper
          status={request.status}
          remarks={request.remarks}
        />
      </section>

      {/* Request Details & Private Attachment Card */}
      <section className="no-print rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <FileText className="h-4 w-4 text-[#3B82F6]" />
          <h2 className="text-base font-bold text-[#0F172A]">
            Submitted Application Details
          </h2>
        </div>

        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-500">Document</dt>
            <dd className="mt-0.5 font-semibold text-[#0F172A]">
              {typeMeta.label}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">
              Stated Purpose
            </dt>
            <dd className="mt-0.5 text-slate-700">{request.purpose}</dd>
          </div>

          {businessDetails && (
            <div className="sm:col-span-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                <Briefcase className="h-3.5 w-3.5" />
                Business Establishment Details
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">Business Name:</span>
                  <p className="font-semibold text-[#0F172A]">
                    {businessDetails.business_name}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Business Type:</span>
                  <p className="font-semibold text-[#0F172A]">
                    {businessDetails.business_type}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Location:</span>
                  <p className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                    <MapPin className="h-3 w-3 text-[#3B82F6]" />
                    {businessDetails.business_sitio}
                  </p>
                </div>
              </div>
            </div>
          )}

          {request.certificate_type === 'first_time_jobseeker' && (
            <div className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
              <span className="font-semibold">RA 11261 Attestation:</span>{' '}
              Confirmed First-Time Jobseeker eligibility (Fee waived: ₱0).
            </div>
          )}
        </dl>

        <div className="border-t border-slate-100 pt-4">
          <p className="mb-2 text-xs font-semibold text-[#0F172A]">
            Uploaded Valid ID / Supporting Proof
          </p>
          <AttachmentPreview
            requestId={request.id}
            hasAttachment={Boolean(request.attachment_url)}
          />
        </div>
      </section>
    </div>
  );
}
