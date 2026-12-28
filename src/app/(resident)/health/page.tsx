import type { Metadata } from 'next';
import { HeartPulse } from 'lucide-react';
import { ResidentHealthHub } from '@/components/health/resident-health-hub';
import {
  BARANGAY_INFO,
  SAMPLE_BHS_APPOINTMENTS,
  SAMPLE_BHS_SCHEDULES,
  SAMPLE_HOUSEHOLDS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  BhsAppointmentWithSchedule,
  BhsScheduleWithCount,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Barangay Health Station (BHS) Scheduler',
};

export default async function ResidentHealthPage() {
  const { userId, profile, configured } = await getCurrentUserAndProfile();

  let schedules: BhsScheduleWithCount[] = SAMPLE_BHS_SCHEDULES;
  let appointments: BhsAppointmentWithSchedule[] = [];
  let householdNames: string[] = [];

  if (!configured) {
    appointments = SAMPLE_BHS_APPOINTMENTS;
    householdNames = SAMPLE_HOUSEHOLDS[0].members.map((m) => m.full_name);
  } else {
    const supabase = await createServerClient();
    const [{ data: schedRows }, { data: countRows }] = await Promise.all([
      supabase
        .from('bhs_schedules')
        .select('*')
        .eq('is_active', true)
        .order('schedule_date', { ascending: true })
        .order('start_time', { ascending: true }),
      supabase.rpc('get_bhs_schedule_counts'),
    ]);

    const countMap = new Map<string, number>();
    for (const c of countRows ?? []) {
      countMap.set(c.schedule_id, Number(c.booked_count));
    }

    schedules = (schedRows ?? []).map((s) => ({
      ...s,
      booked_count: countMap.get(s.id) ?? 0,
    }));

    if (userId) {
      const [{ data: myAppts }, { data: hh }] = await Promise.all([
        supabase
          .from('bhs_appointments')
          .select(
            '*, schedule:bhs_schedules(id, title, service_type, schedule_date, start_time, end_time)'
          )
          .eq('resident_id', userId)
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('households')
          .select('id, members:household_members(full_name)')
          .eq('household_head_id', userId)
          .maybeSingle(),
      ]);

      appointments = (myAppts ?? []) as unknown as BhsAppointmentWithSchedule[];

      const nameSet = new Set<string>();
      if (profile?.full_name) nameSet.add(profile.full_name);
      const members =
        (hh as unknown as { members?: Array<{ full_name: string }> } | null)
          ?.members ?? [];
      for (const m of members) nameSet.add(m.full_name);
      householdNames = Array.from(nameSet);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-800">
          <HeartPulse className="h-3.5 w-3.5" />
          Barangay Health Station (BHS)
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          {BARANGAY_INFO.name} Health Services &amp; Clinic Slots
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Reserve prenatal check-ups, child immunization slots, BP/blood sugar
          screening, and free maintenance medicine pickups for yourself or any
          registered household member.
        </p>
      </section>

      <ResidentHealthHub
        initialSchedules={schedules}
        initialAppointments={appointments}
        householdPatientOptions={householdNames}
        defaultPatientName={profile?.full_name ?? ''}
        defaultSitio={profile?.sitio ?? 'Balunbon'}
        isSignedIn={Boolean(userId)}
        isLive={configured}
      />
    </div>
  );
}
