import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  FileCheck2,
  FilePlus2,
  QrCode,
} from 'lucide-react';
import { ResidentCertificatesList } from '@/components/certificates/resident-certificates-list';
import {
  CERTIFICATE_TYPE_META,
  SAMPLE_CERTIFICATE_REQUESTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { CertificateRequest, CertificateType } from '@/types/database';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Barangay Certificates',
};

const CERTIFICATE_KEYS: CertificateType[] = [
  'barangay_clearance',
  'indigency',
  'residency',
  'business_clearance',
  'first_time_jobseeker',
];

export default async function ResidentCertificatesPage() {
  const { userId, configured } = await getCurrentUserAndProfile();
  let requests: CertificateRequest[] = [];
  let isDemoData = false;

  if (!configured) {
    requests = SAMPLE_CERTIFICATE_REQUESTS;
    isDemoData = true;
  } else if (userId) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('certificate_requests')
      .select('*')
      .eq('resident_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    requests = data ?? [];
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Banner */}
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <FileCheck2 className="h-3.5 w-3.5" />
              E-Certification &amp; QR Claim Stubs
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Barangay Certificates
            </h1>
            <p className="max-w-2xl text-sm text-slate-600">
              Apply online for clearances and certifications, track approval
              stages in real time, and claim at Barangay Hall Window 1 using
              your scannable QR stub.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href="/certificates/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
            >
              <FilePlus2 className="h-4 w-4" />
              Request New Certificate
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Start Certificate Catalog */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            Start a Request by Document Type
          </h2>
          <span className="hidden items-center gap-1 text-xs font-medium text-slate-500 sm:inline-flex">
            <QrCode className="h-3.5 w-3.5 text-[#3B82F6]" />
            Every request generates a unique QR verification stub
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CERTIFICATE_KEYS.map((key) => {
            const meta = CERTIFICATE_TYPE_META[key];
            return (
              <Link
                key={key}
                href={`/certificates/new?type=${key}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200/85 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#93C5FD] hover:shadow-md sm:p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-bold',
                        meta.isFree
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'bg-[#EFF6FF] text-[#1D4ED8]'
                      )}
                    >
                      {meta.fee}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {meta.processingTime}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-[#0F172A] group-hover:text-[#2563EB] sm:text-base">
                    {meta.label}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {meta.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1 border-t border-slate-100 pt-3 text-xs font-semibold text-[#3B82F6]">
                  <span>Apply Online</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Filterable Request List with Step Progress */}
      <ResidentCertificatesList requests={requests} isDemoData={isDemoData} />
    </div>
  );
}
