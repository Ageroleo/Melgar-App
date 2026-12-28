import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, FilePlus2 } from 'lucide-react';
import { CertificateRequestForm } from '@/components/certificates/certificate-request-form';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';
import type { CertificateType } from '@/types/database';

export const metadata: Metadata = {
  title: 'Request New Certificate',
};

const VALID_TYPES: readonly CertificateType[] = [
  'barangay_clearance',
  'indigency',
  'residency',
  'business_clearance',
  'first_time_jobseeker',
];

interface NewCertificatePageProps {
  searchParams: Promise<{
    type?: string;
  }>;
}

export default async function NewCertificatePage({
  searchParams,
}: NewCertificatePageProps) {
  const params = await searchParams;
  const { profile } = await getCurrentUserAndProfile();

  const preselected = VALID_TYPES.includes(params.type as CertificateType)
    ? (params.type as CertificateType)
    : 'barangay_clearance';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/certificates"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Certificates
          </Link>
          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
              <FilePlus2 className="h-4 w-4" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              New Barangay Certificate Request
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Select your certificate, enter the purpose, and receive an instant
            digital QR Claim Stub upon submission.
          </p>
        </div>
      </div>

      <CertificateRequestForm
        initialType={preselected}
        residentSitio={profile?.sitio ?? 'Balunbon'}
      />
    </div>
  );
}
