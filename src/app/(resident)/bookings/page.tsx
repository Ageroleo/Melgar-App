import type { Metadata } from 'next';
import { CalendarClock } from 'lucide-react';
import { ResidentBookingsHub } from '@/components/bookings/resident-bookings-hub';
import {
  DEFAULT_FACILITY_INVENTORY,
  SAMPLE_APPROVED_BOOKING_SLOTS,
  SAMPLE_FACILITY_BOOKINGS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  ApprovedBookingSlot,
  FacilityBooking,
  FacilityInventoryItem,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Barangay Equipment & Covered Court Bookings',
};

interface BookingsPageProps {
  searchParams: Promise<{ booked?: string }>;
}

export default async function ResidentBookingsPage({
  searchParams,
}: BookingsPageProps) {
  const params = await searchParams;
  const { userId, configured } = await getCurrentUserAndProfile();

  let inventory: FacilityInventoryItem[] = DEFAULT_FACILITY_INVENTORY;
  let approvedSlots: ApprovedBookingSlot[] = SAMPLE_APPROVED_BOOKING_SLOTS;
  let myBookings: FacilityBooking[] = [];

  if (!configured) {
    myBookings = SAMPLE_FACILITY_BOOKINGS;
  } else if (userId) {
    const supabase = await createServerClient();
    const [{ data: invRows }, { data: slotRows }, { data: myRows }] =
      await Promise.all([
        supabase
          .from('facility_inventory')
          .select('*')
          .eq('is_active', true)
          .order('item_type', { ascending: true }),
        supabase.rpc('get_approved_booking_slots'),
        supabase
          .from('facility_bookings')
          .select('*')
          .eq('resident_id', userId)
          .order('created_at', { ascending: false })
          .limit(40),
      ]);

    if (invRows && invRows.length > 0) inventory = invRows;
    approvedSlots = (slotRows ?? []) as ApprovedBookingSlot[];
    myBookings = myRows ?? [];
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
          <CalendarClock className="h-3.5 w-3.5" />
          Barangay Facilities &amp; Equipment Calendar
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          Covered Court &amp; Equipment Reservations
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Inspect live venue and equipment availability across dates, submit
          borrowing requests with automatic stock checks, and track your
          approvals.
        </p>
      </section>

      <ResidentBookingsHub
        inventory={inventory}
        approvedSlots={approvedSlots}
        myBookings={myBookings}
        isLive={configured}
        initialBookedBanner={params.booked === '1'}
      />
    </div>
  );
}
