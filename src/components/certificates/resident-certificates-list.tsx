'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  FilePlus2,
  QrCode,
  ReceiptText,
  Search,
} from 'lucide-react';
import {
  CertificateProgressStepper,
  CertificateStatusBadge,
} from '@/components/certificates/status-badge';
import {
  CERTIFICATE_STATUS_META,
  CERTIFICATE_TYPE_META,
} from '@/lib/constants/barangay';
import type {
  CertificateRequest,
  CertificateStatus,
} from '@/types/database';
import { cn, formatPeso, formatRelativeDate } from '@/lib/utils';

type FilterTab = 'all' | CertificateStatus;

const STATUS_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup' },
  { key: 'released', label: 'Released' },
  { key: 'rejected', label: 'Rejected' },
];

interface ResidentCertificatesListProps {
  requests: CertificateRequest[];
  isDemoData?: boolean;
}

export function ResidentCertificatesList({
  requests,
  isDemoData = false,
}: ResidentCertificatesListProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const filteredRequests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((req) => {
      const matchesStatus = activeTab === 'all' || req.status === activeTab;
      if (!matchesStatus) return false;
      if (!q) return true;
      const typeLabel =
        CERTIFICATE_TYPE_META[req.certificate_type].label.toLowerCase();
      return (
        req.reference_code.toLowerCase().includes(q) ||
        req.purpose.toLowerCase().includes(q) ||
        typeLabel.includes(q)
      );
    });
  }, [requests, activeTab, query]);

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      all: requests.length,
      pending: 0,
      under_review: 0,
      ready_for_pickup: 0,
      released: 0,
      rejected: 0,
    };
    for (const r of requests) {
      map[r.status] += 1;
    }
    return map;
  }, [requests]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
            My Certificate Requests
          </h2>
          {isDemoData && (
            <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
              Sample Preview
            </span>
          )}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search BRGY-2026-... or purpose"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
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
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-500'
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#3B82F6]">
            <ReceiptText className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-[#0F172A]">
            {requests.length === 0
              ? 'You have not filed any certificate requests yet'
              : 'No requests match your current filter'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {requests.length === 0
              ? 'File online to get a digital QR Claim Stub and skip manual paperwork.'
              : 'Try clearing your search or switching back to the All tab.'}
          </p>
          {requests.length === 0 && (
            <Link
              href="/certificates/new"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]"
            >
              <FilePlus2 className="h-4 w-4" />
              Request Your First Certificate
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredRequests.map((req) => {
            const typeMeta = CERTIFICATE_TYPE_META[req.certificate_type];
            const statusMeta = CERTIFICATE_STATUS_META[req.status];

            return (
              <article
                key={req.id}
                className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs transition-all duration-150 hover:border-[#93C5FD] hover:shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">
                        {req.reference_code}
                      </span>
                      <CertificateStatusBadge status={req.status} />
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                        {formatPeso(req.fee_amount)}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#0F172A]">
                      {typeMeta.label}
                    </h3>
                    <p className="text-xs text-slate-600">
                      Purpose: <span className="font-medium">{req.purpose}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {formatRelativeDate(req.created_at)}
                    </span>
                  </div>
                </div>

                {/* Step Progress Indicator */}
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <CertificateProgressStepper
                    status={req.status}
                    remarks={req.remarks}
                    compact
                  />
                </div>

                {/* Pickup Note + View Stub CTA */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <p className="text-xs text-slate-500">
                    {req.remarks && req.status !== 'rejected'
                      ? req.remarks
                      : statusMeta.description}
                  </p>

                  <Link
                    href={`/certificates/${req.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#3B82F6]" />
                    View QR Claim Stub
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
