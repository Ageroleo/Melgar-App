import Link from 'next/link';
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Info,
  MapPin,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { AnnouncementsFeed } from '@/components/announcements/announcements-feed';
import { QuickActionGrid } from '@/components/dashboard/quick-action-grid';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import {
  BARANGAY_INFO,
  ROLE_META,
  SAMPLE_ANNOUNCEMENTS,
} from '@/lib/constants/barangay';
import {
  createServerClient,
  getCurrentUserAndProfile,
} from '@/lib/supabase/server';
import type { AnnouncementFeedItem } from '@/types/database';

interface HomePageProps {
  searchParams: Promise<{
    notice?: string;
  }>;
}

async function fetchAnnouncements(configured: boolean): Promise<{
  items: AnnouncementFeedItem[];
  isDemoData: boolean;
}> {
  if (!configured) {
    return { items: SAMPLE_ANNOUNCEMENTS, isDemoData: true };
  }

  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase.rpc('get_public_announcements');

    if (!error && data && data.length > 0) {
      return {
        items: data as AnnouncementFeedItem[],
        isDemoData: false,
      };
    }

    // Fallback to direct table query if RPC is not yet created or returned empty
    const { data: rows } = await supabase
      .from('announcements')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(30);

    if (rows && rows.length > 0) {
      return {
        items: rows.map((row) => ({
          ...row,
          author_name: 'Barangay Hall Official',
          author_role: 'secretary',
        })),
        isDemoData: false,
      };
    }

    return { items: [], isDemoData: false };
  } catch {
    return { items: SAMPLE_ANNOUNCEMENTS, isDemoData: true };
  }
}

export default async function ResidentHomePage({
  searchParams,
}: HomePageProps) {
  const params = await searchParams;
  const { profile, configured } = await getCurrentUserAndProfile();
  const { items: announcements, isDemoData } =
    await fetchAnnouncements(configured);

  const firstName = profile?.full_name.trim().split(/\s+/)[0] ?? null;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Authorization Notice Banner */}
      {params.notice === 'unauthorized' && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            The Barangay Hall Admin Dashboard is restricted to verified
            officials (Kapitan, Secretary, Treasurer, and Sitio Konsehals). You
            have been directed to the Resident Portal.
          </p>
        </div>
      )}

      {/* Local Setup Banner when .env.local is not yet configured */}
      {!configured && (
        <div className="flex flex-col gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3.5 text-xs text-[#1E3A8A] sm:flex-row sm:items-center sm:justify-between sm:text-sm">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" />
            <p>
              <span className="font-semibold">Local Preview Mode:</span> Copy{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs">
                .env.local.example
              </code>{' '}
              to{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs">
                .env.local
              </code>{' '}
              and run{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs">
                001_initial_schema.sql
              </code>{' '}
              to connect live Supabase Auth &amp; PostgreSQL.
            </p>
          </div>
        </div>
      )}

      {/* Vibrant Coastal-Civic Hero Banner Card (Brgy. Melgar A Palette) */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-[#0D9488] p-5 text-white shadow-md sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#FACC15]/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/4 h-44 w-44 rounded-full bg-[#38BDF8]/20 blur-2xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#0F172A] shadow-xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {BARANGAY_INFO.name} Digital Portal
              </span>

              {profile && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                  <MapPin className="h-3.5 w-3.5 text-[#FDE047]" aria-hidden="true" />
                  {profile.sitio}
                </span>
              )}

              {profile &&
                (profile.is_verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-300/40">
                    <BadgeCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    Verified RBI Resident
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/40">
                    <Clock className="h-3.5 w-3.5 text-[#FDE047]" aria-hidden="true" />
                    Pending RBI Verification
                  </span>
                ))}
            </div>

            <div className="flex items-center gap-3.5">
              <BarangayLogo
                size="lg"
                priority
                className="bg-white/95 p-0.5 ring-2 ring-[#FACC15]/80 shadow-sm"
              />
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {firstName
                  ? `Magandang araw, ${firstName}!`
                  : `Welcome to ${BARANGAY_INFO.name}`}
              </h1>
            </div>

            <p className="max-w-2xl text-sm leading-relaxed text-blue-50">
              {profile
                ? `You are signed in as ${ROLE_META[profile.role].label}. Request barangay certificates online, track community advisories for ${profile.sitio}, or reserve barangay equipment without waiting in line.`
                : 'Your vibrant digital window to Barangay Hall services. Stay updated on Sitio announcements, check emergency hotlines, and register as a resident to file requests online.'}
            </p>
          </div>

          {/* Quick Hall Status Card for signed-in residents or CTA for guests */}
          {profile ? (
            <div className="hidden shrink-0 flex-col gap-2 rounded-2xl border border-white/25 bg-white/95 px-4 py-3.5 text-xs text-[#0F172A] shadow-md backdrop-blur-xs lg:flex lg:min-w-64">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="font-bold text-[#0F172A]">
                  Barangay Hall Desk
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-600"
                  />
                  Online 24/7
                </span>
              </div>
              <p className="text-slate-600 tabular-nums">
                <span className="font-semibold text-[#0F172A]">Hours:</span>{' '}
                {BARANGAY_INFO.officeHours}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-[#0F172A]">
                  Jurisdiction:
                </span>{' '}
                {BARANGAY_INFO.municipality}
              </p>
            </div>
          ) : (
            <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-col sm:items-stretch">
              <Link
                href="/register"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-bold text-[#0F172A] shadow-sm transition-all duration-150 hover:bg-[#FDE047] active:scale-[0.99]"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Register as Resident
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/30 bg-white/15 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
              >
                Sign In
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Quick-Action Cards */}
      <QuickActionGrid />

      {/* Sitio-Filtered Announcements Feed */}
      <AnnouncementsFeed
        announcements={announcements}
        defaultSitio={profile?.sitio ?? null}
        isDemoData={isDemoData}
        showViewAllLink
      />
    </div>
  );
}
