import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { HeartPulse, ShieldCheck } from 'lucide-react';
import { AdminHealthManager } from '@/components/admin/admin-health-manager';
import { getDefaultRouteForRole } from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  BhsAppointmentWithSchedule,
  BhsScheduleWithCount,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Barangay Health Station Clinic Manager',
};

export default async function AdminHealthPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (configured && profile && profile.role === 'treasurer') {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let schedules: BhsScheduleWithCount[] = [];
  let appointments: BhsAppointmentWithSchedule[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const [{ data: schedRows }, { data: countRows }, { data: apptRows }] =
      await Promise.all([
        supabase
          .from('bhs_schedules')
          .select('*')
          .order('schedule_date', { ascending: false })
          .limit(50),
        supabase.rpc('get_bhs_schedule_counts'),
        supabase
          .from('bhs_appointments')
          .select(
            '*, schedule:bhs_schedules(id, title, service_type, schedule_date, start_time, end_time)'
          )
          .order('created_at', { ascending: false })
          .limit(150),
      ]);

    const countMap = new Map<string, number>();
    for (const c of countRows ?? []) {
      countMap.set(c.schedule_id, Number(c.booked_count));
    }

    schedules = (schedRows ?? []).map((s) => ({
      ...s,
      booked_count: countMap.get(s.id) ?? 0,
    }));
    appointments = (apptRows ?? []) as unknown as BhsAppointmentWithSchedule[];
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-800">
              <HeartPulse className="h-3.5 w-3.5" />
              BHW / Nurse / Barangay Hall Clinic Desk
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Barangay Health Station (BHS) Manager
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Schedule prenatal, immunization, and medicine refill clinics,
              filter the patient roster by Sitio, and log visit completion.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live Clinic' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminHealthManager
        initialSchedules={schedules}
        initialAppointments={appointments}
        isLive={configured}
      />
    </div>
  );
}
