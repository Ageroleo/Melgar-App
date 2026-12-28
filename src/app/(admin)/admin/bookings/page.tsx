import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CalendarRange, ShieldCheck } from 'lucide-react';
import { AdminBookingsQueue } from '@/components/admin/admin-bookings-queue';
import { getDefaultRouteForRole } from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type {
  FacilityBookingWithResident,
  FacilityInventoryItem,
} from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Equipment & Court Borrowing Queue',
};

export default async function AdminBookingsPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (
    configured &&
    profile &&
    !['kapitan', 'secretary', 'treasurer'].includes(profile.role)
  ) {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  let inventory: FacilityInventoryItem[] = [];
  let bookings: FacilityBookingWithResident[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const [{ data: invRows }, { data: bookingRows }] = await Promise.all([
      supabase
        .from('facility_inventory')
        .select('*')
        .order('item_type', { ascending: true }),
      supabase
        .from('facility_bookings')
        .select(
          '*, resident:profiles!facility_bookings_resident_id_fkey(id, full_name, sitio, contact_number, is_verified)'
        )
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    inventory = invRows ?? [];
    bookings = (bookingRows ?? []) as unknown as FacilityBookingWithResident[];
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <CalendarRange className="h-3.5 w-3.5" />
              Barangay Asset &amp; Venue Operations
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Barangay Hall Borrowing Queue
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Approve or decline court and equipment reservations with pickup
              notes, and mark items as returned to immediately restore stock.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live Inventory' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminBookingsQueue
        initialBookings={bookings}
        inventory={inventory}
        isLive={configured}
      />
    </div>
  );
}
