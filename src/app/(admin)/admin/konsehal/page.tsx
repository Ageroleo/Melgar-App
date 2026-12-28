import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertTriangle,
  Award,
  Lock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { KonsehalWorkspace } from '@/components/admin/konsehal-workspace';
import {
  BARANGAY_SITIOS,
  getDefaultRouteForRole,
  isKapitanRole,
  isValidSitio,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  AnnouncementFeedItem,
  BlotterReportWithDetails,
  EmergencyHotlineRow,
  HouseholdWithMembers,
  Sitio,
} from '@/types/database';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Konsehal Sitio Dashboard — Complaints & Emergency Dispatch',
  description:
    'Sitio-scoped Barangay Konsehal workspace for local blotter inspection, emergency advisories, vulnerable RBI households, and responder dispatch.',
};

interface KonsehalPageProps {
  searchParams: Promise<{
    sitio?: string;
    notice?: string;
  }>;
}

export default async function KonsehalWorkspacePage({
  searchParams,
}: KonsehalPageProps) {
  const params = await searchParams;
  const { profile, configured } = await getCurrentUserAndProfile();

  if (profile && profile.role !== 'konsehal' && !isKapitanRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  // Konsehal is strictly locked to their assigned_sitio; Kapitan can inspect any Sitio
  const canSwitchSitio = !profile || isKapitanRole(profile.role);
  const requestedSitio = isValidSitio(params.sitio) ? params.sitio : null;

  const assignedSitio: Sitio = canSwitchSitio
    ? (requestedSitio ?? 'Balunbon')
    : ((profile?.assigned_sitio as Sitio) ?? 'Balunbon');

  const officialDisplayName =
    profile && profile.role === 'konsehal'
      ? profile.full_name
      : `Konsehal (${assignedSitio})`;
  const officialCommittee =
    profile && profile.role === 'konsehal' ? profile.committee_name : null;

  let sitioCases: BlotterReportWithDetails[] = [];
  let sitioEmergencies: AnnouncementFeedItem[] = [];
  let vulnerableHouseholds: HouseholdWithMembers[] = [];
  let hotlines: EmergencyHotlineRow[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const [
      { data: caseRows },
      { data: annRows },
      { data: hhRows },
      { data: hotlineRows },
    ] = await Promise.all([
      supabase
        .from('blotter_reports')
        .select(
          '*, complainant:profiles!blotter_reports_complainant_id_fkey(id, full_name, sitio, contact_number, address, is_verified), hearings:blotter_hearings(*)'
        )
        .eq('location_sitio', assignedSitio)
        .order('created_at', { ascending: false })
        .limit(80),
      supabase.rpc('get_public_announcements', {
        p_sitio: assignedSitio,
        p_category: null,
      }),
      supabase
        .from('households')
        .select(
          '*, head:profiles!households_household_head_id_fkey(id, full_name, sitio, contact_number, is_verified), members:household_members(*)'
        )
        .eq('sitio', assignedSitio)
        .limit(120),
      supabase
        .from('emergency_hotlines')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]);

    sitioCases = (caseRows ?? []) as unknown as BlotterReportWithDetails[];
    sitioEmergencies = ((annRows ?? []) as AnnouncementFeedItem[]).filter(
      (a) => a.category === 'emergency' || a.is_pinned
    );
    vulnerableHouseholds = (
      (hhRows ?? []) as unknown as HouseholdWithMembers[]
    ).filter((h) =>
      (h.members ?? []).some(
        (m) =>
          m.is_senior_citizen ||
          m.is_pwd ||
          m.is_pregnant_lactating ||
          m.is_solo_parent
      )
    );
    hotlines = hotlineRows ?? [];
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
            You were redirected back to your assigned Sitio dashboard. Konsehal
            access is scoped strictly to {assignedSitio} complaints, emergency
            dispatch, and community outreach.
          </p>
        </div>
      )}

      {/* Prominent Konsehal Jurisdiction Header Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#0D9488] bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#0284C7] p-5 text-white shadow-md sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#FACC15] via-[#34D399] to-[#38BDF8]"
        />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#0F172A] shadow-xs">
                <MapPin className="h-3.5 w-3.5" />
                Assigned Jurisdiction: {assignedSitio}
              </span>
              {officialCommittee && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                  <Award className="h-3.5 w-3.5 text-[#FDE047]" />
                  Committee on {officialCommittee}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-teal-50">
                <Lock className="h-3 w-3 text-[#FDE047]" />
                {assignedSitio} Scoped RLS
              </span>
            </div>

            <h1 className="mt-2.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
              {officialDisplayName} &mdash; Konsehal Assigned to {assignedSitio}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-teal-50/95">
              Monitor {assignedSitio} complaints and incident reports, log
              ocular inspection notes, endorse urgent matters to the Kapitan,
              and coordinate rapid emergency response for priority households.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs">
            <ShieldCheck className="h-4 w-4 text-[#FDE047]" />
            {configured ? 'Live Sitio Feed' : 'Database Offline'}
          </span>
        </div>

        {/* Sitio Inspector Switcher (ONLY rendered for Kapitan Super Admin) */}
        {canSwitchSitio && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-white/20 pt-3.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-teal-100">
              Kapitan Sitio Inspector:
            </span>
            {BARANGAY_SITIOS.map((s) => (
              <Link
                key={s}
                href={`/admin/konsehal?sitio=${encodeURIComponent(s)}`}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  s === assignedSitio
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-xs'
                    : 'bg-white/15 text-white ring-1 ring-white/25 hover:bg-white/25'
                )}
              >
                {s}
              </Link>
            ))}
          </div>
        )}
      </section>

      <KonsehalWorkspace
        key={assignedSitio}
        assignedSitio={assignedSitio}
        initialCases={sitioCases}
        emergencies={sitioEmergencies}
        vulnerableHouseholds={vulnerableHouseholds}
        hotlines={hotlines}
        isConfigured={configured}
      />
    </div>
  );
}
