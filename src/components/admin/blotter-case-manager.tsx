'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileOutput,
  FileText,
  Handshake,
  Loader2,
  MapPin,
  Phone,
  Printer,
  Scale,
  User,
  UserCheck,
} from 'lucide-react';
import {
  resolveBlotterCaseAction,
  scheduleBlotterHearingAction,
} from '@/app/actions/blotter';
import { BlotterStatusBadge } from '@/components/blotter/blotter-status-badge';
import { EvidenceGallery } from '@/components/blotter/evidence-gallery';
import { MediationTimeline } from '@/components/blotter/mediation-timeline';
import { SummonsPrintPreviewModal } from '@/components/admin/summons-print-preview-modal';
import {
  DEFAULT_HEARING_VENUE,
  HEARING_NUMBER_LABELS,
} from '@/lib/constants/barangay';
import type {
  BlotterHearing,
  BlotterReportWithDetails,
} from '@/types/database';
import { cn, formatFullDateTime } from '@/lib/utils';

interface BlotterCaseManagerProps {
  initialCase: BlotterReportWithDetails;
  initialHearings: BlotterHearing[];
  isLive: boolean;
}

function getNextHearingNumber(hearings: BlotterHearing[]): 1 | 2 | 3 {
  const taken = new Set(hearings.map((h) => h.hearing_number));
  if (!taken.has(1)) return 1;
  if (!taken.has(2)) return 2;
  return 3;
}

function getDefaultScheduleInput(): string {
  const date = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  date.setHours(9, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function BlotterCaseManager({
  initialCase,
  initialHearings,
  isLive,
}: BlotterCaseManagerProps) {
  const [caseRecord, setCaseRecord] =
    useState<BlotterReportWithDetails>(initialCase);
  const [hearings, setHearings] = useState<BlotterHearing[]>(initialHearings);

  // Schedule Mediation Form State
  const [hearingNumber, setHearingNumber] = useState<1 | 2 | 3>(() =>
    getNextHearingNumber(initialHearings)
  );
  const [scheduledAt, setScheduledAt] = useState<string>(() =>
    getDefaultScheduleInput()
  );
  const [venue, setVenue] = useState<string>(DEFAULT_HEARING_VENUE);
  const [luponMembers, setLuponMembers] = useState<string>(
    'Punong Barangay, Lupon Secretary, Assigned Sitio Lupon Member'
  );
  const [summonsNotes, setSummonsNotes] = useState<string>('');
  const [hearingError, setHearingError] = useState<string | null>(null);
  const [hearingSuccess, setHearingSuccess] = useState<string | null>(null);

  // Resolution Form State
  const [resolutionMode, setResolutionMode] = useState<
    'settled' | 'cfa_issued'
  >('settled');
  const [resolutionSummary, setResolutionSummary] = useState<string>(
    initialCase.resolution_summary ?? ''
  );
  const [resolutionError, setResolutionError] = useState<string | null>(null);
  const [resolutionSuccess, setResolutionSuccess] = useState<string | null>(
    null
  );

  // Printable Summons Modal State
  const [printHearing, setPrintHearing] = useState<BlotterHearing | null>(null);

  const [isScheduling, startScheduleTransition] = useTransition();
  const [isResolving, startResolveTransition] = useTransition();

  const sortedHearings = useMemo(
    () => hearings.toSorted((a, b) => a.hearing_number - b.hearing_number),
    [hearings]
  );

  const isClosed =
    caseRecord.status === 'settled' || caseRecord.status === 'cfa_issued';

  function handleScheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setHearingError(null);
    setHearingSuccess(null);

    if (!scheduledAt) {
      setHearingError('Please choose a mediation date and time.');
      return;
    }
    if (luponMembers.trim().length < 2) {
      setHearingError('Please list the assigned Lupon panel member(s).');
      return;
    }

    if (!isLive) {
      const iso = new Date(scheduledAt).toISOString();
      const simulated: BlotterHearing = {
        id: `preview-hearing-${hearingNumber}`,
        blotter_id: caseRecord.id,
        hearing_number: hearingNumber,
        scheduled_at: iso,
        venue: venue.trim() || DEFAULT_HEARING_VENUE,
        lupon_members: luponMembers.trim(),
        summons_notes: summonsNotes.trim() || null,
        created_by: 'preview-official',
        created_at: new Date().toISOString(),
      };

      const nextList = [
        ...hearings.filter((h) => h.hearing_number !== hearingNumber),
        simulated,
      ];
      setHearings(nextList);
      setCaseRecord((prev) => ({
        ...prev,
        status: 'mediation_scheduled',
        mediation_schedule: iso,
      }));
      setHearingNumber(getNextHearingNumber(nextList));
      setSummonsNotes('');
      setHearingSuccess(
        `Preview: ${HEARING_NUMBER_LABELS[hearingNumber]} scheduled. Connect Supabase to persist.`
      );
      return;
    }

    startScheduleTransition(async () => {
      const result = await scheduleBlotterHearingAction({
        blotterId: caseRecord.id,
        hearingNumber,
        scheduledAt: new Date(scheduledAt).toISOString(),
        venue,
        luponMembers,
        summonsNotes,
      });

      if (result.error || !result.hearing) {
        setHearingError(result.error || 'Unable to schedule hearing.');
        return;
      }

      const saved = result.hearing;
      const nextList = [
        ...hearings.filter((h) => h.hearing_number !== saved.hearing_number),
        saved,
      ];
      setHearings(nextList);
      setCaseRecord((prev) => ({
        ...prev,
        status: result.parentStatus ?? 'mediation_scheduled',
        mediation_schedule: result.mediationSchedule ?? saved.scheduled_at,
      }));
      setHearingNumber(getNextHearingNumber(nextList));
      setSummonsNotes('');
      setHearingSuccess(
        `${HEARING_NUMBER_LABELS[saved.hearing_number]} scheduled and case status updated to Mediation Scheduled.`
      );
    });
  }

  function handleResolveSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResolutionError(null);
    setResolutionSuccess(null);

    if (resolutionSummary.trim().length < 10) {
      setResolutionError(
        'Please enter at least 10 characters documenting the settlement terms or CFA justification.'
      );
      return;
    }

    if (!isLive) {
      const nowIso = new Date().toISOString();
      setCaseRecord((prev) => ({
        ...prev,
        status: resolutionMode,
        resolution_summary: resolutionSummary.trim(),
        settled_at: resolutionMode === 'settled' ? nowIso : null,
        updated_at: nowIso,
      }));
      setResolutionSuccess(
        resolutionMode === 'settled'
          ? 'Preview: Amicable Settlement recorded.'
          : 'Preview: Certificate to File Action (CFA) issued.'
      );
      return;
    }

    startResolveTransition(async () => {
      const result = await resolveBlotterCaseAction({
        blotterId: caseRecord.id,
        status: resolutionMode,
        resolutionSummary,
      });

      if (result.error || !result.caseRecord) {
        setResolutionError(result.error || 'Could not resolve case.');
        return;
      }

      const updated = result.caseRecord;
      setCaseRecord((prev) => ({
        ...prev,
        status: updated.status,
        resolution_summary: updated.resolution_summary,
        settled_at: updated.settled_at,
        updated_at: updated.updated_at,
      }));
      setResolutionSuccess(
        updated.status === 'settled'
          ? 'Amicable Settlement officially recorded.'
          : 'Certificate to File Action (CFA) officially recorded.'
      );
    });
  }

  const latestHearing = sortedHearings[sortedHearings.length - 1] ?? null;

  return (
    <>
      <div
        className={cn(
          'grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start',
          Boolean(printHearing) && 'no-print'
        )}
      >
        {/* Left Column: Case Investigation File, Evidence & Mediation Timeline */}
        <div className="space-y-6">
          {/* Case Header Summary */}
          <section className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-1 font-mono text-sm font-extrabold text-[#1D4ED8]">
                    {caseRecord.case_number}
                  </span>
                  <BlotterStatusBadge status={caseRecord.status} size="md" />
                </div>
                <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
                  {caseRecord.incident_type}
                </h1>
              </div>

              {latestHearing && (
                <button
                  type="button"
                  onClick={() => setPrintHearing(latestHearing)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#3B82F6]" />
                  Print Latest Summons
                </button>
              )}
            </div>

            {/* Complainant & Respondent Comparison Cards */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/85 bg-[#F8FAFC] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <UserCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Complainant
                  </span>
                  {caseRecord.complainant?.is_verified && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      <BadgeCheck className="h-3 w-3" />
                      RBI Verified
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-[#0F172A]">
                  {caseRecord.complainant?.full_name || 'Barangay Resident'}
                </p>
                <div className="space-y-0.5 text-xs text-slate-600">
                  <p className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#3B82F6]" />
                    {caseRecord.complainant?.sitio || 'Balunbon'}
                    {caseRecord.complainant?.address
                      ? ` · ${caseRecord.complainant.address}`
                      : ''}
                  </p>
                  <p className="flex items-center gap-1">
                    <Phone className="h-3 w-3 text-[#3B82F6]" />
                    {caseRecord.complainant?.contact_number || 'No contact #'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/85 bg-[#F8FAFC] p-4 space-y-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <User className="h-3.5 w-3.5 text-slate-500" />
                  Respondent
                </span>
                <p className="text-sm font-bold text-[#0F172A]">
                  {caseRecord.respondent_name}
                </p>
                <p className="inline-flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3 w-3 text-slate-500" />
                  {caseRecord.respondent_sitio || 'Sitio unspecified'}
                </p>
              </div>
            </div>

            {/* Incident Facts & Narrative */}
            <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2 text-slate-600">
                  <Calendar className="h-4 w-4 text-[#3B82F6]" />
                  <span>
                    Incident:{' '}
                    <strong className="text-[#0F172A]">
                      {formatFullDateTime(caseRecord.incident_date)}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin className="h-4 w-4 text-[#3B82F6]" />
                  <span>
                    Location:{' '}
                    <strong className="text-[#0F172A]">
                      {caseRecord.location_sitio}
                      {caseRecord.location_landmark
                        ? ` (${caseRecord.location_landmark})`
                        : ''}
                    </strong>
                  </span>
                </div>
              </div>

              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <FileText className="h-3.5 w-3.5" />
                  Complainant Narrative Statement
                </p>
                <p className="mt-2 whitespace-pre-line rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-sm leading-relaxed text-slate-700">
                  {caseRecord.narrative}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Confidential Evidence Gallery
                </p>
                <EvidenceGallery
                  blotterId={caseRecord.id}
                  evidenceCount={caseRecord.evidence_urls?.length ?? 0}
                />
              </div>
            </div>
          </section>

          {/* Mediation Timeline with Per-Hearing Summons Print Trigger */}
          <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
            <MediationTimeline
              hearings={sortedHearings}
              onPrintSummons={(hearing) => setPrintHearing(hearing)}
            />
          </section>
        </div>

        {/* Right Column: Schedule Mediation Form & Case Resolution Controls */}
        <div className="space-y-6">
          {/* Schedule Lupon Mediation Form */}
          <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
                <CalendarPlus className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Schedule Lupon Mediation
                </h2>
                <p className="text-xs text-slate-500">
                  Automatically updates case status to Mediation Scheduled.
                </p>
              </div>
            </div>

            {isClosed ? (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                This case is closed ({caseRecord.status.replaceAll('_', ' ')}).
                New mediation hearings cannot be scheduled on resolved cases.
              </div>
            ) : (
              <form onSubmit={handleScheduleSubmit} className="mt-4 space-y-4">
                {hearingError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{hearingError}</span>
                  </div>
                )}

                {hearingSuccess && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{hearingSuccess}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="hearing_number"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Hearing / Summons Stage
                  </label>
                  <select
                    id="hearing_number"
                    value={hearingNumber}
                    onChange={(e) =>
                      setHearingNumber(Number(e.target.value) as 1 | 2 | 3)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  >
                    <option value={1}>{HEARING_NUMBER_LABELS[1]}</option>
                    <option value={2}>{HEARING_NUMBER_LABELS[2]}</option>
                    <option value={3}>{HEARING_NUMBER_LABELS[3]}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="scheduled_at"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Hearing Date &amp; Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="scheduled_at"
                    type="datetime-local"
                    required
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="venue"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Mediation Venue
                  </label>
                  <input
                    id="venue"
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder={DEFAULT_HEARING_VENUE}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="lupon_members"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Assigned Lupon Members{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="lupon_members"
                    type="text"
                    required
                    value={luponMembers}
                    onChange={(e) => setLuponMembers(e.target.value)}
                    placeholder="e.g., Punong Barangay Nancy Naval, Kag. Ramos"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="summons_notes"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Summons Notes / Instructions
                  </label>
                  <textarea
                    id="summons_notes"
                    rows={3}
                    value={summonsNotes}
                    onChange={(e) => setSummonsNotes(e.target.value)}
                    placeholder="Optional instructions (e.g., bring valid IDs, receipts, or witnesses)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isScheduling}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:opacity-60"
                >
                  {isScheduling ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scheduling Summons...
                    </>
                  ) : (
                    <>
                      <CalendarPlus className="h-4 w-4" />
                      Save Hearing &amp; Issue Summons
                    </>
                  )}
                </button>
              </form>
            )}
          </section>

          {/* Case Resolution Controls */}
          <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Scale className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Case Resolution Controls
                </h2>
                <p className="text-xs text-slate-500">
                  Record an Amicable Settlement or issue a CFA referral.
                </p>
              </div>
            </div>

            {caseRecord.resolution_summary && isClosed && (
              <div
                className={cn(
                  'rounded-xl border p-3.5 text-xs',
                  caseRecord.status === 'settled'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : 'border-rose-200 bg-rose-50 text-rose-950'
                )}
              >
                <p className="font-bold">
                  {caseRecord.status === 'settled'
                    ? 'Recorded Amicable Settlement'
                    : 'Issued Certificate to File Action (CFA)'}
                </p>
                <p className="mt-1 leading-relaxed">
                  {caseRecord.resolution_summary}
                </p>
                {caseRecord.settled_at && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold">
                    <Clock className="h-3 w-3" />
                    Settled {formatFullDateTime(caseRecord.settled_at)}
                  </p>
                )}
              </div>
            )}

            <form onSubmit={handleResolveSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setResolutionMode('settled')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors',
                    resolutionMode === 'settled'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300'
                  )}
                >
                  <Handshake className="h-4 w-4" />
                  Amicable Settlement
                </button>
                <button
                  type="button"
                  onClick={() => setResolutionMode('cfa_issued')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors',
                    resolutionMode === 'cfa_issued'
                      ? 'border-rose-600 bg-rose-50 text-rose-800 ring-2 ring-rose-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300'
                  )}
                >
                  <FileOutput className="h-4 w-4" />
                  Issue CFA
                </button>
              </div>

              <div>
                <label
                  htmlFor="resolution_summary"
                  className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                >
                  {resolutionMode === 'settled'
                    ? 'Amicable Settlement Terms & Summary *'
                    : 'Certificate to File Action (CFA) Official Remarks *'}
                </label>
                <textarea
                  id="resolution_summary"
                  rows={4}
                  required
                  minLength={10}
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  placeholder={
                    resolutionMode === 'settled'
                      ? 'Summarize the signed mutual agreement, obligations, and compliance deadline...'
                      : 'State reason for CFA issuance (e.g., no settlement reached after 3 hearings or respondent failed to appear)...'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                />
              </div>

              {resolutionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{resolutionError}</span>
                </div>
              )}

              {resolutionSuccess && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{resolutionSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isResolving}
                className={cn(
                  'inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors disabled:opacity-60',
                  resolutionMode === 'settled'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                )}
              >
                {isResolving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Recording Resolution...
                  </>
                ) : resolutionMode === 'settled' ? (
                  <>
                    <Handshake className="h-4 w-4" />
                    Record Amicable Settlement
                  </>
                ) : (
                  <>
                    <FileOutput className="h-4 w-4" />
                    Issue Certificate to File Action (CFA)
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Printable Katarungang Pambarangay Summons Notice Modal */}
      {printHearing && (
        <SummonsPrintPreviewModal
          caseRecord={caseRecord}
          hearing={printHearing}
          onClose={() => setPrintHearing(null)}
        />
      )}
    </>
  );
}
