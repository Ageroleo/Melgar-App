'use client';

import { Printer, Scale, X } from 'lucide-react';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import { ModalDialog } from '@/components/ui/modal-dialog';
import {
  BARANGAY_INFO,
  DEFAULT_HEARING_VENUE,
  HEARING_NUMBER_LABELS,
} from '@/lib/constants/barangay';
import type {
  BlotterHearing,
  BlotterReportWithDetails,
} from '@/types/database';
import { formatFullDateTime, formatOfficialDate } from '@/lib/utils';

interface SummonsPrintPreviewModalProps {
  caseRecord: BlotterReportWithDetails;
  hearing: BlotterHearing | null;
  onClose: () => void;
}

export function SummonsPrintPreviewModal({
  caseRecord,
  hearing,
  onClose,
}: SummonsPrintPreviewModalProps) {
  if (!hearing) return null;

  const complainantName =
    caseRecord.complainant?.full_name || 'Barangay Complainant';
  const complainantSitio = caseRecord.complainant?.sitio || 'Balunbon';
  const hearingLabel = HEARING_NUMBER_LABELS[hearing.hearing_number];
  const noticeDate = formatOfficialDate(hearing.created_at);

  function handlePrint() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  return (
    <ModalDialog
      open={Boolean(hearing)}
      onClose={onClose}
      placement="document"
      ariaLabel="Printable Katarungang Pambarangay Summons Notice"
      dialogClassName="print-dialog"
      panelClassName="max-w-[840px] space-y-4 print:max-w-none print:space-y-0"
    >
        {/* Controls Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-md">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              Katarungang Pambarangay Summons / Hearing Notice (A4 / Letter)
            </p>
            <p className="text-xs text-slate-500">
              {caseRecord.case_number} &middot; {hearingLabel}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
            >
              <Printer className="h-4 w-4" />
              Print Summons Notice
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close summons preview"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </div>
        </div>

        {/* Printable A4 / Letter Summons Sheet */}
        <div className="print-only-sheet mx-auto rounded-xl border border-slate-200 bg-white p-8 text-[#0F172A] shadow-xl sm:p-12 print:rounded-none print:border-0 print:p-6 print:shadow-none">
          {/* Official KP Letterhead */}
          <div className="flex items-center justify-between border-b-2 border-[#0F172A] pb-5">
            <BarangayLogo size="xl" priority />

            <div className="px-4 text-center">
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500">
                Republic of the Philippines
              </p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                {BARANGAY_INFO.municipality}
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold uppercase tracking-tight text-[#0F172A] sm:text-2xl">
                {BARANGAY_INFO.name}
              </h1>
              <p className="mt-0.5 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
                Office of the Lupong Tagapamayapa
              </p>
            </div>

            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-center text-[9px] font-bold uppercase text-slate-500">
              <Scale className="mb-0.5 h-4 w-4 text-[#3B82F6]" />
              <span>KP Form 9</span>
            </div>
          </div>

          {/* Caption & Case Info */}
          <div className="mt-6 grid grid-cols-1 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-2">
            <div className="space-y-2 text-sm">
              <div>
                <p className="font-bold uppercase text-[#0F172A]">
                  {complainantName}
                </p>
                <p className="text-xs text-slate-500">
                  Complainant ({complainantSitio})
                </p>
              </div>
              <p className="text-xs font-semibold italic text-slate-400">
                — against —
              </p>
              <div>
                <p className="font-bold uppercase text-[#0F172A]">
                  {caseRecord.respondent_name}
                </p>
                <p className="text-xs text-slate-500">
                  Respondent
                  {caseRecord.respondent_sitio
                    ? ` (${caseRecord.respondent_sitio})`
                    : ''}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-xs sm:text-right">
              <p>
                <span className="text-slate-500">Barangay Case No.: </span>
                <strong className="font-mono text-sm text-[#0F172A]">
                  {caseRecord.case_number}
                </strong>
              </p>
              <p>
                <span className="text-slate-500">For: </span>
                <strong className="text-[#0F172A]">
                  {caseRecord.incident_type}
                </strong>
              </p>
              <p>
                <span className="text-slate-500">Notice Stage: </span>
                <strong className="text-[#1D4ED8]">{hearingLabel}</strong>
              </p>
              <p>
                <span className="text-slate-500">Location of Incident: </span>
                <strong className="text-[#0F172A]">
                  {caseRecord.location_sitio}
                </strong>
              </p>
            </div>
          </div>

          {/* Notice Title */}
          <div className="mt-7 text-center">
            <h2 className="inline-block border-b-2 border-[#3B82F6] pb-1 text-lg font-extrabold tracking-widest text-[#0F172A] sm:text-xl">
              SUMMONS / NOTICE OF HEARING
            </h2>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              ({hearingLabel})
            </p>
          </div>

          {/* Summons Formal Body */}
          <div className="mt-6 space-y-4 text-sm leading-7 text-slate-800 sm:text-[15px]">
            <p>
              <strong>TO:</strong>{' '}
              <span className="uppercase font-semibold">
                {caseRecord.respondent_name}
              </span>{' '}
              (Respondent) and{' '}
              <span className="uppercase font-semibold">{complainantName}</span>{' '}
              (Complainant)
            </p>

            <p className="indent-8">
              You are hereby summoned and notified to appear personally before
              the Punong Barangay and the assigned{' '}
              <strong>Lupong Tagapamayapa</strong> mediation panel for{' '}
              <strong>{hearingLabel}</strong> in connection with Barangay Case
              No. <strong className="font-mono">{caseRecord.case_number}</strong>{' '}
              ({caseRecord.incident_type}).
            </p>

            {/* Scheduled Details Box */}
            <div className="my-5 rounded-xl border border-slate-300 bg-[#F8FAFC] p-4 text-sm">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Scheduled Date &amp; Time
                  </p>
                  <p className="mt-0.5 font-bold text-[#0F172A]">
                    {formatFullDateTime(hearing.scheduled_at)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Venue
                  </p>
                  <p className="mt-0.5 font-bold text-[#0F172A]">
                    {hearing.venue || DEFAULT_HEARING_VENUE}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Presiding Officer / Lupon Panel
                  </p>
                  <p className="mt-0.5 font-semibold text-[#0F172A]">
                    {hearing.lupon_members}
                  </p>
                </div>
                {hearing.summons_notes && (
                  <div className="sm:col-span-2 border-t border-slate-200 pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Special Instructions / Notes
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                      {hearing.summons_notes}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <p className="indent-8">
              You are hereby warned that willful failure or refusal to appear
              in obedience to this summons without justifiable cause may bar
              your right to file any counterclaim arising out of the complaint,
              and may lead to the issuance of a{' '}
              <strong>Certificate to File Action (CFA)</strong> pursuant to the
              Local Government Code (RA 7160, Book III, Title I, Chapter 7).
            </p>

            <p className="indent-8">
              Issued this <strong>{noticeDate}</strong> at {BARANGAY_INFO.name},{' '}
              {BARANGAY_INFO.municipality}.
            </p>
          </div>

          {/* Official Signature Block */}
          <div className="mt-12 grid grid-cols-2 gap-8 pt-4">
            <div className="text-center">
              <div className="mx-auto mt-10 w-52 border-t border-slate-800 pt-1.5">
                <p className="text-xs font-bold uppercase text-[#0F172A]">
                  Barangay / Lupon Secretary
                </p>
                <p className="text-[11px] text-slate-500">
                  Attested &amp; Logged in KP Docket
                </p>
              </div>
            </div>

            <div className="text-center">
              <div className="mx-auto mt-10 w-52 border-t border-slate-800 pt-1.5">
                <p className="text-xs font-bold uppercase text-[#0F172A]">
                  Hon. Punong Barangay
                </p>
                <p className="text-[11px] text-slate-500">
                  Chairman, Lupong Tagapamayapa
                </p>
              </div>
            </div>
          </div>

          {/* Strict Confidentiality Footer */}
          <div className="mt-10 border-t border-slate-200 pt-4 text-center text-[11px] text-slate-400">
            CONFIDENTIAL KATARUNGANG PAMBARANGAY RECORD &mdash; FOR OFFICIAL
            USE BY THE PARTIES &amp; LUPONG TAGAPAMAYAPA ONLY
          </div>
        </div>
    </ModalDialog>
  );
}
