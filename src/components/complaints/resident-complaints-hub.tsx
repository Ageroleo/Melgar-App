'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  MessageSquareWarning,
  PlusCircle,
} from 'lucide-react';
import { ComplaintSubmitForm } from '@/components/complaints/complaint-submit-form';
import {
  COMPLAINT_CATEGORY_META,
  COMPLAINT_STATUS_META,
  COMPLAINT_URGENCY_META,
} from '@/lib/constants/barangay';
import type {
  BarangayComplaint,
  ComplaintStatus,
  Sitio,
} from '@/types/database';
import { cn, formatRelativeDate } from '@/lib/utils';

type StatusFilter = 'all' | ComplaintStatus;

interface ResidentComplaintsHubProps {
  complaints: BarangayComplaint[];
  defaultSitio: Sitio;
  isDemoData: boolean;
}

export function ResidentComplaintsHub({
  complaints,
  defaultSitio,
  isDemoData,
}: ResidentComplaintsHubProps) {
  const [mobileView, setMobileView] = useState<'submit' | 'history'>('submit');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredComplaints = useMemo(() => {
    if (statusFilter === 'all') return complaints;
    return complaints.filter((c) => c.status === statusFilter);
  }, [complaints, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Mobile View Switcher (Submit vs My Tickets) */}
      <div className="flex gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileView('submit')}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors',
            mobileView === 'submit'
              ? 'bg-[#3B82F6] text-white shadow-xs'
              : 'border border-slate-200 bg-white text-slate-600'
          )}
        >
          <PlusCircle className="h-4 w-4" />
          Submit Complaint
        </button>
        <button
          type="button"
          onClick={() => setMobileView('history')}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors',
            mobileView === 'history'
              ? 'bg-[#3B82F6] text-white shadow-xs'
              : 'border border-slate-200 bg-white text-slate-600'
          )}
        >
          <MessageSquare className="h-4 w-4" />
          My Complaints ({complaints.length})
        </button>
      </div>

      {/* Responsive Split: Form (Left / Primary) + Submitted Complaints Feed (Right) */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div
          className={cn(
            'lg:col-span-7 lg:block',
            mobileView === 'submit' ? 'block' : 'hidden'
          )}
        >
          <ComplaintSubmitForm defaultSitio={defaultSitio} />
        </div>

        <section
          className={cn(
            'space-y-4 lg:col-span-5 lg:block',
            mobileView === 'history' ? 'block' : 'hidden'
          )}
        >
          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  My Submitted Complaints
                </h2>
                <p className="text-xs text-slate-500">
                  Track responses and Barangay Hall action updates.
                </p>
              </div>
              {isDemoData && (
                <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                  Sample Tickets
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['submitted', 'Submitted'],
                  ['in_progress', 'In Progress'],
                  ['resolved', 'Resolved'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                    statusFilter === key
                      ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredComplaints.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center">
              <MessageSquareWarning className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                No complaints yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use the complaint form to report a local concern to Barangay
                Hall.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredComplaints.map((item) => (
                <Link
                  key={item.id}
                  href={`/complaints/${item.id}`}
                  className="group block rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-[#93C5FD] hover:shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                      {item.ticket_number}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                        COMPLAINT_STATUS_META[item.status].badgeClass
                      )}
                    >
                      {COMPLAINT_STATUS_META[item.status].shortLabel}
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-bold text-[#0F172A] group-hover:text-[#2563EB]">
                    {item.subject}
                  </h3>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#3B82F6]" />
                      {item.location_sitio}
                    </span>
                    <span>&middot;</span>
                    <span>
                      {COMPLAINT_CATEGORY_META[item.category].shortLabel}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-1.5 py-0.5 text-xs font-semibold',
                        COMPLAINT_URGENCY_META[item.urgency].badgeClass
                      )}
                    >
                      {COMPLAINT_URGENCY_META[item.urgency].label}
                    </span>
                  </div>

                  {item.official_response && (
                    <div className="mt-2.5 rounded-lg border border-emerald-100 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-900">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        Barangay Hall Response:
                      </span>{' '}
                      <span className="line-clamp-2">
                        {item.official_response}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatRelativeDate(item.created_at)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#3B82F6]">
                      View Ticket
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
