import type { Metadata } from 'next';
import { Megaphone } from 'lucide-react';
import { AdminAnnouncementsPublisher } from '@/components/admin/admin-announcements-publisher';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { Announcement } from '@/types/database';

export const metadata: Metadata = {
  title: 'Admin — Sitio Announcement Publisher',
};

export default async function AdminAnnouncementsPage() {
  const { profile, configured } = await getCurrentUserAndProfile();

  let items: Announcement[] = [];

  if (configured && profile) {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from('announcements')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(60);
    items = data ?? [];
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
          <Megaphone className="h-3.5 w-3.5" />
          Barangay Public Advisory Publisher
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          Manage Sitio Announcements &amp; Banners
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          {profile?.role === 'konsehal'
            ? `Your Konsehal account can publish and manage Sitio advisories specifically for ${profile.assigned_sitio ?? 'your assigned Sitio'}.`
            : 'Publish, pin, edit, and delete Sitio-targeted or Barangay-wide announcements with optional banner posters.'}
        </p>
      </div>

      <AdminAnnouncementsPublisher
        initialAnnouncements={items}
        userRole={profile?.role ?? 'secretary'}
        assignedSitio={profile?.assigned_sitio ?? null}
        isLive={configured}
      />
    </div>
  );
}
