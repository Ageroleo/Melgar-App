import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BadgeCheck, Clock, MapPin, Users } from 'lucide-react';
import {
  BARANGAY_SITIOS,
  compareSitios,
  getDefaultRouteForRole,
  isExecutiveRole,
  ROLE_META,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — RBI Residents',
};

export default async function AdminResidentsPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && !isExecutiveRole(profile.role)) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let residents: Profile[] = [];
  if (configured && profile) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('sitio', { ascending: true })
      .order('full_name', { ascending: true })
      .limit(200);

    residents = [...(data ?? [])].sort(
      (a, b) =>
        compareSitios(a.sitio, b.sitio) ||
        a.full_name.localeCompare(b.full_name)
    );
  }

  // Group residents automatically by official Sitio order
  const groupedBySitio = BARANGAY_SITIOS.map((sitio) => ({
    sitio,
    members: residents.filter((r) => r.sitio === sitio),
  }));

  const otherResidents = residents.filter(
    (r) =>
      !BARANGAY_SITIOS.includes(
        r.sitio as (typeof BARANGAY_SITIOS)[number]
      )
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Record of Barangay Inhabitants (RBI)
        </span>
        <h1 className="mt-2 text-xl font-bold text-[#0F172A] sm:text-2xl">
          Registered Residents &amp; Officials
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Automatically sorted and grouped by Sitio (Balunbon through Bonifacio)
          for faster verification and issuance.
        </p>

        {/* Sitio Count Strip */}
        <div className="mt-4 flex flex-wrap gap-2">
          {groupedBySitio.map((group) => (
            <span
              key={group.sitio}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0F172A] tabular-nums"
            >
              <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
              {group.sitio}: {group.members.length}
            </span>
          ))}
        </div>
      </div>

      {residents.length === 0 ? (
        <div className="rounded-xl border border-slate-200/85 bg-white p-8 text-center shadow-xs">
          <p className="text-sm text-slate-500">No profiles registered yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {[
            ...groupedBySitio.filter((g) => g.members.length > 0),
            ...(otherResidents.length > 0
              ? [{ sitio: 'Other / Unassigned', members: otherResidents }]
              : []),
          ].map((group) => (
            <section
              key={group.sitio}
              className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC]/80 px-5 py-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <MapPin
                    className="h-4 w-4 text-[#3B82F6]"
                    aria-hidden="true"
                  />
                  {group.sitio}
                </h2>
                <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-bold text-[#1D4ED8] tabular-nums">
                  {group.members.length}{' '}
                  {group.members.length === 1 ? 'account' : 'accounts'}
                </span>
              </div>

              <div className="divide-y divide-slate-100 px-5">
                {group.members.map((person) => (
                  <div
                    key={person.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {person.full_name}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {ROLE_META[person.role].shortLabel} &middot;{' '}
                        {person.sitio}
                        {person.contact_number
                          ? ` · ${person.contact_number}`
                          : ''}
                      </p>
                    </div>
                    {person.is_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Pending
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
