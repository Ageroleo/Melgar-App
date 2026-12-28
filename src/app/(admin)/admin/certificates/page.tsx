import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FileBadge2, ShieldCheck } from 'lucide-react';
import { AdminCertificatesQueue } from '@/components/admin/admin-certificates-queue';
import {
  getDefaultRouteForRole,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { CertificateRequestWithResident } from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Certificates Approval Queue',
};

export default async function AdminCertificatesPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let requests: CertificateRequestWithResident[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('certificate_requests')
      .select(
        '*, resident:profiles!certificate_requests_resident_id_fkey(id, full_name, sitio, contact_number, address, is_verified)'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    requests = (data ?? []) as unknown as CertificateRequestWithResident[];
  }

  return (
    <div className="space-y-5">
      <div className="no-print rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <FileBadge2 className="h-3.5 w-3.5" />
              Secretary &amp; Kapitan Issuance Desk
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Certificate Approval &amp; Release Queue
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Inspect resident RBI records and ID attachments, update pickup
              readiness, record physical release timestamps, and print official
              QR-verified copies.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live Queue' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminCertificatesQueue
        initialRequests={requests}
        isLive={configured}
      />
    </div>
  );
}
