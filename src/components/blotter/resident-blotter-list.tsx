'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  Clock,
  FilePlus2,
  MapPin,
  Scale,
  Search,
} from 'lucide-react';
import { BlotterStatusBadge } from '@/components/blotter/blotter-status-badge';
import type { BlotterReport, BlotterStatus } from '@/types/database';
import { cn, formatFullDateTime, formatRelativeDate } from '@/lib/utils';

type FilterTab = 'all' | BlotterStatus;

const TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'All Cases' },
  { key: 'filed', label: 'Filed' },
  { key: 'mediation_scheduled', label: 'Mediation Scheduled' },
  { key: 'settled', label: 'Settled' },
  { key: 'cfa_issued', label: 'CFA Issued' },
];

interface ResidentBlotterListProps {
  reports: BlotterReport[];
  isDemoData?: boolean;
}

export function ResidentBlotterList({
  reports,
  isDemoData = false,
}: ResidentBlotterListProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      all: reports.length,
      filed: 0,
      mediation_scheduled: 0,
      settled: 0,
      cfa_issued: 0,
    };
    for (const r of reports) {
      map[r.status] += 1;
    }
    return map;
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (activeTab !== 'all' && r.status !== activeTab) return false;
      if (!q) return true;
      return (
        r.case_number.toLowerCase().includes(q) ||
        r.respondent_name.toLowerCase().includes(q) ||
        r.incident_type.toLowerCase().includes(q) ||
        r.location_sitio.toLowerCase().includes(q)
      );
    });
  }, [reports, activeTab, query]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
            My Filed Reports
          </h2>
          {isDemoData && (
            <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
              Sample Preview
            </span>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search KP-2026-... or respondent"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          />
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveTab(tab.key)}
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
                  'rounded-full px-1.5 py-0.5 text-xs tabular-nums',
                  active
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-100 text-slate-600'
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {filteredReports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#3B82F6]">
            <Scale className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-[#0F172A]">
            {reports.length === 0
              ? 'No confidential blotter reports filed yet'
              : 'No reports match your filter'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {reports.length === 0
              ? 'File a private Katarungang Pambarangay incident report to initiate Lupon mediation.'
              : 'Try clearing your search or switching back to All Cases.'}
          </p>
          {reports.length === 0 && (
            <Link
              href="/blotter/new"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]"
            >
              <FilePlus2 className="h-4 w-4" />
              File Incident Report
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredReports.map((report) => (
            <article
              key={report.id}
              className="rounded-xl border border-slate-200/85 bg-white p-4 shadow-xs transition-colors hover:border-[#93C5FD] sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                      {report.case_number}
                    </span>
                    <BlotterStatusBadge status={report.status} />
                  </div>

                  <h3 className="text-base font-bold text-[#0F172A]">
                    {report.incident_type}{' '}
                    <span className="font-normal text-slate-500">
                      vs. {report.respondent_name}
                    </span>
                  </h3>

                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {report.narrative}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  {formatRelativeDate(report.created_at)}
                </span>
              </div>

              {/* Footer metadata & timeline link */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                    {report.location_sitio}
                  </span>

                  {report.mediation_schedule &&
                    report.status === 'mediation_scheduled' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-semibold text-[#1D4ED8]">
                        <CalendarClock className="h-3.5 w-3.5 text-[#3B82F6]" />
                        Hearing: {formatFullDateTime(report.mediation_schedule)}
                      </span>
                    )}
                </div>

                <Link
                  href={`/blotter/${report.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
                >
                  View Case &amp; Mediation Timeline
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
