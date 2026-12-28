import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  FileCheck2,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import { CertificateStatusBadge } from '@/components/certificates/status-badge';
import {
  BARANGAY_INFO,
  CERTIFICATE_STATUS_META,
  CERTIFICATE_TYPE_META,
  SAMPLE_CERTIFICATE_REQUESTS,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type { VerifiedCertificateRecord } from '@/types/database';
import {
  formatFullDateTime,
  isUuid,
  maskResidentName,
} from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Verify Barangay Record',
  description:
    'Public QR claim stub and official Barangay certificate authenticity verification.',
};

interface VerifyPageProps {
  params: Promise<{ qr_token: string }>;
}

async function lookupVerificationToken(
  rawToken: string
): Promise<{
  record: VerifiedCertificateRecord | null;
  isDemoPreview: boolean;
}> {
  const token = rawToken.trim();
  if (!isUuid(token)) {
    return { record: null, isDemoPreview: false };
  }

  if (!isSupabaseConfigured()) {
    const match = SAMPLE_CERTIFICATE_REQUESTS.find(
      (item) => item.qr_token.toLowerCase() === token.toLowerCase()
    );
    if (!match) {
      return { record: null, isDemoPreview: true };
    }
    return {
      record: {
        reference_code: match.reference_code,
        certificate_type: match.certificate_type,
        status: match.status,
        masked_resident_name: maskResidentName(match.resident?.full_name),
        sitio: match.resident?.sitio ?? 'Balunbon',
        updated_at: match.updated_at,
        released_at: match.released_at,
      },
      isDemoPreview: true,
    };
  }

  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase.rpc('verify_certificate_by_token', {
      p_qr_token: token,
    });

    if (error || !data || data.length === 0) {
      return { record: null, isDemoPreview: false };
    }

    return {
      record: data[0] as VerifiedCertificateRecord,
      isDemoPreview: false,
    };
  } catch {
    return { record: null, isDemoPreview: false };
  }
}

export default async function PublicVerifyCertificatePage({
  params,
}: VerifyPageProps) {
  const { qr_token } = await params;
  const { record, isDemoPreview } = await lookupVerificationToken(qr_token);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Minimal Civic Verification Header */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BarangayLogo size="sm" priority />
            <div className="leading-tight">
              <p className="text-sm font-bold text-[#0F172A]">
                {BARANGAY_INFO.name}
              </p>
              <p className="text-xs text-slate-500">
                Public Document Verification
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Portal Home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        {record ? (
          <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-sm">
            {/* Green Verified Shield Banner */}
            <div className="border-b border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-emerald-50/70 to-white px-6 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 shadow-2xs">
                <ShieldCheck className="h-8 w-8" />
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                VERIFIED BARANGAY RECORD
              </span>
              <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                {CERTIFICATE_TYPE_META[record.certificate_type].label}
              </h1>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Authentic digital record registered with {BARANGAY_INFO.name},{' '}
                {BARANGAY_INFO.municipality}.
              </p>
              {isDemoPreview && (
                <p className="mt-2 inline-block rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                  Local Preview Mode Token
                </p>
              )}
            </div>

            {/* Rejected / Pending Advisory */}
            {record.status === 'rejected' && (
              <div className="mx-6 mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <p>
                  <span className="font-bold">Notice:</span> This reference
                  exists in Barangay Hall records, but the application status is
                  currently <strong>Rejected</strong> and is{' '}
                  <strong>not valid</strong> as an issued clearance.
                </p>
              </div>
            )}

            {/* Non-Sensitive Public Fields */}
            <div className="p-6">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Reference Code
                  </dt>
                  <dd className="mt-1 font-mono text-base font-extrabold text-[#0F172A]">
                    {record.reference_code}
                  </dd>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Current Status
                  </dt>
                  <dd className="mt-1.5">
                    <CertificateStatusBadge status={record.status} size="md" />
                  </dd>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <User className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Resident Name (Masked)
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#0F172A]">
                    {record.masked_resident_name}
                  </dd>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Assigned Sitio
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#0F172A]">
                    {record.sitio}
                  </dd>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] p-3.5 sm:col-span-2">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Record Status &amp; Last Updated
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    <span className="font-semibold text-[#0F172A]">
                      {formatFullDateTime(record.updated_at)}
                    </span>{' '}
                    &mdash; {CERTIFICATE_STATUS_META[record.status].description}
                    {record.released_at && (
                      <span className="mt-1 block text-xs font-semibold text-emerald-700">
                        Officially released on{' '}
                        {formatFullDateTime(record.released_at)}.
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/70 px-3.5 py-2.5 text-xs text-slate-600">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                <p>
                  To protect citizen privacy under the Data Privacy Act of 2012,
                  only masked holder initials, Sitio, certificate type, and
                  issuance status are displayed publicly.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-rose-200 bg-white shadow-sm">
            {/* Red Invalid / Unverified Alert */}
            <div className="border-b border-rose-200/80 bg-gradient-to-br from-rose-50 via-rose-50/70 to-white px-6 py-7 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 shadow-2xs">
                <ShieldAlert className="h-8 w-8" />
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                INVALID / UNVERIFIED TOKEN
              </span>
              <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                No Matching Barangay Record Found
              </h1>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                The scanned QR code or verification token does not match any
                official certificate request issued by {BARANGAY_INFO.name}.
              </p>
            </div>

            <div className="space-y-4 p-6 text-center">
              <p className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs break-all text-slate-500">
                Scanned Token: {qr_token}
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                If you believe this printed certificate should be valid, please
                confirm the control number directly with the Barangay Hall
                Secretary Desk ({BARANGAY_INFO.officeHours}).
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
              >
                Return to {BARANGAY_INFO.name} Portal
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
