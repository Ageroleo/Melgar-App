import type { Metadata } from 'next';
import { HousePlus } from 'lucide-react';
import { ResidentHouseholdManager } from '@/components/rbi/resident-household-manager';
import {
  BARANGAY_INFO,
  SAMPLE_HOUSEHOLDS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { Household, HouseholdMember } from '@/types/database';

export const metadata: Metadata = {
  title: 'My Household Profile (Digital RBI)',
};

export default async function ResidentHouseholdPage() {
  const { userId, profile, configured } = await getCurrentUserAndProfile();

  let household: Household | null = null;
  let members: HouseholdMember[] = [];

  if (!configured) {
    const sample = SAMPLE_HOUSEHOLDS[0];
    household = sample;
    members = sample.members;
  } else if (userId) {
    const supabase = await createServerClient();
    const { data: hh } = await supabase
      .from('households')
      .select('*')
      .eq('household_head_id', userId)
      .maybeSingle();

    if (hh) {
      household = hh;
      const { data: memRows } = await supabase
        .from('household_members')
        .select('*')
        .eq('household_id', hh.id)
        .order('created_at', { ascending: true });
      members = memRows ?? [];
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
          <HousePlus className="h-3.5 w-3.5" />
          Digital Registry of Barangay Inhabitants (RBI)
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          {BARANGAY_INFO.name} Household Census Profile
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Maintain an up-to-date family census record for faster Barangay
          certificate release, accurate BHS outreach, and prioritized relief
          distribution during calamities.
        </p>
      </section>

      <ResidentHouseholdManager
        initialHousehold={household}
        initialMembers={members}
        defaultSitio={profile?.sitio ?? 'Balunbon'}
        defaultAddress={profile?.address ?? ''}
        defaultHeadName={profile?.full_name ?? ''}
        isLive={configured}
      />
    </div>
  );
}
