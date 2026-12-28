import type { Metadata } from 'next';
import { PhoneCall } from 'lucide-react';
import { HotlinesDirectory } from '@/components/hotlines/hotlines-directory';
import {
  BARANGAY_INFO,
  SAMPLE_EMERGENCY_HOTLINES,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type { EmergencyHotlineRow } from '@/types/database';

export const metadata: Metadata = {
  title: 'Emergency Hotlines',
};

export default async function HotlinesPage() {
  let hotlines: EmergencyHotlineRow[] = SAMPLE_EMERGENCY_HOTLINES;
  let isDemoData = true;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerClient();
      const { data } = await supabase
        .from('emergency_hotlines')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('agency_name', { ascending: true });

      if (data && data.length > 0) {
        hotlines = data;
        isDemoData = false;
      }
    } catch {
      // Fallback to default seed hotlines if migration 004 is not yet applied
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-rose-200/80 bg-white p-5 shadow-xs sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
          <PhoneCall className="h-3.5 w-3.5" />
          One-Tap 24/7 Emergency Response Directory
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
          {BARANGAY_INFO.name} Emergency Hotlines
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Tap any hotline to dial immediately or save the offline contact card
          to your phone. Always accessible without signing in.
        </p>
      </section>

      <HotlinesDirectory hotlines={hotlines} isDemoData={isDemoData} />
    </div>
  );
}
