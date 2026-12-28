'use client';

import { useActionState, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  PackageCheck,
} from 'lucide-react';
import {
  createFacilityBookingAction,
  type CreateBookingActionState,
} from '@/app/actions/community';
import type {
  ApprovedBookingSlot,
  FacilityInventoryItem,
  FacilityItemType,
} from '@/types/database';
import { cn } from '@/lib/utils';

interface BookingRequestFormProps {
  inventory: FacilityInventoryItem[];
  approvedSlots: ApprovedBookingSlot[];
  initialItem?: FacilityItemType;
  initialDate?: string;
}

const initialState: CreateBookingActionState = {};

export function BookingRequestForm({
  inventory,
  approvedSlots,
  initialItem = 'covered_court',
  initialDate,
}: BookingRequestFormProps) {
  const [state, formAction, isPending] = useActionState(
    createFacilityBookingAction,
    initialState
  );

  const defaultDay =
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
      ? initialDate
      : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [selectedItem, setSelectedItem] =
    useState<FacilityItemType>(initialItem);
  const [startDatetime, setStartDatetime] = useState(`${defaultDay}T08:00`);
  const [endDatetime, setEndDatetime] = useState(`${defaultDay}T17:00`);
  const [quantity, setQuantity] = useState<number>(
    initialItem === 'covered_court' ? 1 : 10
  );

  const activeInventory = useMemo(
    () =>
      inventory.find((i) => i.item_type === selectedItem) ?? inventory[0],
    [inventory, selectedItem]
  );

  const availability = useMemo(() => {
    const start = new Date(startDatetime);
    const end = new Date(endDatetime);

    if (
      !activeInventory ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return {
        validRange: false,
        remaining: activeInventory?.total_available_stock ?? 0,
        total: activeInventory?.total_available_stock ?? 0,
      };
    }

    const overlappingQty = approvedSlots
      .filter(
        (slot) =>
          slot.item_type === selectedItem &&
          new Date(slot.start_datetime) < end &&
          new Date(slot.end_datetime) > start
      )
      .reduce((sum, slot) => sum + slot.quantity, 0);

    return {
      validRange: true,
      remaining: Math.max(
        activeInventory.total_available_stock - overlappingQty,
        0
      ),
      total: activeInventory.total_available_stock,
    };
  }, [activeInventory, approvedSlots, selectedItem, startDatetime, endDatetime]);

  const isCourt = selectedItem === 'covered_court';
  const effectiveQty = isCourt ? 1 : quantity;
  const hasConflict =
    availability.validRange && effectiveQty > availability.remaining;

  function handleSelectItem(itemType: FacilityItemType) {
    setSelectedItem(itemType);
    if (itemType === 'covered_court') {
      setQuantity(1);
    } else if (itemType === 'monoblock_chairs') {
      setQuantity(50);
    } else {
      setQuantity(1);
    }
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="item_type" value={selectedItem} />
      {isCourt && <input type="hidden" name="quantity" value="1" />}

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{state.error}</span>
        </div>
      )}

      {/* Asset Selector Cards */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
            Step 1 &middot; Choose Barangay Asset
          </p>
          <h2
            id="booking-asset-heading"
            className="text-base font-bold text-[#0F172A]"
          >
            What would you like to borrow or reserve?
          </h2>
        </div>

        <div
          role="radiogroup"
          aria-labelledby="booking-asset-heading"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {inventory.map((item) => {
            const active = selectedItem === item.item_type;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectItem(item.item_type)}
                className={cn(
                  'rounded-xl border p-4 text-left transition-all',
                  active
                    ? 'border-[#3B82F6] bg-[#EFF6FF]/80 ring-2 ring-[#DBEAFE]'
                    : 'border-slate-200 bg-white hover:border-[#93C5FD]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0F172A]">
                    {item.display_name}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                    Max {item.total_available_stock} {item.unit_label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Date/Time Range & Live Stock Check */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
            Step 2 &middot; Schedule &amp; Quantity
          </p>
          <h2 className="text-base font-bold text-[#0F172A]">
            Event Window &amp; Live Availability Check
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="start_datetime"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
            >
              Start Date &amp; Time <span className="text-rose-500">*</span>
            </label>
            <input
              id="start_datetime"
              name="start_datetime"
              type="datetime-local"
              required
              value={startDatetime}
              onChange={(e) => setStartDatetime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          <div>
            <label
              htmlFor="end_datetime"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
            >
              End / Return Date &amp; Time{' '}
              <span className="text-rose-500">*</span>
            </label>
            <input
              id="end_datetime"
              name="end_datetime"
              type="datetime-local"
              required
              value={endDatetime}
              onChange={(e) => setEndDatetime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>
        </div>

        {!isCourt && (
          <div>
            <label
              htmlFor="quantity"
              className="mb-1.5 flex items-center justify-between text-sm font-semibold text-[#0F172A]"
            >
              <span>
                Requested Quantity ({activeInventory?.unit_label}){' '}
                <span className="text-rose-500">*</span>
              </span>
              <span
                id="booking-quantity-hint"
                className="text-xs font-medium text-slate-500 tabular-nums"
              >
                Up to {availability.remaining} remaining
              </span>
            </label>
            <input
              id="quantity"
              name="quantity"
              type="number"
              required
              min={1}
              max={Math.max(availability.remaining, 1)}
              aria-describedby="booking-quantity-hint booking-availability-status"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] sm:w-48"
            />
          </div>
        )}

        {/* Live Availability Indicator */}
        {availability.validRange ? (
          <div
            id="booking-availability-status"
            aria-live="polite"
            className={cn(
              'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs tabular-nums',
              hasConflict
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            )}
          >
            {hasConflict ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <p>
              {hasConflict
                ? isCourt
                  ? 'Covered Court conflict detected: another approved event occupies this time window. Choose a different slot.'
                  : `Insufficient stock: only ${availability.remaining} of ${availability.total} ${activeInventory?.unit_label} remain during this window.`
                : isCourt
                  ? 'Barangay Covered Court is open and available for your selected schedule.'
                  : `${availability.remaining} / ${availability.total} ${activeInventory?.unit_label} available for this time range.`}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            End date &amp; time must be strictly after the start date &amp; time.
          </div>
        )}

        <div>
          <label
            htmlFor="event_purpose"
            className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
          >
            Event / Borrowing Purpose <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="event_purpose"
            name="event_purpose"
            required
            minLength={3}
            maxLength={400}
            rows={3}
            placeholder="e.g., Ilaya 1 Family Reunion, Barangay Youth Basketball Practice, Community Wake..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          />
        </div>
      </section>

      <div className="flex flex-col-reverse gap-3 rounded-xl border border-[#DBEAFE] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarClock className="h-4 w-4 text-[#3B82F6]" />
          Server-verified overlap &amp; stock check runs upon submission.
        </p>

        <button
          type="submit"
          disabled={isPending || !availability.validRange || hasConflict}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking Stock &amp; Submitting...
            </>
          ) : (
            <>
              <PackageCheck className="h-4 w-4" />
              Submit Booking Request
            </>
          )}
        </button>
      </div>
    </form>
  );
}
