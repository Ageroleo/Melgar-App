import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { BookingRequestForm } from '@/components/bookings/booking-request-form';
import {
  DEFAULT_FACILITY_INVENTORY,
  SAMPLE_APPROVED_BOOKING_SLOTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  ApprovedBookingSlot,
  FacilityInventoryItem,
  FacilityItemType,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'New Equipment / Court Reservation',
};

const VALID_ITEMS: readonly FacilityItemType[] = [
  'covered_court',
  'tents',
  'monoblock_chairs',
  'sound_system',
];

interface NewBookingPageProps {
  searchParams: Promise<{
    item?: string;
    date?: string;
  }>;
}

export default async function NewBookingPage({
  searchParams,
}: NewBookingPageProps) {
  const params = await searchParams;
  const { configured } = await getCurrentUserAndProfile();

  let inventory: FacilityInventoryItem[] = DEFAULT_FACILITY_INVENTORY;
  let approvedSlots: ApprovedBookingSlot[] = SAMPLE_APPROVED_BOOKING_SLOTS;

  if (configured) {
    const supabase = await createServerClient();
    const [{ data: invRows }, { data: slotRows }] = await Promise.all([
      supabase
        .from('facility_inventory')
        .select('*')
        .eq('is_active', true)
        .order('item_type', { ascending: true }),
      supabase.rpc('get_approved_booking_slots'),
    ]);

    if (invRows && invRows.length > 0) inventory = invRows;
    approvedSlots = (slotRows ?? []) as ApprovedBookingSlot[];
  }

  const initialItem = VALID_ITEMS.includes(params.item as FacilityItemType)
    ? (params.item as FacilityItemType)
    : 'covered_court';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Booking Calendar
        </Link>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Reserve Barangay Facility or Equipment
            </h1>
            <p className="text-sm text-slate-500">
              Availability is automatically checked against active approved
              schedules.
            </p>
          </div>
        </div>
      </div>

      <BookingRequestForm
        inventory={inventory}
        approvedSlots={approvedSlots}
        initialItem={initialItem}
        initialDate={params.date}
      />
    </div>
  );
}
