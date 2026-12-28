'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Filter,
  MapPin,
  Megaphone,
  Pin,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import type {
  AnnouncementCategory,
  AnnouncementFeedItem,
  Sitio,
} from '@/types/database';
import {
  ANNOUNCEMENT_CATEGORY_META,
  BARANGAY_SITIOS,
  ROLE_META,
} from '@/lib/constants/barangay';
import { cn, formatRelativeDate } from '@/lib/utils';

interface AnnouncementsFeedProps {
  announcements: AnnouncementFeedItem[];
  defaultSitio?: Sitio | null;
  isDemoData?: boolean;
  showViewAllLink?: boolean;
}

type SitioFilter = 'all' | Sitio;
type CategoryFilter = 'all' | AnnouncementCategory;

const CATEGORIES: AnnouncementCategory[] = [
  'ayuda',
  'utility_advisory',
  'health',
  'emergency',
  'general',
];

export function AnnouncementsFeed({
  announcements,
  defaultSitio = null,
  isDemoData = false,
  showViewAllLink = false,
}: AnnouncementsFeedProps) {
  const [selectedSitio, setSelectedSitio] = useState<SitioFilter>(
    defaultSitio ?? 'all'
  );
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('all');

  // Highlighted top banner for active emergency or pinned advisories relevant to selected Sitio
  const spotlightAlert = useMemo(() => {
    const relevant = announcements.filter(
      (item) =>
        selectedSitio === 'all' ||
        item.target_sitio === null ||
        item.target_sitio === selectedSitio
    );
    return (
      relevant.find((item) => item.category === 'emergency') ??
      relevant.find((item) => item.is_pinned) ??
      null
    );
  }, [announcements, selectedSitio]);

  const filteredAnnouncements = useMemo(() => {
    return announcements.filter((item) => {
      // Always include Pinned advisories, All-Sitio notices (null), and matching Sitio notices
      const matchesSitio =
        selectedSitio === 'all' ||
        item.is_pinned ||
        item.target_sitio === null ||
        item.target_sitio === selectedSitio;

      const matchesCategory =
        selectedCategory === 'all' || item.category === selectedCategory;

      return matchesSitio && matchesCategory;
    });
  }, [announcements, selectedSitio, selectedCategory]);

  const hasActiveFilters =
    selectedSitio !== 'all' || selectedCategory !== 'all';

  return (
    <section aria-labelledby="announcements-heading" className="space-y-4">
      {/* Highlighted Top Banner for Active Emergency or Pinned Advisory */}
      {spotlightAlert && (
        <div
          className={cn(
            'rounded-2xl border p-4 shadow-xs',
            spotlightAlert.category === 'emergency'
              ? 'border-rose-300 border-l-4 border-l-rose-600 bg-gradient-to-r from-rose-50 via-white to-amber-50/40'
              : 'border-amber-300/80 border-l-4 border-l-[#FACC15] bg-gradient-to-r from-[#FEF9C3]/55 via-white to-[#EFF6FF]/60'
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-2xs',
                spotlightAlert.category === 'emergency'
                  ? 'bg-gradient-to-br from-[#F43F5E] to-[#E11D48] text-white'
                  : 'bg-gradient-to-br from-[#FDE047] to-[#F59E0B] text-[#0F172A]'
              )}
            >
              {spotlightAlert.category === 'emergency' ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Pin className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide',
                    spotlightAlert.category === 'emergency'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#FACC15] text-[#0F172A]'
                  )}
                >
                  {spotlightAlert.category === 'emergency'
                    ? 'Active Emergency Alert'
                    : 'Featured Advisory'}
                </span>
                <span className="text-xs font-medium text-slate-600">
                  {spotlightAlert.target_sitio ?? 'All Sitios'} &middot;{' '}
                  {formatRelativeDate(spotlightAlert.created_at)}
                </span>
              </div>
              <p className="text-sm font-bold text-[#0F172A] sm:text-base">
                {spotlightAlert.title}
              </p>
              <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                {spotlightAlert.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header & Sitio Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="announcements-heading"
              className="text-base font-bold tracking-tight text-[#0F172A] sm:text-lg"
            >
              Barangay Announcements
            </h2>
            {isDemoData && (
              <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                Sample Feed
              </span>
            )}
            {showViewAllLink && (
              <Link
                href="/announcements"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Full Feed
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
          <p className="text-xs text-slate-500 sm:text-sm">
            {selectedSitio === 'all'
              ? 'Showing official notices across all Sitios.'
              : `Showing Pinned advisories, All-Sitio notices, and updates for ${selectedSitio}.`}
          </p>
        </div>

        {/* Quick My Sitio / All Sitios Chips + Sitio Dropdown */}
        <div className="flex flex-wrap items-center gap-2">
          {defaultSitio && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setSelectedSitio(defaultSitio)}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  selectedSitio === defaultSitio
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                )}
              >
                My Sitio ({defaultSitio})
              </button>
              <button
                type="button"
                onClick={() => setSelectedSitio('all')}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  selectedSitio === 'all'
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                )}
              >
                All Sitios
              </button>
            </div>
          )}

          <div className="relative">
            <label htmlFor="sitio-feed-filter" className="sr-only">
              Filter announcements by Sitio
            </label>
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3B82F6]" />
            <select
              id="sitio-feed-filter"
              value={selectedSitio}
              onChange={(e) => setSelectedSitio(e.target.value as SitioFilter)}
              className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            >
              <option value="all">All Sitios</option>
              {BARANGAY_SITIOS.map((sitio) => (
                <option key={sitio} value={sitio}>
                  {sitio}
                  {defaultSitio === sitio ? ' (My Sitio)' : ''}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
              ▾
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedSitio('all');
                setSelectedCategory('all');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500">
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
        </span>

        <button
          type="button"
          aria-pressed={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
          className={cn(
            'min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150',
            selectedCategory === 'all'
              ? 'border-[#3B82F6] bg-[#3B82F6] text-white shadow-2xs'
              : 'border-slate-200 bg-white text-slate-600 hover:border-[#93C5FD] hover:text-[#1D4ED8]'
          )}
        >
          All Updates
        </button>

        {CATEGORIES.map((category) => {
          const meta = ANNOUNCEMENT_CATEGORY_META[category];
          const active = selectedCategory === category;

          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedCategory(category)}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150',
                active
                  ? 'border-[#3B82F6] bg-[#DBEAFE] text-[#1D4ED8] shadow-2xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-[#93C5FD] hover:text-[#0F172A]'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotClass)} />
              {meta.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Feed List */}
      {filteredAnnouncements.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#3B82F6]">
            <Megaphone className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-[#0F172A]">
            No announcements match this filter
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Try switching to &ldquo;All Sitios&rdquo; or clearing the category
            filter to see all recent Barangay advisories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSitio('all');
              setSelectedCategory('all');
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#DBEAFE] px-4 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#BFDBFE]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Show All Announcements
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredAnnouncements.map((item) => {
            const catMeta = ANNOUNCEMENT_CATEGORY_META[item.category];
            const roleMeta = ROLE_META[item.author_role];

            return (
              <article
                key={item.id}
                className={cn(
                  'overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-150',
                  item.category === 'emergency'
                    ? 'border-rose-200 border-l-4 border-l-rose-500 hover:shadow-sm'
                    : item.is_pinned
                      ? 'border-[#93C5FD] border-l-4 border-l-[#3B82F6] bg-gradient-to-br from-white via-white to-[#EFF6FF]/50 hover:shadow-sm'
                      : 'border-slate-200/85 hover:border-[#93C5FD] hover:shadow-sm'
                )}
              >
                {item.image_url && (
                  <div className="max-h-60 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="h-full max-h-60 w-full object-cover"
                    />
                  </div>
                )}

                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.is_pinned && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}

                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                        catMeta.badgeClass
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          catMeta.dotClass
                        )}
                      />
                      {catMeta.label}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      <MapPin className="h-3 w-3 text-slate-500" />
                      {item.target_sitio ?? 'All Sitios'}
                    </span>

                    <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3" />
                      {formatRelativeDate(item.created_at)}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold leading-snug text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {item.content}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <div className="inline-flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                      <span className="font-semibold text-[#0F172A]">
                        {item.author_name}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">
                        &bull;
                      </span>
                      <span>{roleMeta.label}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
