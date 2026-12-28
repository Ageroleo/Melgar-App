'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  ClipboardList,
  FileBadge2,
  Megaphone,
  PhoneCall,
  Scale,
} from 'lucide-react';
import { AdminCertificatesQueue } from '@/components/admin/admin-certificates-queue';
import { AdminBlotterDocket } from '@/components/admin/admin-blotter-docket';
import { AdminAnnouncementsPublisher } from '@/components/admin/admin-announcements-publisher';
import type {
  Announcement,
  BlotterReportWithDetails,
  CertificateRequestWithResident,
  UserRole,
} from '@/types/database';
import { cn } from '@/lib/utils';

type SecretaryTab = 'certificates' | 'blotter' | 'announcements';

interface SecretaryWorkspaceProps {
  certificates: CertificateRequestWithResident[];
  blotters: BlotterReportWithDetails[];
  announcements: Announcement[];
  unverifiedHouseholdsCount: number;
  userRole: UserRole;
  isLive: boolean;
}

export function SecretaryWorkspace({
  certificates,
  blotters,
  announcements,
  unverifiedHouseholdsCount,
  userRole,
  isLive,
}: SecretaryWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<SecretaryTab>('certificates');

  const pendingCerts = certificates.filter(
    (c) => c.status === 'pending' || c.status === 'under_review'
  ).length;
  const activeBlotters = blotters.filter(
    (b) => b.status === 'filed' || b.status === 'mediation_scheduled'
  ).length;

  const tabs: Array<{
    key: SecretaryTab;
    label: string;
    description: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'certificates',
      label: 'Certificate Requests',
      description: 'Approve, release & print QR stubs',
      count: pendingCerts,
      icon: FileBadge2,
    },
    {
      key: 'blotter',
      label: 'Blotter & Lupon',
      description: 'Schedule hearings & issue summons',
      count: activeBlotters,
      icon: Scale,
    },
    {
      key: 'announcements',
      label: 'Announcements',
      description: 'Publish Sitio-wide or Sitio alerts',
      count: announcements.length,
      icon: Megaphone,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Operational 3-Desk Tab Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-start justify-between rounded-xl border p-4 text-left transition-all',
                active
                  ? 'border-[#3B82F6] bg-[#EFF6FF] shadow-xs ring-2 ring-[#DBEAFE]'
                  : 'border-slate-200/90 bg-white hover:border-[#BFDBFE] hover:bg-[#F8FAFC]'
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    active
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-[#DBEAFE]/70 text-[#1D4ED8]'
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {tab.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {tab.description}
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-bold',
                  active
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-slate-100 text-slate-700'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Secretary Support Strip (RBI Verification & Hotlines — zero Treasury links) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-white px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <ClipboardList className="h-4 w-4 text-[#3B82F6]" />
          <span>
            <strong className="font-semibold text-[#0F172A]">
              {unverifiedHouseholdsCount}
            </strong>{' '}
            RBI household profile
            {unverifiedHouseholdsCount === 1 ? '' : 's'} awaiting Secretary
            verification.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/rbi"
            className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1.5 font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
          >
            Verify RBI Households
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/admin/hotlines"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
          >
            <PhoneCall className="h-3.5 w-3.5 text-[#3B82F6]" />
            Manage Hotlines
          </Link>
        </div>
      </div>

      {/* Active Desk Panel */}
      <div>
        {activeTab === 'certificates' && (
          <AdminCertificatesQueue
            initialRequests={certificates}
            isLive={isLive}
          />
        )}

        {activeTab === 'blotter' && <AdminBlotterDocket cases={blotters} />}

        {activeTab === 'announcements' && (
          <AdminAnnouncementsPublisher
            initialAnnouncements={announcements}
            userRole={userRole}
            assignedSitio={null}
            isLive={isLive}
          />
        )}
      </div>
    </div>
  );
}
