'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  HeartPulse,
  Loader2,
  MapPin,
  Pill,
  Stethoscope,
  Ticket,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ModalDialog } from '@/components/ui/modal-dialog';
import {
  bookBhsAppointmentAction,
  cancelBhsAppointmentAction,
} from '@/app/actions/rbi-health';
import {
  BARANGAY_SITIOS,
  BHS_APPOINTMENT_STATUS_META,
  BHS_SERVICE_META,
} from '@/lib/constants/barangay';
import type {
  BhsAppointmentWithSchedule,
  BhsScheduleWithCount,
  Sitio,
} from '@/types/database';
import { cn, formatOfficialDate, formatTime12h } from '@/lib/utils';

interface ResidentHealthHubProps {
  initialSchedules: BhsScheduleWithCount[];
  initialAppointments: BhsAppointmentWithSchedule[];
  householdPatientOptions: string[];
  defaultPatientName: string;
  defaultSitio: Sitio;
  isSignedIn: boolean;
  isLive: boolean;
}

export function ResidentHealthHub({
  initialSchedules,
  initialAppointments,
  householdPatientOptions,
  defaultPatientName,
  defaultSitio,
  isSignedIn,
  isLive,
}: ResidentHealthHubProps) {
  const [schedules, setSchedules] =
    useState<BhsScheduleWithCount[]>(initialSchedules);
  const [appointments, setAppointments] =
    useState<BhsAppointmentWithSchedule[]>(initialAppointments);

  const [bookingSchedule, setBookingSchedule] =
    useState<BhsScheduleWithCount | null>(null);
  const [patientName, setPatientName] = useState(defaultPatientName);
  const [patientSitio, setPatientSitio] = useState<Sitio>(defaultSitio);
  const [notes, setNotes] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [pendingCancelAppt, setPendingCancelAppt] =
    useState<BhsAppointmentWithSchedule | null>(null);
  const [isPending, startTransition] = useTransition();

  function openBookingModal(sched: BhsScheduleWithCount) {
    setModalError(null);
    setPatientName(defaultPatientName || householdPatientOptions[0] || '');
    setPatientSitio(defaultSitio);
    setNotes('');
    setBookingSchedule(sched);
  }

  function handleBookSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingSchedule) return;
    setModalError(null);

    if (patientName.trim().length < 2) {
      setModalError('Please enter the patient full name.');
      return;
    }

    if (!isLive) {
      const created: BhsAppointmentWithSchedule = {
        id: `preview-appt-${Date.now()}`,
        schedule_id: bookingSchedule.id,
        resident_id: 'preview-user',
        patient_name: patientName.trim(),
        patient_sitio: patientSitio,
        notes: notes.trim() || null,
        status: 'booked',
        created_at: new Date().toISOString(),
        schedule: {
          id: bookingSchedule.id,
          title: bookingSchedule.title,
          service_type: bookingSchedule.service_type,
          schedule_date: bookingSchedule.schedule_date,
          start_time: bookingSchedule.start_time,
          end_time: bookingSchedule.end_time,
        },
      };
      setAppointments((prev) => [created, ...prev]);
      setSchedules((prev) =>
        prev.map((s) =>
          s.id === bookingSchedule.id
            ? { ...s, booked_count: s.booked_count + 1 }
            : s
        )
      );
      setBannerMsg(
        `Preview slot reserved for ${patientName.trim()}! Connect Supabase to persist.`
      );
      setBookingSchedule(null);
      return;
    }

    startTransition(async () => {
      const res = await bookBhsAppointmentAction({
        schedule_id: bookingSchedule.id,
        patient_name: patientName,
        patient_sitio: patientSitio,
        notes: notes || null,
      });

      if (res.error || !res.appointment) {
        setModalError(res.error || 'Could not reserve clinic slot.');
        return;
      }

      const saved = res.appointment;
      setAppointments((prev) => [
        {
          ...saved,
          schedule: {
            id: bookingSchedule.id,
            title: bookingSchedule.title,
            service_type: bookingSchedule.service_type,
            schedule_date: bookingSchedule.schedule_date,
            start_time: bookingSchedule.start_time,
            end_time: bookingSchedule.end_time,
          },
        },
        ...prev,
      ]);
      setSchedules((prev) =>
        prev.map((s) =>
          s.id === bookingSchedule.id
            ? { ...s, booked_count: s.booked_count + 1 }
            : s
        )
      );
      setBannerMsg(
        `Appointment confirmed for ${saved.patient_name}. Show your pass at the Barangay Health Station.`
      );
      setBookingSchedule(null);
    });
  }

  function confirmCancel(appt: BhsAppointmentWithSchedule) {
    if (!isLive) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appt.id ? { ...a, status: 'cancelled' } : a
        )
      );
      setSchedules((prev) =>
        prev.map((s) =>
          s.id === appt.schedule_id
            ? { ...s, booked_count: Math.max(s.booked_count - 1, 0) }
            : s
        )
      );
      setPendingCancelAppt(null);
      return;
    }

    startTransition(async () => {
      const res = await cancelBhsAppointmentAction(appt.id);
      if (!res.error) {
        setAppointments((prev) =>
          prev.map((a) =>
            a.id === appt.id ? { ...a, status: 'cancelled' } : a
          )
        );
        setSchedules((prev) =>
          prev.map((s) =>
            s.id === appt.schedule_id
              ? { ...s, booked_count: Math.max(s.booked_count - 1, 0) }
              : s
          )
        );
      }
      setPendingCancelAppt(null);
    });
  }

  return (
    <div className="space-y-6">
      {bannerMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* Upcoming BHS Clinic Schedules */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
            Upcoming Barangay Health Station Clinics
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {schedules.length} active session{schedules.length === 1 ? '' : 's'}
          </span>
        </div>

        {schedules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <Stethoscope className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              No upcoming clinic sessions scheduled yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Check back soon for prenatal, immunization, and maintenance
              medicine refill schedules.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {schedules.map((sched) => {
              const serviceMeta = BHS_SERVICE_META[sched.service_type];
              const remaining = Math.max(
                sched.max_slots - sched.booked_count,
                0
              );
              const isFull = remaining === 0;
              const pct = Math.min(
                100,
                Math.round((sched.booked_count / sched.max_slots) * 100)
              );

              return (
                <article
                  key={sched.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 text-xs font-bold',
                          serviceMeta.badgeClass
                        )}
                      >
                        {serviceMeta.label}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-bold',
                          isFull
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#EFF6FF] text-[#1D4ED8]'
                        )}
                      >
                        {sched.booked_count} / {sched.max_slots} booked
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#0F172A]">
                      {sched.title}
                    </h3>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                        <Calendar className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {formatOfficialDate(sched.schedule_date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {formatTime12h(sched.start_time)} –{' '}
                        {formatTime12h(sched.end_time)}
                      </span>
                    </div>

                    {/* Slot Bar */}
                    <div className="space-y-1">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            isFull ? 'bg-rose-500' : 'bg-[#3B82F6]'
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-500">
                        {isFull
                          ? 'Session is full'
                          : `${remaining} slot${remaining === 1 ? '' : 's'} remaining`}
                      </p>
                    </div>

                    {sched.medicine_notes && (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-950">
                        <Pill className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <p className="leading-relaxed">{sched.medicine_notes}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3.5">
                    {isSignedIn || !isLive ? (
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => openBookingModal(sched)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        <HeartPulse className="h-4 w-4" />
                        {isFull ? 'Clinic Full' : 'Book Slot'}
                      </button>
                    ) : (
                      <Link
                        href="/login?redirectTo=/health"
                        className="inline-flex w-full items-center justify-center rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                      >
                        Sign In to Book Slot
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* My Health Appointments */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              My Health Appointments
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {appointments.length} total
          </span>
        </div>

        {appointments.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            You have no Barangay Health Station appointments booked yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {appointments.map((appt) => {
              const statusMeta = BHS_APPOINTMENT_STATUS_META[appt.status];
              return (
                <article
                  key={appt.id}
                  className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs font-bold',
                        statusMeta.badgeClass
                      )}
                    >
                      {statusMeta.label}
                    </span>
                    {appt.status === 'booked' && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setPendingCancelAppt(appt)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel
                      </button>
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {appt.schedule?.title || 'BHS Clinic Visit'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Patient:{' '}
                      <strong className="text-[#0F172A]">
                        {appt.patient_name}
                      </strong>{' '}
                      &middot; {appt.patient_sitio}
                    </p>
                  </div>

                  {appt.schedule && (
                    <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {formatOfficialDate(appt.schedule.schedule_date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {formatTime12h(appt.schedule.start_time)} –{' '}
                        {formatTime12h(appt.schedule.end_time)}
                      </span>
                    </div>
                  )}

                  {appt.notes && (
                    <p className="rounded-lg bg-white px-2.5 py-1.5 text-xs text-slate-600">
                      Note: {appt.notes}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Book Slot Modal */}
      <ModalDialog
        open={Boolean(bookingSchedule)}
        onClose={() => setBookingSchedule(null)}
        ariaLabelledBy="bhs-modal-title"
        panelClassName="max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        {bookingSchedule && (
          <>
            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#3B82F6]">
                  Book BHS Appointment Pass
                </p>
                <h1
                  id="bhs-modal-title"
                  className="mt-0.5 text-sm font-bold text-[#0F172A]"
                >
                  {bookingSchedule.title}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setBookingSchedule(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleBookSubmit} className="space-y-4 p-5">
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{modalError}</span>
                </div>
              )}

              {householdPatientOptions.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-600">
                    Quick-Select Resident or Household Member
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {householdPatientOptions.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setPatientName(name)}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                          patientName === name
                            ? 'border-[#3B82F6] bg-[#DBEAFE] text-[#1D4ED8]'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-[#93C5FD]'
                        )}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="bhs-patient-name"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  Patient Full Name <span aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <User
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    id="bhs-patient-name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="Patient name"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bhs-patient-sitio"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  Patient Sitio <span aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <MapPin
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3B82F6]"
                  />
                  <select
                    id="bhs-patient-sitio"
                    value={patientSitio}
                    onChange={(e) => setPatientSitio(e.target.value as Sitio)}
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm focus:border-[#3B82F6] focus:outline-none"
                  >
                    {BARANGAY_SITIOS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500"
                  >
                    ▾
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="bhs-patient-notes"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  Notes / Requested Medicine (Optional)
                </label>
                <textarea
                  id="bhs-patient-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Monthly Losartan refill or 6-month infant vaccine..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBookingSchedule(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm Slot
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(pendingCancelAppt)}
        onClose={() => setPendingCancelAppt(null)}
        onConfirm={() => {
          if (pendingCancelAppt) confirmCancel(pendingCancelAppt);
        }}
        title="Cancel Clinic Appointment?"
        description={
          pendingCancelAppt
            ? `Release the BHS clinic slot for ${pendingCancelAppt.patient_name}? Another resident may book this slot once cancelled.`
            : ''
        }
        confirmLabel="Cancel Appointment"
        cancelLabel="Keep Slot"
        isConfirming={isPending}
      />
    </div>
  );
}
