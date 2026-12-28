import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  AlertTriangle,
  ClipboardCheck,
  ShieldCheck,
} from 'lucide-react';
import { SecretaryWorkspace } from '@/components/admin/secretary-workspace';
import {
  getDefaultRouteForRole,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  Announcement,
  BlotterReportWithDetails,
  CertificateRequestWithResident,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Barangay Secretary — Operational Desk',
  description:
    'Unified Barangay Secretary workspace for Certificate Approvals, KP Blotter & Lupon Mediation, and Sitio Announcements.',
};

interface SecretaryPageProps {
  searchParams: Promise<{ notice?: string }>;
}

export default async function SecretaryWorkspacePage({
  searchParams,
}: SecretaryPageProps) {
  const params = await searchParams;
  const { profile, configured } = await getCurrentUserAndProfile();

  if (profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let certificates: CertificateRequestWithResident[] = [];
  let blotters: BlotterReportWithDetails[] = [];
  let announcements: Announcement[] = [];
  let unverifiedHouseholdsCount = 0;

  if (configured && profile) {
    const supabase = await createServerClient();
    const [
      { data: certRows },
      { data: blotterRows },
      { data: annRows },
      { count: unverifiedCount },
    ] = await Promise.all([
      supabase
        .from('certificate_requests')
        .select(
          '*, resident:profiles!certificate_requests_resident_id_fkey(id, full_name, sitio, contact_number, address, is_verified)'
        )
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('blotter_reports')
        .select(
          '*, complainant:profiles!blotter_reports_complainant_id_fkey(id, full_name, sitio, contact_number, address, is_verified), hearings:blotter_hearings(*)'
        )
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('announcements')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('households')
        .select('id', { count: 'exact', head: true })
        .eq('verification_status', 'unverified'),
    ]);

    certificates = (certRows ?? []) as unknown as CertificateRequestWithResident[];
    blotters = (blotterRows ?? []) as unknown as BlotterReportWithDetails[];
    announcements = annRows ?? [];
    unverifiedHouseholdsCount = unverifiedCount ?? 0;
  }

  return (
    <div className="space-y-5">
      {params.notice === 'restricted' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            That module is restricted outside the Barangay Secretariat scope
            (for example, Treasury financial ledgers are exclusive to the
            Treasurer and Kapitan).
          </p>
        </div>
      )}

      <div className="no-print rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#2563EB] to-[#0284C7] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#0F172A]">
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Barangay Secretariat Desk
            </span>
            <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {profile
                ? `${profile.full_name} — Secretary Workspace`
                : 'Barangay Secretary Operational Desk'}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-blue-50">
              Manage Certificate Approvals &amp; QR Printouts, schedule
              Katarungang Pambarangay Lupon hearings, verify RBI households, and
              publish Sitio advisories from one desk.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs">
            <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            {configured ? 'Live Secretariat Feed' : 'Database Offline'}
          </span>
        </div>
      </div>

      <SecretaryWorkspace
        certificates={certificates}
        blotters={blotters}
        announcements={announcements}
        unverifiedHouseholdsCount={unverifiedHouseholdsCount}
        userRole={profile?.role ?? 'secretary'}
        isLive={configured}
      />
    </div>
  );
}
