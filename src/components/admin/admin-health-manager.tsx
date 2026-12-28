'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HeartPulse,
  Loader2,
  MapPin,
  Plus,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  saveBhsScheduleAction,
  toggleBhsScheduleActiveAction,
  updateBhsAppointmentStatusAction,
} from '@/app/actions/rbi-health';
import {
  BARANGAY_SITIOS,
  BHS_APPOINTMENT_STATUS_META,
  BHS_SERVICE_META,
} from '@/lib/constants/barangay';
import type {
  BhsAppointmentStatus,
  BhsAppointmentWithSchedule,
  BhsScheduleWithCount,
  BhsServiceType,
} from '@/types/database';
import { cn, formatOfficialDate, formatTime12h } from '@/lib/utils';

const SERVICE_TYPES: BhsServiceType[] = [
  'prenatal_checkup',
  'child_immunization',
  'bp_blood_sugar_monitoring',
  'general_consultation',
  'free_medicine_distribution',
];

interface AdminHealthManagerProps {
  initialSchedules: BhsScheduleWithCount[];
  initialAppointments: BhsAppointmentWithSchedule[];
  isLive: boolean;
}

export function AdminHealthManager({
  initialSchedules,
  initialAppointments,
  isLive,
}: AdminHealthManagerProps) {
  const [schedules, setSchedules] =
    useState<BhsScheduleWithCount[]>(initialSchedules);
  const [appointments, setAppointments] =
    useState<BhsAppointmentWithSchedule[]>(initialAppointments);

  // Schedule creator form
  const [serviceType, setServiceType] =
    useState<BhsServiceType>('bp_blood_sugar_monitoring');
  const [title, setTitle] = useState('');
  const [scheduleDate, setScheduleDate] = useState(
    () => new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('12:00');
  const [maxSlots, setMaxSlots] = useState(30);
  const [medicineNotes, setMedicineNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Roster filters
  const [sitioFilter, setSitioFilter] = useState<string>('all');
  const [scheduleFilter, setScheduleFilter] = useState<string>('all');

  const [isPending, startTransition] = useTransition();

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      if (sitioFilter !== 'all' && appt.patient_sitio !== sitioFilter) {
        return false;
      }
      if (scheduleFilter !== 'all' && appt.schedule_id !== scheduleFilter) {
        return false;
      }
      return true;
    });
  }, [appointments, sitioFilter, scheduleFilter]);

  function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!isLive) {
      const created: BhsScheduleWithCount = {
        id: `preview-sched-${Date.now()}`,
        service_type: serviceType,
        title: title.trim(),
        schedule_date: scheduleDate,
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        max_slots: maxSlots,
        medicine_notes: medicineNotes.trim() || null,
        created_by: 'preview-bhw',
        is_active: true,
        created_at: new Date().toISOString(),
        booked_count: 0,
      };
      setSchedules((prev) => [created, ...prev]);
      setTitle('');
      setMedicineNotes('');
      setFormSuccess('Preview clinic schedule added! Connect Supabase to persist.');
      return;
    }

    startTransition(async () => {
      const res = await saveBhsScheduleAction({
        service_type: serviceType,
        title,
        schedule_date: scheduleDate,
        start_time: startTime,
        end_time: endTime,
        max_slots: maxSlots,
        medicine_notes: medicineNotes || null,
      });

      if (res.error || !res.schedule) {
        setFormError(res.error || 'Could not publish clinic schedule.');
        return;
      }

      setSchedules((prev) => [{ ...res.schedule!, booked_count: 0 }, ...prev]);
      setTitle('');
      setMedicineNotes('');
      setFormSuccess('New BHS clinic schedule published to residents.');
    });
  }

  function handleToggleSchedule(sched: BhsScheduleWithCount) {
    const next = !sched.is_active;
    if (!isLive) {
      setSchedules((prev) =>
        prev.map((s) => (s.id === sched.id ? { ...s, is_active: next } : s))
      );
      return;
    }
    startTransition(async () => {
      const res = await toggleBhsScheduleActiveAction(sched.id, next);
      if (!res.error) {
        setSchedules((prev) =>
          prev.map((s) => (s.id === sched.id ? { ...s, is_active: next } : s))
        );
      }
    });
  }

  function handleAppointmentStatus(
    apptId: string,
    status: BhsAppointmentStatus
  ) {
    if (!isLive) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === apptId ? { ...a, status } : a))
      );
      return;
    }
    startTransition(async () => {
      const res = await updateBhsAppointmentStatusAction(apptId, status);
      if (!res.error) {
        setAppointments((prev) =>
          prev.map((a) => (a.id === apptId ? { ...a, status } : a))
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr] lg:items-start">
        {/* Create Clinic Schedule Form */}
        <section className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Create BHS Clinic Schedule
              </h2>
              <p className="text-xs text-slate-500">
                Publish available check-up slots and medicine notes.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateSchedule} className="mt-4 space-y-4">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}
            {formSuccess && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{formSuccess}</span>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                Health Service Type *
              </label>
              <select
                value={serviceType}
                onChange={(e) =>
                  setServiceType(e.target.value as BhsServiceType)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-[#3B82F6] focus:outline-none"
              >
                {SERVICE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {BHS_SERVICE_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                Clinic Session Title *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Weekly Pediatric Immunization & Vitamin A Drive"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Max Patient Slots *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={500}
                  value={maxSlots}
                  onChange={(e) => setMaxSlots(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Start Time *
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  End Time *
                </label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                Available Medicines / Vaccines Note
              </label>
              <textarea
                rows={3}
                value={medicineNotes}
                onChange={(e) => setMedicineNotes(e.target.value)}
                placeholder="e.g., Free Amlodipine 5mg, Losartan 50mg, Ferrous Sulfate, Pentavalent vaccines..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <HeartPulse className="h-4 w-4" />
              )}
              Publish Clinic Schedule
            </button>
          </form>
        </section>

        {/* Active Clinic Sessions */}
        <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-[#0F172A]">
              Clinic Sessions ({schedules.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {schedules.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs font-bold',
                        BHS_SERVICE_META[s.service_type].badgeClass
                      )}
                    >
                      {BHS_SERVICE_META[s.service_type].shortLabel}
                    </span>
                    <span className="text-xs font-bold text-[#1D4ED8]">
                      {s.booked_count} / {s.max_slots} slots
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F172A]">{s.title}</p>
                  <p className="text-xs text-slate-500">
                    {formatOfficialDate(s.schedule_date)} &middot;{' '}
                    {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggleSchedule(s)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors',
                    s.is_active
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                  )}
                >
                  {s.is_active ? 'Active' : 'Closed'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Patient Roster Filtered by Sitio */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Patient Appointment Roster ({filteredAppointments.length})
            </h2>
            <p className="text-xs text-slate-500">
              Filter by Sitio or clinic session and update visit outcomes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3B82F6]" />
              <select
                aria-label="Filter patient roster by Sitio"
                value={sitioFilter}
                onChange={(e) => setSitioFilter(e.target.value)}
                className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs font-semibold text-[#0F172A]"
              >
                <option value="all">All Sitios</option>
                {BARANGAY_SITIOS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                ▾
              </span>
            </div>

            <select
              aria-label="Filter patient roster by clinic schedule"
              value={scheduleFilter}
              onChange={(e) => setScheduleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">All Clinic Sessions</option>
              {schedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredAppointments.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No patient appointments match the selected Sitio/session filter.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredAppointments.map((appt) => {
              const statusMeta = BHS_APPOINTMENT_STATUS_META[appt.status];
              return (
                <div
                  key={appt.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">
                        {appt.patient_name}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                        {appt.patient_sitio}
                      </span>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-xs font-bold',
                          statusMeta.badgeClass
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {appt.schedule?.title || 'Clinic Session'}
                      {appt.schedule && (
                        <span className="text-slate-500">
                          {' '}
                          &middot; {formatOfficialDate(appt.schedule.schedule_date)}{' '}
                          <Clock className="inline h-3 w-3" />{' '}
                          {formatTime12h(appt.schedule.start_time)}
                        </span>
                      )}
                    </p>
                    {appt.notes && (
                      <p className="text-xs text-slate-500">
                        Notes: {appt.notes}
                      </p>
                    )}
                  </div>

                  {appt.status === 'booked' && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleAppointmentStatus(appt.id, 'completed')
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Completed
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleAppointmentStatus(appt.id, 'no_show')
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        No Show
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
