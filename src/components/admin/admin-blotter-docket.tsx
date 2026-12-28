'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  Clock,
  FileOutput,
  FileWarning,
  Handshake,
  MapPin,
  Search,
} from 'lucide-react';
import { BlotterStatusBadge } from '@/components/blotter/blotter-status-badge';
import { BARANGAY_SITIOS } from '@/lib/constants/barangay';
import type {
  BlotterReportWithDetails,
  BlotterStatus,
  Sitio,
} from '@/types/database';
import { cn, formatFullDateTime, formatRelativeDate } from '@/lib/utils';

type StatusTab = 'all' | BlotterStatus;
type SitioFilter = 'all' | Sitio;

const STATUS_TABS: Array<{ key: StatusTab; label: string }> = [
  { key: 'all', label: 'All Cases' },
  { key: 'filed', label: 'Filed' },
  { key: 'mediation_scheduled', label: 'Mediation Scheduled' },
  { key: 'settled', label: 'Settled' },
  { key: 'cfa_issued', label: 'CFA Issued' },
];

interface AdminBlotterDocketProps {
  cases: BlotterReportWithDetails[];
}

export function AdminBlotterDocket({ cases }: AdminBlotterDocketProps) {
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [sitioFilter, setSitioFilter] = useState<SitioFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const metrics = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    let filed = 0;
    let upcomingThisWeek = 0;
    let settled = 0;
    let cfaIssued = 0;

    const statusCounts: Record<StatusTab, number> = {
      all: cases.length,
      filed: 0,
      mediation_scheduled: 0,
      settled: 0,
      cfa_issued: 0,
    };

    for (const item of cases) {
      statusCounts[item.status] += 1;

      if (item.status === 'filed') filed += 1;
      if (item.status === 'settled') settled += 1;
      if (item.status === 'cfa_issued') cfaIssued += 1;

      if (item.status === 'mediation_scheduled') {
        const hearingTimes = [
          ...(item.hearings ?? []).map((h) => new Date(h.scheduled_at).getTime()),
          ...(item.mediation_schedule
            ? [new Date(item.mediation_schedule).getTime()]
            : []),
        ];
        const hasUpcoming = hearingTimes.some(
          (ts) => !Number.isNaN(ts) && ts >= now && ts <= now + sevenDaysMs
        );
        if (hasUpcoming) {
          upcomingThisWeek += 1;
        }
      }
    }

    return {
      filed,
      upcomingThisWeek,
      settled,
      cfaIssued,
      statusCounts,
    };
  }, [cases]);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return cases.filter((item) => {
      if (statusTab !== 'all' && item.status !== statusTab) return false;
      if (sitioFilter !== 'all' && item.location_sitio !== sitioFilter) {
        return false;
      }
      if (!q) return true;

      const complainantName = item.complainant?.full_name?.toLowerCase() ?? '';
      return (
        item.case_number.toLowerCase().includes(q) ||
        complainantName.includes(q) ||
        item.respondent_name.toLowerCase().includes(q) ||
        item.incident_type.toLowerCase().includes(q)
      );
    });
  }, [cases, statusTab, sitioFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Quick Metrics Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800">
              New Filed Reports
            </span>
            <FileWarning className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-950">
            {metrics.filed}
          </p>
        </div>

        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1D4ED8]">
              Upcoming Mediations (7d)
            </span>
            <CalendarClock className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#1E3A8A]">
            {metrics.upcomingThisWeek}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700">
              Settled Cases
            </span>
            <Handshake className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-950">
            {metrics.settled}
          </p>
        </div>

        <div className="rounded-xl border border-rose-200/90 bg-rose-50/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">
              CFA Issued
            </span>
            <FileOutput className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-950">
            {metrics.cfaIssued}
          </p>
        </div>
      </div>

      {/* Filter & Case Docket Panel */}
      <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs space-y-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusTab(tab.key)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150',
                    active
                      ? 'border-[#3B82F6] bg-[#3B82F6] text-white shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-[#93C5FD] hover:text-[#1D4ED8]'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums',
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {metrics.statusCounts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sitio Filter + Search */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3B82F6]" />
              <select
                aria-label="Filter cases by incident Sitio"
                value={sitioFilter}
                onChange={(e) => setSitioFilter(e.target.value as SitioFilter)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs font-semibold text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] sm:w-36"
              >
                <option value="all">All Sitios</option>
                {BARANGAY_SITIOS.map((sitio) => (
                  <option key={sitio} value={sitio}>
                    {sitio}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                ▾
              </span>
            </div>

            <search className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                aria-label="Search blotter cases by case number, party, or type"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search KP-2026-..., party, type"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </search>
          </div>
        </div>

        {/* Docket List */}
        {filteredCases.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
            <p className="text-sm font-semibold text-[#0F172A]">
              {cases.length === 0
                ? 'No confidential blotter cases filed yet'
                : 'No confidential blotter cases match your filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {cases.length === 0
                ? 'Filed Katarungang Pambarangay incident reports will appear in this docket.'
                : 'Try switching status tabs, resetting the Sitio filter, or clearing search.'}
            </p>
            {cases.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusTab('all');
                  setSitioFilter('all');
                  setSearchQuery('');
                }}
                className="mt-3 inline-flex min-h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredCases.map((item) => {
              const complainantName =
                item.complainant?.full_name || 'Registered Complainant';

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-3.5 transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between sm:rounded-lg sm:px-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                        {item.case_number}
                      </span>
                      <BlotterStatusBadge status={item.status} compact />
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        <MapPin className="h-3 w-3 text-slate-500" />
                        {item.location_sitio}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-[#0F172A]">
                      {complainantName}{' '}
                      <span className="font-normal text-slate-500">vs.</span>{' '}
                      {item.respondent_name}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {item.incident_type}
                      </span>
                      {item.mediation_schedule &&
                        item.status === 'mediation_scheduled' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8]">
                            <CalendarClock className="h-3.5 w-3.5 text-[#3B82F6]" />
                            Next Hearing:{' '}
                            {formatFullDateTime(item.mediation_schedule)}
                          </span>
                        )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {formatRelativeDate(item.created_at)}
                    </span>
                    <Link
                      href={`/admin/blotter/${item.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#DBEAFE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#BFDBFE]"
                    >
                      Open Case
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
