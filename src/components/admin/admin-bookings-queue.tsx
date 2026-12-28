'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { updateBookingStatusAction } from '@/app/actions/community';
import {
  BOOKING_STATUS_META,
  FACILITY_ITEM_META,
} from '@/lib/constants/barangay';
import type {
  BookingStatus,
  FacilityBookingWithResident,
  FacilityInventoryItem,
} from '@/types/database';
import { cn, formatFullDateTime } from '@/lib/utils';

type StatusTab = 'all' | BookingStatus;

const TABS: Array<{ key: StatusTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'returned', label: 'Returned' },
  { key: 'rejected', label: 'Rejected' },
];

interface AdminBookingsQueueProps {
  initialBookings: FacilityBookingWithResident[];
  inventory: FacilityInventoryItem[];
  isLive: boolean;
}

export function AdminBookingsQueue({
  initialBookings,
  inventory,
  isLive,
}: AdminBookingsQueueProps) {
  const [bookings, setBookings] =
    useState<FacilityBookingWithResident[]>(initialBookings);
  const [activeTab, setActiveTab] = useState<StatusTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    id: string;
    type: 'error' | 'success';
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const counts = useMemo(() => {
    const map: Record<StatusTab, number> = {
      all: bookings.length,
      pending: 0,
      approved: 0,
      rejected: 0,
      returned: 0,
    };
    for (const b of bookings) map[b.status] += 1;
    return map;
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (activeTab !== 'all' && b.status !== activeTab) return false;
      if (!q) return true;
      const name = b.resident?.full_name?.toLowerCase() ?? '';
      const itemLabel = FACILITY_ITEM_META[b.item_type].label.toLowerCase();
      return (
        name.includes(q) ||
        itemLabel.includes(q) ||
        b.event_purpose.toLowerCase().includes(q)
      );
    });
  }, [bookings, activeTab, searchQuery]);

  function handleAction(
    booking: FacilityBookingWithResident,
    nextStatus: 'approved' | 'rejected' | 'returned'
  ) {
    setFeedback(null);
    const remarks = (
      remarksMap[booking.id] ??
      booking.admin_remarks ??
      ''
    ).trim();

    if (nextStatus === 'rejected' && remarks.length < 5) {
      setFeedback({
        id: booking.id,
        type: 'error',
        message: 'Enter a brief rejection reason in Remarks before rejecting.',
      });
      return;
    }

    if (!isLive) {
      const nowIso = new Date().toISOString();
      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id
            ? {
                ...item,
                status: nextStatus,
                admin_remarks: remarks || item.admin_remarks,
                returned_at: nextStatus === 'returned' ? nowIso : null,
                updated_at: nowIso,
              }
            : item
        )
      );
      setFeedback({
        id: booking.id,
        type: 'success',
        message: `Preview updated to ${nextStatus}. Connect Supabase to persist.`,
      });
      return;
    }

    startTransition(async () => {
      const res = await updateBookingStatusAction({
        bookingId: booking.id,
        status: nextStatus,
        adminRemarks: remarks,
      });

      if (res.error || !res.booking) {
        setFeedback({
          id: booking.id,
          type: 'error',
          message: res.error || 'Failed to update booking.',
        });
        return;
      }

      const updated = res.booking;
      setBookings((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                status: updated.status,
                admin_remarks: updated.admin_remarks,
                returned_at: updated.returned_at,
                approved_by: updated.approved_by,
                updated_at: updated.updated_at,
              }
            : item
        )
      );
      setFeedback({
        id: booking.id,
        type: 'success',
        message:
          updated.status === 'returned'
            ? 'Marked as returned — inventory stock restored!'
            : `Booking ${updated.status}.`,
      });
    });
  }

  return (
    <div className="space-y-5">
      {/* Master Inventory Overview */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {inventory.map((asset) => {
          const activeBorrowed = bookings
            .filter(
              (b) =>
                b.item_type === asset.item_type &&
                b.status === 'approved' &&
                !b.returned_at
            )
            .reduce((sum, b) => sum + b.quantity, 0);

          return (
            <div
              key={asset.id}
              className="rounded-xl border border-slate-200/85 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-xs font-bold text-[#0F172A]">
                  {asset.display_name}
                </span>
                <Package className="h-4 w-4 shrink-0 text-[#3B82F6]" />
              </div>
              <p className="mt-1.5 text-xl font-extrabold text-[#1D4ED8]">
                {asset.total_available_stock}{' '}
                <span className="text-xs font-medium text-slate-500">
                  {asset.unit_label}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeBorrowed} currently reserved / out
              </p>
            </div>
          );
        })}
      </div>

      {/* Queue Panel */}
      <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs space-y-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150',
                    active
                      ? 'border-[#3B82F6] bg-[#3B82F6] text-white shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-[#93C5FD] hover:text-[#1D4ED8]'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums',
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <search className="relative w-full xl:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              aria-label="Search facility bookings by resident, item, or event"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search resident, item, event"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </search>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
            <p className="text-sm font-semibold text-[#0F172A]">
              {bookings.length === 0
                ? 'No facility or equipment bookings yet'
                : 'No facility bookings match your filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {bookings.length === 0
                ? 'Resident requests for the Covered Court, tents, chairs, and sound system will appear here.'
                : 'Try switching status tabs or clearing your search query.'}
            </p>
            {bookings.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('all');
                  setSearchQuery('');
                }}
                className="mt-3 inline-flex min-h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((booking) => {
              const statusMeta = BOOKING_STATUS_META[booking.status];
              const itemMeta = FACILITY_ITEM_META[booking.item_type];
              const remarksVal =
                remarksMap[booking.id] ?? booking.admin_remarks ?? '';

              return (
                <article
                  key={booking.id}
                  className="rounded-xl border border-slate-200/85 bg-[#F8FAFC]/60 p-4 space-y-3.5"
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
                        <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-bold text-[#1D4ED8]">
                          {itemMeta.label} &times; {booking.quantity}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 text-sm">
                        <span className="font-bold text-[#0F172A]">
                          {booking.resident?.full_name || 'Barangay Resident'}
                        </span>
                        {booking.resident?.is_verified && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            Verified
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3 w-3 text-[#3B82F6]" />
                          {booking.resident?.sitio || 'Balunbon'}
                        </span>
                        {booking.resident?.contact_number && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="h-3 w-3 text-[#3B82F6]" />
                            {booking.resident.contact_number}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600">
                        <strong>Event:</strong> {booking.event_purpose}
                      </p>
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-[#0F172A]">
                        <Calendar className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {formatFullDateTime(booking.start_datetime)} &rarr;{' '}
                        {formatFullDateTime(booking.end_datetime)}
                      </p>
                      {booking.returned_at && (
                        <p className="text-xs font-semibold text-sky-700">
                          Returned on {formatFullDateTime(booking.returned_at)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Admin Remarks + Quick Preset + Action Buttons */}
                  <div className="space-y-2.5 border-t border-slate-200/80 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={`remarks-${booking.id}`}
                        className="text-xs font-semibold text-slate-600"
                      >
                        Pickup / Return Remarks
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setRemarksMap((prev) => ({
                            ...prev,
                            [booking.id]:
                              'Pick up at Barangay Hall storage room at 8:00 AM; please return clean and complete.',
                          }))
                        }
                        className="rounded-full border border-[#DBEAFE] bg-white px-2.5 py-0.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF]"
                      >
                        + Standard Storage Pickup Note
                      </button>
                    </div>

                    <input
                      id={`remarks-${booking.id}`}
                      type="text"
                      value={remarksVal}
                      onChange={(e) =>
                        setRemarksMap((prev) => ({
                          ...prev,
                          [booking.id]: e.target.value,
                        }))
                      }
                      placeholder="Add pickup instructions, return condition note, or rejection reason..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                    />

                    {feedback && feedback.id === booking.id && (
                      <div
                        className={cn(
                          'flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium',
                          feedback.type === 'error'
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        )}
                      >
                        {feedback.type === 'error' ? (
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{feedback.message}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {booking.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleAction(booking, 'approved')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60"
                          >
                            {isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve Booking
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleAction(booking, 'rejected')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject Request
                          </button>
                        </>
                      )}

                      {booking.status === 'approved' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleAction(booking, 'returned')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          Mark as Returned (Restore Stock)
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
