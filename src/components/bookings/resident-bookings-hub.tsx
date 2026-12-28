'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Package,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cancelMyBookingAction } from '@/app/actions/community';
import {
  BOOKING_STATUS_META,
  FACILITY_ITEM_META,
} from '@/lib/constants/barangay';
import type {
  ApprovedBookingSlot,
  FacilityBooking,
  FacilityInventoryItem,
  FacilityItemType,
} from '@/types/database';
import { cn, formatFullDateTime } from '@/lib/utils';

interface ResidentBookingsHubProps {
  inventory: FacilityInventoryItem[];
  approvedSlots: ApprovedBookingSlot[];
  myBookings: FacilityBooking[];
  isLive: boolean;
  initialBookedBanner?: boolean;
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeRemainingStock(
  itemType: FacilityItemType,
  totalStock: number,
  slots: ApprovedBookingSlot[],
  windowStart: Date,
  windowEnd: Date
): number {
  const bookedQty = slots
    .filter(
      (slot) =>
        slot.item_type === itemType &&
        new Date(slot.start_datetime) < windowEnd &&
        new Date(slot.end_datetime) > windowStart
    )
    .reduce((sum, slot) => sum + slot.quantity, 0);

  return Math.max(totalStock - bookedQty, 0);
}

export function ResidentBookingsHub({
  inventory,
  approvedSlots,
  myBookings: initialMyBookings,
  isLive,
  initialBookedBanner = false,
}: ResidentBookingsHubProps) {
  const [activeTab, setActiveTab] = useState<'calendar' | 'mine'>(
    initialBookedBanner ? 'mine' : 'calendar'
  );
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    toDateKey(new Date(Date.now() + 24 * 60 * 60 * 1000))
  );
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:00');
  const [myBookings, setMyBookings] =
    useState<FacilityBooking[]>(initialMyBookings);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [pendingCancelBooking, setPendingCancelBooking] =
    useState<FacilityBooking | null>(null);
  const [isPending, startTransition] = useTransition();

  const { windowStart, windowEnd } = useMemo(() => {
    const start = new Date(`${selectedDateKey}T${startTime}:00`);
    const end = new Date(`${selectedDateKey}T${endTime}:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      const fallbackStart = new Date(`${selectedDateKey}T08:00:00`);
      const fallbackEnd = new Date(`${selectedDateKey}T17:00:00`);
      return { windowStart: fallbackStart, windowEnd: fallbackEnd };
    }
    return { windowStart: start, windowEnd: end };
  }, [selectedDateKey, startTime, endTime]);

  // Build visible days for week or month schedule grid
  const calendarDays = useMemo(() => {
    if (viewMode === 'week') {
      const days: Date[] = [];
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(anchorDate);
        d.setDate(anchorDate.getDate() + i);
        days.push(d);
      }
      return days;
    }

    const firstOfMonth = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      1
    );
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(firstOfMonth);
    gridStart.setDate(firstOfMonth.getDate() - startOffset);

    const days: Date[] = [];
    for (let i = 0; i < 35; i += 1) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      days.push(d);
    }
    return days;
  }, [anchorDate, viewMode]);

  // Count approved bookings per day key for calendar indicators
  const slotsByDate = useMemo(() => {
    const map = new Map<string, ApprovedBookingSlot[]>();
    for (const day of calendarDays) {
      const key = toDateKey(day);
      const dayStart = new Date(`${key}T00:00:00`);
      const dayEnd = new Date(`${key}T23:59:59`);
      const matching = approvedSlots.filter(
        (slot) =>
          new Date(slot.start_datetime) <= dayEnd &&
          new Date(slot.end_datetime) >= dayStart
      );
      if (matching.length > 0) {
        map.set(key, matching);
      }
    }
    return map;
  }, [calendarDays, approvedSlots]);

  const selectedDaySlots = useMemo(() => {
    const dayStart = new Date(`${selectedDateKey}T00:00:00`);
    const dayEnd = new Date(`${selectedDateKey}T23:59:59`);
    return approvedSlots.filter(
      (slot) =>
        new Date(slot.start_datetime) <= dayEnd &&
        new Date(slot.end_datetime) >= dayStart
    );
  }, [approvedSlots, selectedDateKey]);

  function shiftCalendar(direction: -1 | 1) {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(prev.getDate() + direction * 7);
      } else {
        next.setMonth(prev.getMonth() + direction);
      }
      return next;
    });
  }

  function confirmCancelBooking(booking: FacilityBooking) {
    setCancelError(null);
    if (!isLive) {
      setMyBookings((prev) => prev.filter((b) => b.id !== booking.id));
      setPendingCancelBooking(null);
      return;
    }

    startTransition(async () => {
      const res = await cancelMyBookingAction(booking.id);
      if (res.error) {
        setCancelError(res.error);
        setPendingCancelBooking(null);
        return;
      }
      setMyBookings((prev) => prev.filter((b) => b.id !== booking.id));
      setPendingCancelBooking(null);
    });
  }

  const headerLabel = anchorDate.toLocaleDateString('en-PH', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {initialBookedBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">Reservation request submitted!</p>
            <p className="text-xs text-emerald-800">
              Barangay Hall staff will review your request and post pickup
              instructions here. You can cancel anytime while status is Pending.
            </p>
          </div>
        </div>
      )}

      {/* Primary View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
              activeTab === 'calendar'
                ? 'bg-[#3B82F6] text-white'
                : 'text-slate-600 hover:text-[#0F172A]'
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            Availability &amp; Calendar
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mine')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
              activeTab === 'mine'
                ? 'bg-[#3B82F6] text-white'
                : 'text-slate-600 hover:text-[#0F172A]'
            )}
          >
            <Package className="h-3.5 w-3.5" />
            My Bookings
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-xs',
                activeTab === 'mine'
                  ? 'bg-white/25 text-white'
                  : 'bg-slate-100 text-slate-600'
              )}
            >
              {myBookings.length}
            </span>
          </button>
        </div>

        <Link
          href={`/bookings/new?date=${selectedDateKey}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
        >
          <Plus className="h-4 w-4" />
          New Reservation
        </Link>
      </div>

      {activeTab === 'calendar' ? (
        <div className="space-y-6">
          {/* Interactive Schedule Selector Card */}
          <section className="rounded-xl border border-slate-200/85 bg-white p-4 shadow-xs sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {headerLabel}
                </h2>
                <p className="text-xs text-slate-500">
                  Select a date &amp; time window to check real-time remaining
                  stock. Only anonymous approved slots are shown.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('week')}
                    className={cn(
                      'rounded-md px-2.5 py-1 font-semibold',
                      viewMode === 'week'
                        ? 'bg-white text-[#1D4ED8] shadow-2xs'
                        : 'text-slate-500'
                    )}
                  >
                    7-Day
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('month')}
                    className={cn(
                      'rounded-md px-2.5 py-1 font-semibold',
                      viewMode === 'month'
                        ? 'bg-white text-[#1D4ED8] shadow-2xs'
                        : 'text-slate-500'
                    )}
                  >
                    Month
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => shiftCalendar(-1)}
                    aria-label="Previous period"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftCalendar(1)}
                    aria-label="Next period"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Calendar Day Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div
                  key={d}
                  className="py-1 text-center text-xs font-semibold text-slate-500"
                >
                  {d}
                </div>
              ))}

              {calendarDays.map((day) => {
                const key = toDateKey(day);
                const isSelected = key === selectedDateKey;
                const daySlots = slotsByDate.get(key) ?? [];
                const isDifferentMonth =
                  viewMode === 'month' &&
                  day.getMonth() !== anchorDate.getMonth();

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDateKey(key)}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border py-2 text-xs transition-all sm:py-2.5',
                      isSelected
                        ? 'border-[#3B82F6] bg-[#3B82F6] font-bold text-white shadow-xs'
                        : isDifferentMonth
                          ? 'border-transparent bg-slate-50/50 text-slate-300'
                          : 'border-slate-200/70 bg-white text-[#0F172A] hover:border-[#93C5FD] hover:bg-[#EFF6FF]/60'
                    )}
                  >
                    <span>{day.getDate()}</span>
                    <span className="mt-1 flex h-1.5 items-center gap-0.5">
                      {daySlots.slice(0, 3).map((s) => (
                        <span
                          key={s.id}
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            isSelected ? 'bg-white' : 'bg-[#3B82F6]'
                          )}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Time Range Picker for Selected Date */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-3.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#1D4ED8]">
                <Clock className="h-4 w-4 text-[#3B82F6]" />
                Checking stock for {selectedDateKey}:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label="Check start time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-[#0F172A]"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="time"
                  aria-label="Check end time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-[#0F172A]"
                />
              </div>
            </div>

            {/* Anonymous Approved Slots on Selected Date */}
            {selectedDaySlots.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-slate-600">
                  Reserved Approved Slots on {selectedDateKey}
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedDaySlots.map((slot) => (
                    <span
                      key={slot.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#1E3A8A]"
                    >
                      <CalendarClock className="h-3.5 w-3.5 text-[#3B82F6]" />
                      <strong>
                        {FACILITY_ITEM_META[slot.item_type].label}
                      </strong>{' '}
                      (x{slot.quantity}) &middot;{' '}
                      {new Date(slot.start_datetime).toLocaleTimeString(
                        'en-PH',
                        { hour: 'numeric', minute: '2-digit' }
                      )}{' '}
                      –{' '}
                      {new Date(slot.end_datetime).toLocaleTimeString('en-PH', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Asset Availability Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {inventory.map((item) => {
              const remaining = computeRemainingStock(
                item.item_type,
                item.total_available_stock,
                approvedSlots,
                windowStart,
                windowEnd
              );
              const isCourt = item.item_type === 'covered_court';
              const isAvailable = item.is_active && remaining > 0;
              const pct =
                item.total_available_stock > 0
                  ? Math.round((remaining / item.total_available_stock) * 100)
                  : 0;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-[#0F172A]">
                        {item.display_name}
                      </h3>
                      <span
                        className={cn(
                          'shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold',
                          isAvailable
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                        )}
                      >
                        {isCourt
                          ? isAvailable
                            ? 'Available'
                            : 'Booked'
                          : `${remaining} / ${item.total_available_stock} ${item.unit_label}`}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      {item.description}
                    </p>

                    {!isCourt && (
                      <div className="mt-3.5 space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              pct > 30 ? 'bg-[#3B82F6]' : 'bg-amber-500'
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-500">
                          {remaining} of {item.total_available_stock}{' '}
                          {item.unit_label} remaining for selected time window
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3.5">
                    <Link
                      href={`/bookings/new?item=${item.item_type}&date=${selectedDateKey}`}
                      className={cn(
                        'inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors',
                        isAvailable
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      )}
                    >
                      {isAvailable
                        ? `Reserve ${item.display_name}`
                        : 'Pick Another Date / Time'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      ) : (
        /* My Bookings Tab */
        <section className="space-y-4">
          {cancelError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{cancelError}</span>
            </div>
          )}

          {myBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <CalendarClock className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-bold text-[#0F172A]">
                No reservations yet
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Check real-time availability and request the Covered Court,
                tents, chairs, or PA sound system online.
              </p>
              <Link
                href="/bookings/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]"
              >
                <Plus className="h-4 w-4" />
                Request a Booking
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {myBookings.map((booking) => {
                const statusMeta = BOOKING_STATUS_META[booking.status];
                const itemMeta = FACILITY_ITEM_META[booking.item_type];

                return (
                  <article
                    key={booking.id}
                    className="rounded-xl border border-slate-200/85 bg-white p-4 shadow-xs sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                              statusMeta.badgeClass
                            )}
                          >
                            {statusMeta.label}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            Qty: {booking.quantity} {itemMeta.unit}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-[#0F172A]">
                          {itemMeta.label}
                        </h3>
                        <p className="text-xs text-slate-600">
                          {booking.event_purpose}
                        </p>
                      </div>

                      {booking.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setPendingCancelBooking(booking)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel Request
                        </button>
                      )}
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                        <Calendar className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {formatFullDateTime(booking.start_datetime)} &rarr;{' '}
                        {formatFullDateTime(booking.end_datetime)}
                      </span>
                      {booking.returned_at && (
                        <span className="inline-flex items-center gap-1 font-semibold text-sky-700">
                          <RotateCcw className="h-3.5 w-3.5" />
                          Returned {formatFullDateTime(booking.returned_at)}
                        </span>
                      )}
                    </div>

                    {booking.admin_remarks && (
                      <div className="mt-3 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A8A]">
                        <span className="font-bold">Barangay Hall Note: </span>
                        {booking.admin_remarks}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(pendingCancelBooking)}
        onClose={() => setPendingCancelBooking(null)}
        onConfirm={() => {
          if (pendingCancelBooking) confirmCancelBooking(pendingCancelBooking);
        }}
        title="Cancel Facility Reservation?"
        description={
          pendingCancelBooking
            ? `Cancel your pending ${FACILITY_ITEM_META[pendingCancelBooking.item_type].label} reservation request?`
            : ''
        }
        confirmLabel="Cancel Reservation"
        cancelLabel="Keep Request"
        isConfirming={isPending}
      />
    </div>
  );
}
