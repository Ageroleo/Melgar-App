'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  MessageSquareWarning,
  Search,
} from 'lucide-react';
import { updateComplaintStatusAction } from '@/app/actions/complaints';
import { ComplaintPhotosGallery } from '@/components/complaints/complaint-photos-gallery';
import {
  BARANGAY_SITIOS,
  COMPLAINT_CATEGORY_META,
  COMPLAINT_STATUS_META,
  COMPLAINT_URGENCY_META,
} from '@/lib/constants/barangay';
import type {
  BarangayComplaintWithResident,
  ComplaintStatus,
  Sitio,
} from '@/types/database';
import { cn, formatFullDateTime, formatRelativeDate } from '@/lib/utils';

type StatusTab = 'all' | ComplaintStatus;

interface AdminComplaintsDeskProps {
  initialComplaints: BarangayComplaintWithResident[];
  lockedSitio?: Sitio | null;
  isConfigured: boolean;
}

const STATUS_TABS: Array<{ key: StatusTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'dismissed', label: 'Closed' },
];

export function AdminComplaintsDesk({
  initialComplaints,
  lockedSitio = null,
  isConfigured,
}: AdminComplaintsDeskProps) {
  const [complaints, setComplaints] =
    useState<BarangayComplaintWithResident[]>(initialComplaints);
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [sitioFilter, setSitioFilter] = useState<'all' | Sitio>(
    lockedSitio ?? 'all'
  );
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialComplaints[0]?.id ?? null
  );
  const [draftStatus, setDraftStatus] = useState<ComplaintStatus>(
    initialComplaints[0]?.status ?? 'acknowledged'
  );
  const [draftResponse, setDraftResponse] = useState<string>(
    initialComplaints[0]?.official_response ?? ''
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (lockedSitio && c.location_sitio !== lockedSitio) return false;
      if (!lockedSitio && sitioFilter !== 'all' && c.location_sitio !== sitioFilter) {
        return false;
      }
      if (statusTab !== 'all' && c.status !== statusTab) return false;
      if (!q) return true;
      return (
        c.ticket_number.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.location_sitio.toLowerCase().includes(q) ||
        (c.resident?.full_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [complaints, lockedSitio, sitioFilter, statusTab, search]);

  const selectedComplaint =
    filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null;

  function selectItem(item: BarangayComplaintWithResident) {
    setSelectedId(item.id);
    setDraftStatus(
      item.status === 'submitted' ? 'acknowledged' : item.status
    );
    setDraftResponse(item.official_response ?? '');
    setFeedback(null);
  }

  function handleSaveAction(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedComplaint) return;

    if (!isConfigured) {
      const nowIso = new Date().toISOString();
      setComplaints((prev) =>
        prev.map((item) =>
          item.id === selectedComplaint.id
            ? {
                ...item,
                status: draftStatus,
                official_response: draftResponse.trim() || null,
                resolved_at: draftStatus === 'resolved' ? nowIso : null,
                updated_at: nowIso,
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message: `Preview updated: ${selectedComplaint.ticket_number} marked ${COMPLAINT_STATUS_META[draftStatus].label}.`,
      });
      return;
    }

    startTransition(async () => {
      const res = await updateComplaintStatusAction({
        complaintId: selectedComplaint.id,
        status: draftStatus,
        officialResponse: draftResponse,
      });

      if (res.error) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }

      if (res.updated) {
        setComplaints((prev) =>
          prev.map((item) =>
            item.id === selectedComplaint.id
              ? {
                  ...item,
                  status: res.updated!.status,
                  official_response: res.updated!.official_response,
                  handled_by: res.updated!.handled_by,
                  resolved_at: res.updated!.resolved_at,
                  updated_at: res.updated!.updated_at,
                }
              : item
          )
        );
      }

      setFeedback({
        type: 'success',
        message: `Updated ${selectedComplaint.ticket_number} to ${COMPLAINT_STATUS_META[draftStatus].label}.`,
      });
    });
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusTab(tab.key)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                statusTab === tab.key
                  ? 'bg-[#3B82F6] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!lockedSitio && (
            <select
              aria-label="Filter complaints by Sitio"
              value={sitioFilter}
              onChange={(e) => setSitioFilter(e.target.value as 'all' | Sitio)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="all">All 7 Sitios</option>
              {BARANGAY_SITIOS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          <search className="relative w-full sm:w-56">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              aria-label="Search complaints by ticket number or subject"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, subject..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none"
            />
          </search>
        </div>
      </div>

      {/* Two-Pane Queue & Response Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center">
              <MessageSquareWarning className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                No matching complaints
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing filters or selecting another Sitio.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const active = selectedComplaint?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectItem(item)}
                  className={cn(
                    'w-full rounded-xl border p-4 text-left transition-all',
                    active
                      ? 'border-[#3B82F6] bg-[#EFF6FF] shadow-xs ring-2 ring-[#DBEAFE]'
                      : 'border-slate-200/90 bg-white hover:border-[#BFDBFE]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                      {item.ticket_number}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs font-semibold',
                        COMPLAINT_STATUS_META[item.status].badgeClass
                      )}
                    >
                      {COMPLAINT_STATUS_META[item.status].shortLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-1 text-sm font-bold text-[#0F172A]">
                    {item.subject}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.resident?.full_name ?? 'Resident'} &middot;{' '}
                    {item.location_sitio} &middot;{' '}
                    {formatRelativeDate(item.created_at)}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {selectedComplaint ? (
            <div className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <div className="border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                    {selectedComplaint.ticket_number}
                  </span>
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                      COMPLAINT_STATUS_META[selectedComplaint.status].badgeClass
                    )}
                  >
                    {COMPLAINT_STATUS_META[selectedComplaint.status].label}
                  </span>
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                      COMPLAINT_URGENCY_META[selectedComplaint.urgency]
                        .badgeClass
                    )}
                  >
                    {COMPLAINT_URGENCY_META[selectedComplaint.urgency].label}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-[#0F172A]">
                  {selectedComplaint.subject}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {COMPLAINT_CATEGORY_META[selectedComplaint.category].label}{' '}
                  &middot; Submitted by{' '}
                  <strong className="text-[#0F172A]">
                    {selectedComplaint.resident?.full_name ?? 'Resident'}
                  </strong>
                  {selectedComplaint.resident?.contact_number
                    ? ` (${selectedComplaint.resident.contact_number})`
                    : ''}{' '}
                  on {formatFullDateTime(selectedComplaint.created_at)}
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <MapPin className="h-4 w-4 text-[#3B82F6]" />
                <strong className="text-[#0F172A]">
                  {selectedComplaint.location_sitio}
                </strong>
                {selectedComplaint.specific_location
                  ? ` — ${selectedComplaint.specific_location}`
                  : ''}
              </div>

              <div className="rounded-xl bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#0F172A]">
                {selectedComplaint.description}
              </div>

              <ComplaintPhotosGallery
                complaintId={selectedComplaint.id}
                photoCount={(selectedComplaint.photo_urls ?? []).length}
                isLive={isConfigured}
              />

              <form
                onSubmit={handleSaveAction}
                className="space-y-3 border-t border-slate-100 pt-4"
              >
                <div>
                  <label
                    htmlFor="admin-complaint-status"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Update Status
                  </label>
                  <select
                    id="admin-complaint-status"
                    value={draftStatus}
                    onChange={(e) =>
                      setDraftStatus(e.target.value as ComplaintStatus)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="acknowledged">Acknowledged by Hall</option>
                    <option value="in_progress">Action In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Closed / Referred</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-complaint-response"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Official Barangay Hall Response (Visible to Resident)
                  </label>
                  <textarea
                    id="admin-complaint-response"
                    rows={3}
                    value={draftResponse}
                    onChange={(e) => setDraftResponse(e.target.value)}
                    placeholder="Enter action taken, dispatch team assigned, or resolution notes..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-65"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MessageSquare className="h-3.5 w-3.5" />
                    )}
                    Save Official Response
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Select a complaint ticket on the left to review and respond.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
