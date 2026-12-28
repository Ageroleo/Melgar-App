import type { Metadata } from 'next';
import { Megaphone } from 'lucide-react';
import { AnnouncementsFeed } from '@/components/announcements/announcements-feed';
import {
  BARANGAY_INFO,
  SAMPLE_ANNOUNCEMENTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { AnnouncementFeedItem } from '@/types/database';

export const metadata: Metadata = {
  title: 'Sitio Announcements & Advisories',
};

async function loadAnnouncements(configured: boolean): Promise<{
  items: AnnouncementFeedItem[];
  isDemoData: boolean;
}> {
  if (!configured) {
    return { items: SAMPLE_ANNOUNCEMENTS, isDemoData: true };
  }

  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase.rpc('get_public_announcements');

    if (!error && data) {
      return {
        items: data as AnnouncementFeedItem[],
        isDemoData: false,
      };
    }

    const { data: rows } = await supabase
      .from('announcements')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);

    return {
      items: (rows ?? []).map((row) => ({
        ...row,
        author_name: 'Barangay Hall Official',
        author_role: 'secretary',
      })),
      isDemoData: false,
    };
  } catch {
    return { items: SAMPLE_ANNOUNCEMENTS, isDemoData: true };
  }
}

export default async function ResidentAnnouncementsPage() {
  const { profile, configured } = await getCurrentUserAndProfile();
  const { items, isDemoData } = await loadAnnouncements(configured);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#DBEAFE] bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
          <Megaphone className="h-3.5 w-3.5" />
          Official Community Bulletin
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          {BARANGAY_INFO.name} Sitio Announcements
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Stay updated on Ayuda distributions, ORMECO power &amp; utility
          advisories, Barangay Health Station clinics, and emergency alerts for
          your Sitio.
        </p>
      </section>

      <AnnouncementsFeed
        announcements={items}
        defaultSitio={profile?.sitio ?? null}
        isDemoData={isDemoData}
      />
    </div>
  );
}
