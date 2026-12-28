import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MapPin, MessageSquareWarning, ShieldCheck } from 'lucide-react';
import { AdminComplaintsDesk } from '@/components/admin/admin-complaints-desk';
import { getDefaultRouteForRole } from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { BarangayComplaintWithResident, Sitio } from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Citizen Complaints Desk',
  description:
    'Review resident community complaints, assign repairs or Tanod dispatch, and post official Barangay Hall resolution notes.',
};

export default async function AdminComplaintsPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  if (profile && profile.role === 'treasurer') {
    redirect(`${getDefaultRouteForRole(profile.role)}?notice=restricted`);
  }

  const lockedSitio: Sitio | null =
    profile?.role === 'konsehal' ? (profile.assigned_sitio ?? 'Balunbon') : null;

  let complaints: BarangayComplaintWithResident[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    let query = supabase
      .from('barangay_complaints')
      .select(
        '*, resident:profiles!barangay_complaints_resident_id_fkey(id, full_name, sitio, contact_number, is_verified), handler:profiles!barangay_complaints_handled_by_fkey(id, full_name, role)'
      )
      .order('created_at', { ascending: false })
      .limit(120);

    if (lockedSitio) {
      query = query.eq('location_sitio', lockedSitio);
    }

    const { data } = await query;
    complaints = (data ?? []) as unknown as BarangayComplaintWithResident[];
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                <MessageSquareWarning className="h-3.5 w-3.5" />
                Citizen Feedback &amp; Concerns
              </span>
              {lockedSitio && (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                  <MapPin className="h-3 w-3" />
                  Scoped to {lockedSitio}
                </span>
              )}
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Resident Complaints &amp; Action Queue
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Acknowledge submitted citizen concerns, monitor repair or Tanod
              progress, and publish official resolution responses back to
              residents.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            {configured ? 'Live Complaints Queue' : 'Database Offline'}
          </span>
        </div>
      </div>

      <AdminComplaintsDesk
        initialComplaints={complaints}
        lockedSitio={lockedSitio}
        isConfigured={configured}
      />
    </div>
  );
}
