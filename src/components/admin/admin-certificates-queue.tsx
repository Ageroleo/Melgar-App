'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  FileSearch,
  Loader2,
  MapPin,
  Phone,
  Printer,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { updateCertificateStatusAction } from '@/app/actions/certificates';
import { AttachmentPreview } from '@/components/certificates/attachment-preview';
import { CertificateStatusBadge } from '@/components/certificates/status-badge';
import { CertificatePrintPreviewModal } from '@/components/admin/certificate-print-preview-modal';
import { ModalDialog } from '@/components/ui/modal-dialog';
import {
  CERTIFICATE_TYPE_META,
  PICKUP_PREFERENCE_META,
} from '@/lib/constants/barangay';
import {
  parseBusinessDetails,
  type CertificateRequestWithResident,
  type CertificateStatus,
} from '@/types/database';
import {
  cn,
  formatFullDateTime,
  formatPeso,
  formatRelativeDate,
} from '@/lib/utils';

type FilterTab = 'all' | CertificateStatus;

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup' },
  { key: 'released', label: 'Released' },
  { key: 'rejected', label: 'Rejected' },
];

interface AdminCertificatesQueueProps {
  initialRequests: CertificateRequestWithResident[];
  isLive: boolean;
}

export function AdminCertificatesQueue({
  initialRequests,
  isLive,
}: AdminCertificatesQueueProps) {
  const [requests, setRequests] =
    useState<CertificateRequestWithResident[]>(initialRequests);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [remarksInput, setRemarksInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const selectedRequest = useMemo(
    () => requests.find((item) => item.id === selectedId) ?? null,
    [requests, selectedId]
  );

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

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (activeTab !== 'all' && req.status !== activeTab) return false;
      if (!q) return true;

      const residentName = req.resident?.full_name?.toLowerCase() ?? '';
      const sitio = req.resident?.sitio?.toLowerCase() ?? '';
      const certLabel =
        CERTIFICATE_TYPE_META[req.certificate_type].label.toLowerCase();

      return (
        req.reference_code.toLowerCase().includes(q) ||
        residentName.includes(q) ||
        sitio.includes(q) ||
        certLabel.includes(q)
      );
    });
  }, [requests, activeTab, searchQuery]);

  function openDrawer(req: CertificateRequestWithResident) {
    setSelectedId(req.id);
    setRemarksInput(req.remarks ?? '');
    setActionError(null);
    setActionSuccess(null);
  }

  function closeDrawer() {
    setSelectedId(null);
    setActionError(null);
    setActionSuccess(null);
  }

  function handleStatusTransition(nextStatus: CertificateStatus) {
    if (!selectedRequest) return;
    setActionError(null);
    setActionSuccess(null);

    const trimmedRemarks = remarksInput.trim();
    if (nextStatus === 'rejected' && trimmedRemarks.length < 5) {
      setActionError(
        'Please enter a clear rejection reason in Remarks (at least 5 characters) before rejecting.'
      );
      return;
    }

    // Local preview simulation when .env.local is not connected yet
    if (!isLive) {
      const nowIso = new Date().toISOString();
      setRequests((prev) =>
        prev.map((item) =>
          item.id === selectedRequest.id
            ? {
                ...item,
                status: nextStatus,
                remarks: trimmedRemarks || item.remarks,
                released_at: nextStatus === 'released' ? nowIso : null,
                updated_at: nowIso,
              }
            : item
        )
      );
      setActionSuccess(
        `Preview updated to "${nextStatus.replaceAll('_', ' ')}". Connect Supabase to persist changes.`
      );
      return;
    }

    startTransition(async () => {
      const result = await updateCertificateStatusAction({
        requestId: selectedRequest.id,
        status: nextStatus,
        remarks: trimmedRemarks,
      });

      if (result.error || !result.request) {
        setActionError(result.error || 'Failed to update status.');
        return;
      }

      const updated = result.request;
      setRequests((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                status: updated.status,
                remarks: updated.remarks,
                released_at: updated.released_at,
                updated_at: updated.updated_at,
              }
            : item
        )
      );
      setActionSuccess(
        `Status updated to ${updated.status.replaceAll('_', ' ')}.`
      );
    });
  }

  const selectedBusiness = selectedRequest
    ? parseBusinessDetails(selectedRequest.business_details)
    : null;

  return (
    <>
      <div className={cn('space-y-5', printPreviewOpen && 'no-print')}>
        {/* Summary Counter Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-4">
            <p className="text-xs font-semibold text-amber-800">
              Pending Review
            </p>
            <p className="mt-1 text-2xl font-extrabold text-amber-900 tabular-nums">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/80 p-4">
            <p className="text-xs font-semibold text-[#1D4ED8]">Under Review</p>
            <p className="mt-1 text-2xl font-extrabold text-[#1E3A8A] tabular-nums">
              {counts.under_review}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/60 p-4">
            <p className="text-xs font-semibold text-emerald-700">
              Ready for Pickup
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-900 tabular-nums">
              {counts.ready_for_pickup}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Released</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F172A] tabular-nums">
              {counts.released}
            </p>
          </div>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs space-y-4 sm:p-5">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {FILTER_TABS.map((tab) => {
                const active = activeTab === tab.key;
                const isPendingBadge = tab.key === 'pending' && counts.pending > 0;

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
                        'rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums',
                        active
                          ? 'bg-white/25 text-white'
                          : isPendingBadge
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {counts[tab.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <search className="relative w-full xl:w-72">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                aria-label="Search certificate requests by reference code or resident name"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search BRGY-2026-... or resident name"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </search>
          </div>

          {/* Queue Rows */}
          {filteredRequests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">
                {requests.length === 0
                  ? 'No certificate requests filed yet'
                  : 'No certificate requests match your filter'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {requests.length === 0
                  ? 'New resident certificate requests will appear here as soon as they are submitted.'
                  : 'Try switching status tabs or clearing your search query.'}
              </p>
              {requests.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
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
              {filteredRequests.map((req) => {
                const typeMeta = CERTIFICATE_TYPE_META[req.certificate_type];
                const residentName =
                  req.resident?.full_name || 'Unknown Resident';
                const residentSitio = req.resident?.sitio || 'Balunbon';

                return (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 py-3.5 transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-lg"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                          {req.reference_code}
                        </span>
                        <CertificateStatusBadge status={req.status} />
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                          {formatPeso(req.fee_amount)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="text-sm font-bold text-[#0F172A]">
                          {residentName}
                        </p>
                        {req.resident?.is_verified && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            Verified
                          </span>
                        )}
                        <span className="text-slate-500" aria-hidden="true">
                          &bull;
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {residentSitio}
                        </span>
                      </div>

                      <p className="truncate text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {typeMeta.shortLabel}
                        </span>{' '}
                        &mdash; {req.purpose}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {formatRelativeDate(req.created_at)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDrawer(req)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#DBEAFE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#BFDBFE]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect &amp; Act
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Inspection & Action Slide-Over Drawer */}
      <ModalDialog
        open={Boolean(selectedRequest)}
        onClose={closeDrawer}
        placement="drawer"
        ariaLabel="Inspect Certificate Request"
        dialogClassName={cn(printPreviewOpen && 'no-print')}
      >
        {selectedRequest && (
          <>
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-extrabold text-[#1D4ED8]">
                    {selectedRequest.reference_code}
                  </span>
                  <CertificateStatusBadge status={selectedRequest.status} />
                </div>
                <p className="mt-0.5 text-sm font-bold text-[#0F172A]">
                  {CERTIFICATE_TYPE_META[selectedRequest.certificate_type].label}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close inspection drawer"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* Resident RBI Profile */}
              <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <UserCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Resident Profile (RBI)
                  </p>
                  {selectedRequest.resident?.is_verified ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <BadgeCheck className="h-3 w-3" />
                      Verified RBI
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      <Clock className="h-3 w-3" />
                      Unverified Profile
                    </span>
                  )}
                </div>

                <p className="text-base font-bold text-[#0F172A]">
                  {selectedRequest.resident?.full_name || 'Barangay Resident'}
                </p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                    {selectedRequest.resident?.sitio || 'Balunbon'}
                    {selectedRequest.resident?.address
                      ? ` · ${selectedRequest.resident.address}`
                      : ''}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#3B82F6]" />
                    {selectedRequest.resident?.contact_number || 'No contact #'}
                  </span>
                </div>
              </div>

              {/* Request Details */}
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200/80 p-3">
                  <dt className="text-slate-500">Estimated Fee</dt>
                  <dd className="mt-0.5 text-sm font-bold text-[#0F172A]">
                    {formatPeso(selectedRequest.fee_amount)}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200/80 p-3">
                  <dt className="text-slate-500">Pickup Preference</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {
                      PICKUP_PREFERENCE_META[selectedRequest.pickup_preference]
                        .label
                    }
                  </dd>
                </div>
                <div className="col-span-2 rounded-xl border border-slate-200/80 p-3">
                  <dt className="text-slate-500">Stated Purpose</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A]">
                    {selectedRequest.purpose}
                  </dd>
                </div>
                <div className="col-span-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>Filed: {formatFullDateTime(selectedRequest.created_at)}</span>
                  {selectedRequest.released_at && (
                    <span className="font-semibold text-sky-700">
                      Released: {formatFullDateTime(selectedRequest.released_at)}
                    </span>
                  )}
                </div>
              </dl>

              {/* Business Clearance Details */}
              {selectedBusiness && (
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/65 p-4 space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                    <Briefcase className="h-3.5 w-3.5" />
                    Business Clearance Details
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                    <p>
                      <span className="text-slate-500">Business Name: </span>
                      <strong className="text-[#0F172A]">
                        {selectedBusiness.business_name}
                      </strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Type: </span>
                      <strong className="text-[#0F172A]">
                        {selectedBusiness.business_type}
                      </strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Location: </span>
                      <strong className="text-[#0F172A]">
                        {selectedBusiness.business_sitio}
                      </strong>
                    </p>
                  </div>
                </div>
              )}

              {/* Signed-URL Attachment Preview */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Supporting ID / Attachment
                </p>
                <AttachmentPreview
                  key={selectedRequest.id}
                  requestId={selectedRequest.id}
                  hasAttachment={Boolean(selectedRequest.attachment_url)}
                />
              </div>

              {/* Staff Remarks / Pickup Note */}
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="staff-remarks"
                    className="text-xs font-bold uppercase tracking-wider text-slate-500"
                  >
                    Staff Remarks / Pickup Note
                  </label>
                  <span className="text-xs text-slate-500">
                    Required when rejecting
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRemarksInput(
                        'Ready at Barangay Hall Window 1. Please bring 1 valid ID.'
                      )
                    }
                    className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]"
                  >
                    + Window 1 Pickup Note
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRemarksInput(
                        'Incomplete Sitio address or blurry valid ID. Please re-submit with a clearer photo.'
                      )
                    }
                    className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    + Blurry ID Rejection Note
                  </button>
                </div>

                <textarea
                  id="staff-remarks"
                  rows={3}
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder="Enter optional pickup instructions or required reason for rejection..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                />
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{actionError}</span>
                </div>
              )}

              {actionSuccess && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Workflow Actions
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatusTransition('under_review')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] disabled:opacity-60"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileSearch className="h-3.5 w-3.5" />
                    )}
                    Move to Under Review
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatusTransition('ready_for_pickup')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:opacity-60"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <BadgeCheck className="h-3.5 w-3.5" />
                    )}
                    Approve &amp; Ready for Pickup
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatusTransition('released')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Mark as Released
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatusTransition('rejected')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Reject Request
                  </button>
                </div>
              </div>
            </div>

            {/* Drawer Footer: Printable Official Certificate Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5">
              <span className="text-xs text-slate-500">
                Print A4/Letter copy with embedded QR
              </span>
              <button
                type="button"
                onClick={() => setPrintPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors hover:border-[#3B82F6] hover:text-[#2563EB]"
              >
                <Printer className="h-3.5 w-3.5 text-[#3B82F6]" />
                Generate Print Preview
              </button>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Printable Official Certificate Modal */}
      {printPreviewOpen && selectedRequest && (
        <CertificatePrintPreviewModal
          request={selectedRequest}
          onClose={() => setPrintPreviewOpen(false)}
        />
      )}
    </>
  );
}
