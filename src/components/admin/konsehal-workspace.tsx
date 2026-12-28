'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPenLine,
  Flag,
  HeartHandshake,
  Loader2,
  MapPin,
  Megaphone,
  PhoneCall,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { updateKonsehalFieldNoteAction } from '@/app/actions/officials';
import { BlotterStatusBadge } from '@/components/blotter/blotter-status-badge';
import {
  ANNOUNCEMENT_CATEGORY_META,
  HOTLINE_CATEGORY_META,
} from '@/lib/constants/barangay';
import type {
  AnnouncementFeedItem,
  BlotterReportWithDetails,
  EmergencyHotlineRow,
  HouseholdWithMembers,
  Sitio,
} from '@/types/database';
import { cn, formatOfficialDate, formatRelativeDate } from '@/lib/utils';

interface KonsehalWorkspaceProps {
  assignedSitio: Sitio;
  initialCases: BlotterReportWithDetails[];
  emergencies: AnnouncementFeedItem[];
  vulnerableHouseholds: HouseholdWithMembers[];
  hotlines: EmergencyHotlineRow[];
  isConfigured: boolean;
}

export function KonsehalWorkspace({
  assignedSitio,
  initialCases,
  emergencies,
  vulnerableHouseholds,
  hotlines,
  isConfigured,
}: KonsehalWorkspaceProps) {
  const [cases, setCases] = useState<BlotterReportWithDetails[]>(initialCases);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(
    initialCases[0]?.id ?? null
  );
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const c of initialCases) {
      map[c.id] = c.konsehal_notes ?? '';
    }
    return map;
  });
  const [draftEndorsed, setDraftEndorsed] = useState<Record<string, boolean>>(
    () => {
      const map: Record<string, boolean> = {};
      for (const c of initialCases) {
        map[c.id] = Boolean(c.endorsed_to_kapitan);
      }
      return map;
    }
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSaveFieldNote(blotterId: string, caseNumber: string) {
    const notes = (draftNotes[blotterId] ?? '').trim();
    const endorsed = Boolean(draftEndorsed[blotterId]);

    if (!isConfigured) {
      setCases((prev) =>
        prev.map((item) =>
          item.id === blotterId
            ? {
                ...item,
                konsehal_notes: notes || null,
                endorsed_to_kapitan: endorsed,
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message: `Preview saved: Updated field note for ${caseNumber}${endorsed ? ' and endorsed to Kapitan/Lupon' : ''}.`,
      });
      return;
    }

    startTransition(async () => {
      const res = await updateKonsehalFieldNoteAction({
        blotterId,
        konsehalNotes: notes,
        endorsedToKapitan: endorsed,
      });

      if (res.error) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }

      setCases((prev) =>
        prev.map((item) =>
          item.id === blotterId
            ? {
                ...item,
                konsehal_notes: res.konsehalNotes ?? null,
                endorsed_to_kapitan: Boolean(res.endorsedToKapitan),
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message: endorsed
          ? `Field inspection note saved and ${caseNumber} endorsed to the Kapitan & Lupon Tagapamayapa.`
          : `Field inspection note saved for ${caseNumber}.`,
      });
    });
  }

  return (
    <div className="space-y-6">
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

      {/* Main 2-Column Sitio Governance Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* LEFT (2 cols): Sitio Complaints & Blotter Feed */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
                <Scale className="h-4 w-4 text-[#3B82F6]" />
                {assignedSitio} Complaints &amp; Blotter Feed
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Strictly filtered by Row-Level Security to incidents reported in{' '}
                <strong className="text-[#0F172A]">{assignedSitio}</strong>. Log
                field inspection notes or endorse urgent cases to the Kapitan.
              </p>
            </div>
            <span className="rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
              {cases.length} case{cases.length === 1 ? '' : 's'}
            </span>
          </div>

          {cases.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                All Clear in {assignedSitio}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No active blotter reports or neighborhood complaints are
                currently filed in {assignedSitio}.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {cases.map((item) => {
                const isExpanded = expandedCaseId === item.id;
                const notesValue = draftNotes[item.id] ?? '';
                const endorsedValue = Boolean(draftEndorsed[item.id]);

                return (
                  <article
                    key={item.id}
                    className={cn(
                      'overflow-hidden rounded-xl border bg-white shadow-xs transition-colors',
                      item.endorsed_to_kapitan
                        ? 'border-rose-200'
                        : 'border-slate-200/90'
                    )}
                  >
                    <div className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#0F172A]">
                            {item.case_number}
                          </span>
                          <BlotterStatusBadge status={item.status} />
                          {item.endorsed_to_kapitan && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                              <Flag className="h-3 w-3" />
                              Endorsed to Kapitan
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">
                          Filed {formatRelativeDate(item.created_at)}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-bold text-[#0F172A]">
                        {item.incident_type}
                      </h3>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span>
                          Complainant:{' '}
                          <strong className="text-[#0F172A]">
                            {item.complainant?.full_name ?? 'Resident'}
                          </strong>
                          {item.complainant?.contact_number
                            ? ` (${item.complainant.contact_number})`
                            : ''}
                        </span>
                        <span>
                          Respondent:{' '}
                          <strong className="text-[#0F172A]">
                            {item.respondent_name}
                          </strong>
                        </span>
                        <span>
                          Date:{' '}
                          <strong className="text-[#0F172A]">
                            {formatOfficialDate(item.incident_date)}
                          </strong>
                        </span>
                      </div>

                      {item.location_landmark && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                          {item.location_sitio} &mdash; {item.location_landmark}
                        </p>
                      )}

                      <p className="mt-2.5 rounded-xl bg-[#F8FAFC] p-3 text-xs leading-relaxed text-slate-700">
                        {item.narrative}
                      </p>

                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                          {item.konsehal_notes
                            ? 'Field inspection note recorded'
                            : 'No field inspection note yet'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCaseId(isExpanded ? null : item.id)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                        >
                          <ClipboardPenLine className="h-3.5 w-3.5" />
                          {isExpanded
                            ? 'Hide Field Note'
                            : 'Log Inspection / Endorse'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-[#F8FAFC] p-4 sm:p-5">
                        <label
                          htmlFor={`note-${item.id}`}
                          className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                        >
                          Konsehal Field Inspection Note ({assignedSitio})
                        </label>
                        <textarea
                          id={`note-${item.id}`}
                          rows={3}
                          value={notesValue}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Record ocular inspection findings, site verification, or initial neighbor dialogue..."
                          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                        />

                        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0F172A]">
                            <input
                              type="checkbox"
                              checked={endorsedValue}
                              onChange={(e) =>
                                setDraftEndorsed((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                            />
                            <span>
                              Endorse urgent case to Kapitan &amp; Lupon
                              Tagapamayapa
                            </span>
                          </label>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveFieldNote(item.id, item.case_number)
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-65"
                          >
                            {isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Save Note &amp; Update
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT (1 col): Sitio Emergency, Vulnerable RBI Households & One-Tap Dispatch */}
        <aside className="space-y-5">
          {/* Active Sitio Emergency Advisories */}
          <section className="rounded-xl border border-rose-200/80 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                {assignedSitio} Emergency Alerts
              </h2>
              <Link
                href="/admin/announcements"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6] hover:underline"
              >
                <Megaphone className="h-3 w-3" />
                Post Notice
              </Link>
            </div>

            {emergencies.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-500">
                No active emergency advisories for {assignedSitio}.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {emergencies.slice(0, 4).map((ann) => (
                  <div
                    key={ann.id}
                    className="rounded-xl border border-rose-100 bg-rose-50/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-xs font-semibold',
                          ANNOUNCEMENT_CATEGORY_META[ann.category].badgeClass
                        )}
                      >
                        {ann.target_sitio ?? 'All Sitios'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatRelativeDate(ann.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-[#0F172A]">
                      {ann.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {ann.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Vulnerable RBI Households in Assigned Sitio */}
          <section className="rounded-xl border border-[#DBEAFE] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                <HeartHandshake className="h-4 w-4 text-[#3B82F6]" />
                Priority Vulnerable Households
              </h2>
              <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-xs font-bold text-[#1D4ED8]">
                {vulnerableHouseholds.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Senior Citizen, PWD, Solo Parent &amp; Pregnant/Lactating
              households in {assignedSitio} for rapid storm evacuation &amp;
              ayuda outreach.
            </p>

            {vulnerableHouseholds.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-500">
                No vulnerable RBI households currently flagged in{' '}
                {assignedSitio}.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {vulnerableHouseholds.map((hh) => {
                  const members = hh.members ?? [];
                  const seniors = members.filter(
                    (m) => m.is_senior_citizen
                  ).length;
                  const pwds = members.filter((m) => m.is_pwd).length;
                  const pregnant = members.filter(
                    (m) => m.is_pregnant_lactating
                  ).length;
                  const solo = members.filter((m) => m.is_solo_parent).length;

                  return (
                    <div
                      key={hh.id}
                      className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#0F172A]">
                            {hh.head?.full_name ?? 'Household Head'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {hh.house_number_street}
                          </p>
                        </div>
                        {hh.head?.contact_number && (
                          <a
                            href={`tel:${hh.head.contact_number.replace(/[^+\d]/g, '')}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-[#1D4ED8] shadow-2xs ring-1 ring-slate-200 hover:bg-[#EFF6FF]"
                          >
                            <PhoneCall className="h-3 w-3" />
                            Call
                          </a>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {seniors > 0 && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            {seniors} Senior
                          </span>
                        )}
                        {pwds > 0 && (
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">
                            {pwds} PWD
                          </span>
                        )}
                        {pregnant > 0 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                            {pregnant} Pregnant/Lactating
                          </span>
                        )}
                        {solo > 0 && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                            {solo} Solo Parent
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* One-Tap Emergency Dispatch Hotlines */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              One-Tap Responder Dispatch
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Immediate Tanod, MDRRMO, PNP, BFP, and ORMECO contacts for field
              dispatch in {assignedSitio}.
            </p>

            <div className="mt-3 space-y-2">
              {hotlines.slice(0, 6).map((hotline) => (
                <div
                  key={hotline.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                      {hotline.agency_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {HOTLINE_CATEGORY_META[hotline.category].label}{' '}
                      &middot; {hotline.phone_number}
                    </p>
                  </div>
                  <a
                    href={`tel:${hotline.phone_number.replace(/[^+\d]/g, '')}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#3B82F6] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
                  >
                    <PhoneCall className="h-3 w-3" />
                    Call
                  </a>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
