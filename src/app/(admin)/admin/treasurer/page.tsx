import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AlertTriangle, Coins, Lock, ShieldCheck } from 'lucide-react';
import { TreasurerWorkspace } from '@/components/admin/treasurer-workspace';
import {
  getDefaultRouteForRole,
  isTreasuryRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  CedulaCtcLog,
  CertificateRequestWithResident,
  FacilityBookingWithResident,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Barangay Treasurer — Collections, OR & Cedula Desk',
  description:
    'Dedicated Barangay Treasurer workspace for recording certificate fee payments, equipment rentals, Official Receipts (OR #), and Cedula/CTC batch logs.',
};

interface TreasurerPageProps {
  searchParams: Promise<{ notice?: string }>;
}

export default async function TreasurerWorkspacePage({
  searchParams,
}: TreasurerPageProps) {
  const params = await searchParams;
  const { profile, configured } = await getCurrentUserAndProfile();

  if (profile && !isTreasuryRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let certificates: CertificateRequestWithResident[] = [];
  let bookings: FacilityBookingWithResident[] = [];
  let cedulaLogs: CedulaCtcLog[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    // Strictly treasury-scoped queries: ZERO access to private blotter_reports
    const [{ data: certRows }, { data: bookingRows }, { data: ctcRows }] =
      await Promise.all([
        supabase
          .from('certificate_requests')
          .select(
            '*, resident:profiles!certificate_requests_resident_id_fkey(id, full_name, sitio, contact_number, address, is_verified)'
          )
          .order('created_at', { ascending: false })
          .limit(150),
        supabase
          .from('facility_bookings')
          .select(
            '*, resident:profiles!facility_bookings_resident_id_fkey(id, full_name, sitio, contact_number, is_verified)'
          )
          .order('created_at', { ascending: false })
          .limit(150),
        supabase
          .from('cedula_ctc_logs')
          .select('*')
          .order('issued_at', { ascending: false })
          .limit(200),
      ]);

    certificates = (certRows ?? []) as unknown as CertificateRequestWithResident[];
    bookings = (bookingRows ?? []) as unknown as FacilityBookingWithResident[];
    cedulaLogs = ctcRows ?? [];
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
            You were redirected back to the Treasury Desk. Private Katarungang
            Pambarangay blotter records and RBI census tables are strictly
            separated from the Barangay Treasury role.
          </p>
        </div>
      )}

      <div className="rounded-2xl bg-gradient-to-br from-[#047857] via-[#059669] to-[#0D9488] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#0F172A]">
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                Barangay Treasury &amp; Collections Desk
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                <Lock className="h-3 w-3 text-[#FDE047]" aria-hidden="true" />
                Treasurer &amp; Kapitan Only
              </span>
            </div>
            <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {profile
                ? `${profile.full_name} — Collections & OR Ledger`
                : 'Barangay Treasurer Financial Desk'}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-emerald-50">
              Collect certificate &amp; business clearance fees, record paid
              court/equipment rentals, issue Official Receipt (OR #) numbers,
              log Cedula / CTC batches, and export daily/monthly collections.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs">
            <ShieldCheck className="h-4 w-4 text-[#FDE047]" aria-hidden="true" />
            {configured ? 'Live Treasury Ledger' : 'Database Offline'}
          </span>
        </div>
      </div>

      <TreasurerWorkspace
        initialCertificates={certificates}
        initialBookings={bookings}
        initialCedulaLogs={cedulaLogs}
        isConfigured={configured}
      />
    </div>
  );
}
