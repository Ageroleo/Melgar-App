'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  Flame,
  HeartPulse,
  Phone,
  Shield,
  ShieldAlert,
  WifiOff,
  Zap,
} from 'lucide-react';
import { BARANGAY_INFO } from '@/lib/constants/barangay';
import type { EmergencyHotlineRow } from '@/types/database';
import { cn } from '@/lib/utils';

const OFFLINE_CACHE_KEY = 'barangay_emergency_hotlines_v1';

interface HotlinesDirectoryProps {
  hotlines: EmergencyHotlineRow[];
  isDemoData?: boolean;
}

type GroupKey = 'barangay' | 'medical_rescue' | 'police_fire' | 'utility';

function classifyGroup(row: EmergencyHotlineRow): GroupKey {
  if (row.category === 'barangay') return 'barangay';
  if (row.category === 'utility') return 'utility';
  if (row.category === 'medical') return 'medical_rescue';
  if (row.category === 'police') return 'police_fire';
  // rescue_fire: route MDRRMO / ambulance / disaster rescue to Medical & Rescue, Fire/BFP to Police & Fire
  const name = row.agency_name.toLowerCase();
  if (
    name.includes('mdrrmo') ||
    name.includes('ambulance') ||
    (name.includes('rescue') && !name.includes('fire') && !name.includes('bfp'))
  ) {
    return 'medical_rescue';
  }
  return 'police_fire';
}

const GROUPS: Array<{
  key: GroupKey;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  callBtnClass: string;
}> = [
    {
      key: 'barangay',
      title: 'Barangay Tanod & Hall',
      subtitle: 'Immediate Sitio peace & order response and Barangay Hall desk',
      icon: Shield,
      iconClass: 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white shadow-xs',
      callBtnClass: 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF]',
    },
    {
      key: 'medical_rescue',
      title: 'Medical & Rescue (MDRRMO / BHS)',
      subtitle: 'Emergency ambulance dispatch, flood rescue, and Barangay Health Station',
      icon: HeartPulse,
      iconClass: 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-xs',
      callBtnClass: 'bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800',
    },
    {
      key: 'police_fire',
      title: 'Police & Fire (PNP / BFP)',
      subtitle: '24/7 municipal law enforcement and fire hazard response',
      icon: Flame,
      iconClass: 'bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-xs',
      callBtnClass: 'bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800',
    },
    {
      key: 'utility',
      title: 'Power & Water Utilities',
      subtitle: 'ORMECO electrical outages, downed lines, and water interruptions',
      icon: Zap,
      iconClass: 'bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-xs',
      callBtnClass: 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] hover:from-[#1D4ED8] hover:to-[#0369A1]',
    },
  ];

function sanitizeTel(phone: string): string {
  return phone.replace(/[^0-9+*#]/g, '');
}

function buildVCardContent(rows: EmergencyHotlineRow[]): string {
  return rows
    .map((h) => {
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${h.agency_name} (${BARANGAY_INFO.name})`,
        `ORG:${BARANGAY_INFO.name} Emergency Directory`,
        `TEL;TYPE=WORK,VOICE:${h.phone_number}`,
      ];
      if (h.secondary_number) {
        lines.push(`TEL;TYPE=CELL,VOICE:${h.secondary_number}`);
      }
      lines.push(`NOTE:${h.description.replace(/\r?\n/g, ' ')}`);
      lines.push('END:VCARD');
      return lines.join('\r\n');
    })
    .join('\r\n');
}

export function HotlinesDirectory({
  hotlines,
  isDemoData = false,
}: HotlinesDirectoryProps) {
  const [displayedHotlines, setDisplayedHotlines] =
    useState<EmergencyHotlineRow[]>(hotlines);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedOfflineNotice, setSavedOfflineNotice] = useState(false);

  // Persist hotlines locally for low-signal / offline resilience
  useEffect(() => {
    try {
      if (hotlines.length > 0) {
        localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(hotlines));
        setDisplayedHotlines(hotlines);
      } else {
        const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
        if (cached) {
          setDisplayedHotlines(JSON.parse(cached) as EmergencyHotlineRow[]);
        }
      }
    } catch {
      // localStorage unavailable
    }
  }, [hotlines]);

  const grouped = useMemo(() => {
    const map: Record<GroupKey, EmergencyHotlineRow[]> = {
      barangay: [],
      medical_rescue: [],
      police_fire: [],
      utility: [],
    };
    for (const row of displayedHotlines) {
      map[classifyGroup(row)].push(row);
    }
    return map;
  }, [displayedHotlines]);

  async function handleCopyNumber(id: string, number: string) {
    try {
      await navigator.clipboard.writeText(number);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleSaveOfflineContactCard() {
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(displayedHotlines));
    } catch {
      // ignore
    }

    const vcard = buildVCardContent(displayedHotlines);
    const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${BARANGAY_INFO.name.toLowerCase().replace(/\s+/g, '-')}-emergency-hotlines.vcf`;
    link.click();
    URL.revokeObjectURL(url);

    setSavedOfflineNotice(true);
    setTimeout(() => setSavedOfflineNotice(false), 3500);
  }

  return (
    <div className="space-y-6">
      {/* Quick Action Bar: Incident Alert + Save Offline Contact Card */}
      <div className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 border-l-4 border-l-[#2563EB] bg-gradient-to-r from-[#EFF6FF] via-white to-[#ECFDF5]/60 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <div className="text-xs text-[#1E3A8A]">
            <p className="font-bold">Prepared for Weak Signal or Power Outages</p>
            <p className="mt-0.5 text-slate-600">
              Download the offline vCard to save all local emergency hotlines
              directly into your phone Contacts.
              {isDemoData && ' (Preview seed directory)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveOfflineContactCard}
            aria-live="polite"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#93C5FD] bg-white px-4 py-2 text-xs font-semibold text-[#1D4ED8] shadow-2xs transition-colors hover:bg-[#DBEAFE]/60"
          >
            {savedOfflineNotice ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Contact Card Saved (.vcf)
              </>
            ) : (
              <>
                <Download className="h-4 w-4 text-[#3B82F6]" aria-hidden="true" />
                Save Offline Contact Card
              </>
            )}
          </button>

          <Link
            href="/blotter/new"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-rose-700"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Quick Incident Alert
          </Link>
        </div>
      </div>

      {/* Grouped Emergency Hotline Sections */}
      <div className="space-y-7">
        {GROUPS.map((group) => {
          const rows = grouped[group.key];
          if (rows.length === 0) return null;
          const GroupIcon = group.icon;

          return (
            <section key={group.key} className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-xl',
                    group.iconClass
                  )}
                >
                  <GroupIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {group.title}
                  </h2>
                  <p className="text-xs text-slate-500">{group.subtitle}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {rows.map((hotline) => {
                  const isCopied = copiedId === hotline.id;
                  return (
                    <article
                      key={hotline.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-150 hover:border-[#93C5FD] hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-[#0F172A]">
                            {hotline.agency_name}
                          </h3>
                          {group.key !== 'utility' && (
                            <span className="shrink-0 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                              24/7 Dispatch
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {hotline.description}
                        </p>

                        <div className="mt-3.5 space-y-1 rounded-xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5">
                          <p className="font-mono text-lg font-extrabold tracking-tight text-[#0F172A] tabular-nums">
                            {hotline.phone_number}
                          </p>
                          {hotline.secondary_number && (
                            <p className="text-xs text-slate-500 tabular-nums">
                              Alt:{' '}
                              <a
                                href={`tel:${sanitizeTel(hotline.secondary_number)}`}
                                className="font-mono font-semibold text-[#2563EB] hover:underline"
                              >
                                {hotline.secondary_number}
                              </a>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
                        <a
                          href={`tel:${sanitizeTel(hotline.phone_number)}`}
                          className={cn(
                            'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors',
                            group.callBtnClass
                          )}
                        >
                          <Phone className="h-4 w-4" aria-hidden="true" />
                          Call Now
                        </a>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyNumber(hotline.id, hotline.phone_number)
                          }
                          aria-live="polite"
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 text-slate-500" aria-hidden="true" />
                              Copy Number
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
