import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Coins,
  FileBadge2,
  Flag,
  MapPin,
  Scale,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import {
  BARANGAY_INFO,
  BARANGAY_SITIOS,
  BLOTTER_STATUS_META,
  getDefaultRouteForRole,
  isKapitanRole,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  AnnouncementFeedItem,
  BlotterReportWithDetails,
  CedulaCtcLog,
  CertificateRequestWithResident,
  FacilityBookingWithResident,
  HouseholdWithMembers,
  Profile,
} from '@/types/database';
import { cn, formatCurrency, formatRelativeDate } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Kapitan Super Admin — Command Dashboard',
  description:
    'Punong Barangay bird-eye governance overview across all 7 Sitios, treasury collections, blotter docket, and RBI households.',
};

interface KapitanDashboardProps {
  searchParams: Promise<{ notice?: string }>;
}

function isSameCalendarDay(iso: string | null | undefined, now: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function isSameCalendarMonth(
  iso: string | null | undefined,
  now: Date
): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  );
}

export default async function KapitanDashboardPage({
  searchParams,
}: KapitanDashboardProps) {
  const params = await searchParams;
  const { profile, configured } = await getCurrentUserAndProfile();

  if (profile && !isKapitanRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let officials: Profile[] = [];
  let certificates: CertificateRequestWithResident[] = [];
  let blotters: BlotterReportWithDetails[] = [];
  let bookings: FacilityBookingWithResident[] = [];
  let households: HouseholdWithMembers[] = [];
  let announcements: AnnouncementFeedItem[] = [];
  let cedulaLogs: CedulaCtcLog[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const [
      { data: officialRows },
      { data: certRows },
      { data: blotterRows },
      { data: bookingRows },
      { data: hhRows },
      { data: annRows },
      { data: ctcRows },
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .neq('role', 'resident')
        .order('role', { ascending: true }),
      supabase
        .from('certificate_requests')
        .select(
          '*, resident:profiles!certificate_requests_resident_id_fkey(id, full_name, sitio, contact_number, address, is_verified)'
        )
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('blotter_reports')
        .select(
          '*, complainant:profiles!blotter_reports_complainant_id_fkey(id, full_name, sitio, contact_number, address, is_verified), hearings:blotter_hearings(*)'
        )
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('facility_bookings')
        .select(
          '*, resident:profiles!facility_bookings_resident_id_fkey(id, full_name, sitio, contact_number, is_verified)'
        )
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('households')
        .select(
          '*, head:profiles!households_household_head_id_fkey(id, full_name, sitio, contact_number, is_verified), members:household_members(*)'
        )
        .limit(500),
      supabase.rpc('get_public_announcements', {
        p_sitio: null,
        p_category: null,
      }),
      supabase
        .from('cedula_ctc_logs')
        .select('*')
        .order('issued_at', { ascending: false })
        .limit(200),
    ]);

    officials = officialRows ?? [];
    certificates = (certRows ?? []) as unknown as CertificateRequestWithResident[];
    blotters = (blotterRows ?? []) as unknown as BlotterReportWithDetails[];
    bookings = (bookingRows ?? []) as unknown as FacilityBookingWithResident[];
    households = (hhRows ?? []) as unknown as HouseholdWithMembers[];
    announcements = (annRows ?? []) as AnnouncementFeedItem[];
    cedulaLogs = ctcRows ?? [];
  }

  const now = new Date();

  const pendingCerts = certificates.filter(
    (c) => c.status === 'pending' || c.status === 'under_review'
  ).length;

  const activeBlotters = blotters.filter(
    (b) => b.status === 'filed' || b.status === 'mediation_scheduled'
  );
  const endorsedCases = activeBlotters.filter((b) => b.endorsed_to_kapitan);

  const pendingBookings = bookings.filter(
    (b) => b.status === 'pending' || b.status === 'approved'
  ).length;

  const verifiedHouseholds = households.filter(
    (h) => h.verification_status === 'verified'
  ).length;

  const paidCertsToday = certificates
    .filter((c) => c.payment_status === 'paid' && isSameCalendarDay(c.paid_at, now))
    .reduce((sum, c) => sum + Number(c.amount_paid ?? 0), 0);
  const paidBookingsToday = bookings
    .filter((b) => b.payment_status === 'paid' && isSameCalendarDay(b.paid_at, now))
    .reduce((sum, b) => sum + Number(b.amount_paid ?? 0), 0);
  const ctcToday = cedulaLogs
    .filter((ctc) => isSameCalendarDay(ctc.issued_at, now))
    .reduce((sum, ctc) => sum + Number(ctc.amount_paid ?? 0), 0);
  const dailyCollection = paidCertsToday + paidBookingsToday + ctcToday;

  const paidCertsMonth = certificates
    .filter((c) => c.payment_status === 'paid' && isSameCalendarMonth(c.paid_at, now))
    .reduce((sum, c) => sum + Number(c.amount_paid ?? 0), 0);
  const paidBookingsMonth = bookings
    .filter((b) => b.payment_status === 'paid' && isSameCalendarMonth(b.paid_at, now))
    .reduce((sum, b) => sum + Number(b.amount_paid ?? 0), 0);
  const ctcMonth = cedulaLogs
    .filter((ctc) => isSameCalendarMonth(ctc.issued_at, now))
    .reduce((sum, ctc) => sum + Number(ctc.amount_paid ?? 0), 0);
  const monthlyCollection = paidCertsMonth + paidBookingsMonth + ctcMonth;

  // Build 7-Sitio Governance Matrix
  const sitioBreakdown = BARANGAY_SITIOS.map((sitio) => {
    const assignedKonsehal = officials.find(
      (o) =>
        o.role === 'konsehal' &&
        o.assigned_sitio === sitio &&
        o.is_active !== false
    );
    const sitioBlotters = blotters.filter((b) => b.location_sitio === sitio);
    const sitioActiveBlotters = sitioBlotters.filter(
      (b) => b.status === 'filed' || b.status === 'mediation_scheduled'
    );
    const sitioEndorsed = sitioActiveBlotters.filter(
      (b) => b.endorsed_to_kapitan
    ).length;
    const sitioEmergencies = announcements.filter(
      (a) =>
        a.category === 'emergency' &&
        (a.target_sitio === sitio || a.target_sitio === null)
    ).length;
    const sitioHouseholds = households.filter((h) => h.sitio === sitio);
    const sitioVerifiedHh = sitioHouseholds.filter(
      (h) => h.verification_status === 'verified'
    ).length;

    return {
      sitio,
      assignedKonsehal,
      activeComplaints: sitioActiveBlotters.length,
      totalComplaints: sitioBlotters.length,
      endorsedCount: sitioEndorsed,
      emergenciesCount: sitioEmergencies,
      totalHouseholds: sitioHouseholds.length,
      verifiedHouseholds: sitioVerifiedHh,
    };
  });

  const activeEmergencies = announcements.filter(
    (a) => a.category === 'emergency'
  );

  return (
    <div className="space-y-6">
      {params.notice === 'restricted' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            You were redirected back to the Kapitan Command Dashboard. As Punong
            Barangay, you have full oversight across all Barangay modules.
          </p>
        </div>
      )}

      {/* Executive Command Header */}
      <section className="rounded-2xl bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-[#0D9488] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#0F172A]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Punong Barangay &bull; Super Admin Command
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                {configured ? 'Live Multi-Sitio Feed' : 'Database Offline'}
              </span>
            </div>

            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white">
              {profile
                ? `Welcome, ${profile.full_name}`
                : `Punong Barangay — ${BARANGAY_INFO.name}`}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-blue-50">
              Unrestricted real-time oversight across all 7 Sitios: pending
              issuances, confidential KP blotter cases, daily/monthly treasury
              collections, equipment inventory, and verified RBI households.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/kapitan/officials"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#FACC15] px-4 py-2.5 text-xs font-bold text-[#0F172A] shadow-xs transition-colors hover:bg-[#FDE047]"
            >
              <UserCog className="h-4 w-4" aria-hidden="true" />
              Manage Officials &amp; 7 Sitios
            </Link>
            <Link
              href="/admin/secretary"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
            >
              <ClipboardCheck className="h-4 w-4 text-[#FDE047]" aria-hidden="true" />
              Secretary Desk
            </Link>
            <Link
              href="/admin/treasurer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
            >
              <Coins className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Treasurer Desk
            </Link>
          </div>
        </div>
      </section>

      {/* 6 Executive KPI Cards */}
      <section
        aria-label="Barangay executive KPIs"
        className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <Link
          href="/admin/certificates"
          className="group rounded-2xl border border-blue-200/80 border-t-4 border-t-[#2563EB] bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#60A5FA] hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Pending Certificates
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white shadow-xs">
              <FileBadge2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#0F172A]">
            {pendingCerts}
          </p>
          <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>{certificates.length} total requests logged</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
          </p>
        </Link>

        <Link
          href="/admin/blotter"
          className="group rounded-2xl border border-rose-200/80 border-t-4 border-t-rose-500 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-rose-400 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Active KP Blotter Cases
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-xs">
              <Scale className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-[#0F172A]">
              {activeBlotters.length}
            </p>
            {endorsedCases.length > 0 && (
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                {endorsedCases.length} endorsed by Konsehal
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>{blotters.length} total docket records</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
          </p>
        </Link>

        <Link
          href="/admin/treasurer"
          className="group rounded-2xl border border-emerald-200/80 border-t-4 border-t-emerald-500 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Daily / Monthly Collections
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs">
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#0F172A]">
            {formatCurrency(monthlyCollection)}
          </p>
          <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>
              Today:{' '}
              <strong className="font-semibold text-emerald-700">
                {formatCurrency(dailyCollection)}
              </strong>{' '}
              (Certs, Rentals &amp; CTC)
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
          </p>
        </Link>

        <Link
          href="/admin/bookings"
          className="group rounded-2xl border border-amber-200/80 border-t-4 border-t-amber-500 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Equipment &amp; Court Bookings
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-xs">
              <CalendarRange className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#0F172A]">
            {pendingBookings}
          </p>
          <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>Active / pending reservations</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
          </p>
        </Link>

        <Link
          href="/admin/rbi"
          className="group rounded-2xl border border-sky-200/80 border-t-4 border-t-sky-500 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Verified RBI Households
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white shadow-xs">
              <ClipboardList className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#0F172A]">
            {verifiedHouseholds}{' '}
            <span className="text-sm font-medium text-slate-500">
              / {households.length}
            </span>
          </p>
          <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>Across all 7 Barangay Sitios</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
          </p>
        </Link>

        <Link
          href="/admin/kapitan/officials"
          className="group rounded-2xl border border-teal-200/80 border-t-4 border-t-teal-500 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-400 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Active Sanggunian Coverage
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-xs">
              <UserCog className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold text-[#0F172A]">
            {
              sitioBreakdown.filter((row) => Boolean(row.assignedKonsehal))
                .length
            }{' '}
            <span className="text-sm font-medium text-slate-500">
              / 7 Sitios
            </span>
          </p>
          <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>
              {officials.filter((o) => o.is_active !== false).length} active
              barangay officials
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
          </p>
        </Link>
      </section>

      {/* 7-Sitio Governance Breakdown Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2
              id="sitio-breakdown-heading"
              className="text-base font-bold text-[#0F172A]"
            >
              7-Sitio Governance &amp; Incident Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Real-time overview of each Konsehal&apos;s jurisdiction, active
              blotter cases, emergency advisories, and RBI household coverage.
            </p>
          </div>
          <Link
            href="/admin/kapitan/officials"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
          >
            <UserCog className="h-3.5 w-3.5" />
            Reassign Konsehals
          </Link>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="sitio-breakdown-heading"
          className="overflow-x-auto overscroll-x-contain"
        >
          <table className="w-full min-w-[680px] text-left text-sm">
            <caption className="sr-only">
              7-Sitio Governance and Incident Breakdown
            </caption>
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="px-5 py-3.5">Sitio</th>
                <th scope="col" className="px-4 py-3.5">Assigned Konsehal &amp; Committee</th>
                <th scope="col" className="px-4 py-3.5">Active Complaints</th>
                <th scope="col" className="px-4 py-3.5">Emergency Alerts</th>
                <th scope="col" className="px-4 py-3.5">RBI Households</th>
                <th scope="col" className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sitioBreakdown.map((row) => (
                <tr
                  key={row.sitio}
                  className="transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="px-5 py-3.5 font-semibold text-[#0F172A]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-[#3B82F6]" />
                      {row.sitio}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    {row.assignedKonsehal ? (
                      <div>
                        <p className="font-medium text-[#0F172A]">
                          {row.assignedKonsehal.full_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.assignedKonsehal.committee_name ||
                            'Sangguniang Barangay Member'}
                        </p>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        <AlertTriangle className="h-3 w-3" />
                        Unassigned
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                          row.activeComplaints > 0
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        )}
                      >
                        {row.activeComplaints} active
                      </span>
                      {row.endorsedCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          <Flag className="h-3 w-3" />
                          {row.endorsedCount} endorsed
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        row.emergenciesCount > 0
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {row.emergenciesCount} advisory
                      {row.emergenciesCount === 1 ? '' : 'ies'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    <span className="font-semibold text-[#0F172A]">
                      {row.verifiedHouseholds}
                    </span>{' '}
                    verified / {row.totalHouseholds} total
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/admin/konsehal?sitio=${encodeURIComponent(row.sitio)}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#3B82F6] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                    >
                      Inspect
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Endorsed Cases & Active Emergency Advisories */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Flag className="h-4 w-4 text-rose-600" />
              Konsehal-Endorsed Blotter Cases
            </h3>
            <Link
              href="/admin/blotter"
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              Open Full Docket
            </Link>
          </div>

          {endorsedCases.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-500">
              No urgent blotter cases are currently escalated by Sitio Konsehals.
            </p>
          ) : (
            <div className="space-y-2.5">
              {endorsedCases.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  href={`/admin/blotter/${item.id}`}
                  className="block rounded-xl border border-rose-100 bg-rose-50/40 p-3.5 transition-colors hover:border-rose-200 hover:bg-rose-50/70"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F172A]">
                      {item.case_number} &middot; {item.location_sitio}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs font-semibold',
                        BLOTTER_STATUS_META[item.status].badgeClass
                      )}
                    >
                      {BLOTTER_STATUS_META[item.status].shortLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-700">
                    {item.incident_type} — vs. {item.respondent_name}
                  </p>
                  {item.konsehal_notes && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                      &ldquo;{item.konsehal_notes}&rdquo;
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Active Emergency Advisories
            </h3>
            <Link
              href="/admin/announcements"
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              Manage Notices
            </Link>
          </div>

          {activeEmergencies.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-500">
              No active emergency alerts posted across the barangay.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeEmergencies.slice(0, 4).map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold uppercase text-rose-700">
                      {ann.target_sitio ?? 'All 7 Sitios'}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatRelativeDate(ann.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                    {ann.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {ann.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
