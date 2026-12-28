'use client';

import {
  Building2,
  Calendar,
  Clock,
  FileText,
  Printer,
  Scale,
  Users,
} from 'lucide-react';
import {
  DEFAULT_HEARING_VENUE,
  HEARING_NUMBER_LABELS,
} from '@/lib/constants/barangay';
import type { BlotterHearing } from '@/types/database';
import { cn, formatFullDateTime } from '@/lib/utils';

interface MediationTimelineProps {
  hearings: BlotterHearing[];
  onPrintSummons?: (hearing: BlotterHearing) => void;
}

const HEARING_SLOTS: readonly (1 | 2 | 3)[] = [1, 2, 3] as const;

export function MediationTimeline({
  hearings,
  onPrintSummons,
}: MediationTimelineProps) {
  const hearingMap = new Map<number, BlotterHearing>();
  for (const h of hearings) {
    hearingMap.set(h.hearing_number, h);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#3B82F6]" />
          <h2 className="text-base font-bold text-[#0F172A]">
            Lupon Mediation Timeline
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {hearings.length} of 3 summons scheduled
        </span>
      </div>

      <ol className="relative space-y-4 border-l-2 border-[#DBEAFE] pl-5">
        {HEARING_SLOTS.map((slot) => {
          const hearing = hearingMap.get(slot);
          const isScheduled = Boolean(hearing);
          const isPast =
            hearing && new Date(hearing.scheduled_at).getTime() < Date.now();

          return (
            <li key={slot} className="relative">
              {/* Timeline node dot */}
              <span
                className={cn(
                  'absolute -left-[27px] top-1 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold',
                  isScheduled
                    ? 'bg-[#3B82F6] text-white ring-4 ring-[#DBEAFE]/70'
                    : 'border-2 border-slate-200 bg-white text-slate-500'
                )}
              >
                {slot}
              </span>

              <div
                className={cn(
                  'rounded-xl border p-4 transition-colors',
                  isScheduled
                    ? 'border-[#BFDBFE] bg-white shadow-2xs'
                    : 'border-dashed border-slate-200 bg-slate-50/60'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p
                      className={cn(
                        'text-sm font-bold',
                        isScheduled ? 'text-[#0F172A]' : 'text-slate-500'
                      )}
                    >
                      Hearing #{slot} &mdash; {HEARING_NUMBER_LABELS[slot]}
                    </p>
                    {!isScheduled && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Not yet scheduled by the Lupong Tagapamayapa.
                      </p>
                    )}
                  </div>

                  {hearing && (
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          isPast
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-[#DBEAFE] text-[#1D4ED8]'
                        )}
                      >
                        {isPast ? 'Session Elapsed' : 'Upcoming'}
                      </span>

                      {onPrintSummons && (
                        <button
                          type="button"
                          onClick={() => onPrintSummons(hearing)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#3B82F6] hover:text-[#2563EB]"
                        >
                          <Printer className="h-3 w-3 text-[#3B82F6]" />
                          Print Summons
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {hearing && (
                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                        <span className="font-semibold text-[#0F172A]">
                          {formatFullDateTime(hearing.scheduled_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                        <span>{hearing.venue || DEFAULT_HEARING_VENUE}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-1.5">
                      <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                      <div>
                        <span className="font-semibold text-slate-700">
                          Lupon Panel:{' '}
                        </span>
                        <span>{hearing.lupon_members}</span>
                      </div>
                    </div>

                    {hearing.summons_notes && (
                      <div className="flex items-start gap-1.5 rounded-lg bg-[#EFF6FF]/75 px-3 py-2 text-[#1E3A8A]">
                        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                        <div>
                          <span className="font-semibold">Official Notes: </span>
                          <span>{hearing.summons_notes}</span>
                        </div>
                      </div>
                    )}

                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3" />
                      Logged {formatFullDateTime(hearing.created_at)}
                    </p>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
