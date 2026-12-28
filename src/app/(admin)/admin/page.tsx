import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Coins,
  MapPin,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import {
  BARANGAY_INFO,
  getDefaultRouteForRole,
} from '@/lib/constants/barangay';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Barangay Hall Officials Portal',
  description:
    'Role-based Barangay Hall workspaces for the Kapitan, Secretary, Treasurer, and 7 Sitio-Assigned Konsehals.',
};

const OFFICIAL_WORKSPACES = [
  {
    title: 'Kapitan Command Dashboard',
    role: 'Super Admin • All 7 Sitios',
    description:
      'Bird-eye oversight across all 7 Sitios, treasury summaries, endorsed blotter cases, and RBI household coverage.',
    href: '/admin/kapitan',
    icon: ShieldCheck,
    accent: 'bg-[#DBEAFE] text-[#1D4ED8]',
  },
  {
    title: 'Officials & 7-Sitio Manager',
    role: 'Kapitan Exclusive',
    description:
      'Assign each of the 7 Barangay Konsehals to the 7 Barangay Sitios, configure committee designations, and manage account status.',
    href: '/admin/kapitan/officials',
    icon: UserCog,
    accent: 'bg-indigo-50 text-indigo-700',
  },
  {
    title: 'Barangay Secretary Desk',
    role: 'Certificates, Blotter & Notices',
    description:
      'Unified operational desk for Certificate Approvals & QR printing, Lupon Mediation scheduling, and Sitio announcements.',
    href: '/admin/secretary',
    icon: ClipboardCheck,
    accent: 'bg-sky-50 text-sky-700',
  },
  {
    title: 'Barangay Treasurer Desk',
    role: 'Fees, OR # & Cedula / CTC',
    description:
      'Collect certificate & facility rental fees, issue Official Receipt (OR #) numbers, log Cedulas, and export CSV reports.',
    href: '/admin/treasurer',
    icon: Coins,
    accent: 'bg-emerald-50 text-emerald-700',
  },
  {
    title: 'Konsehal Sitio Dashboard',
    role: 'Sitio-Scoped Konsehal Desk',
    description:
      'Review complaints strictly in your assigned Sitio, record field notes, endorse urgent cases, and dispatch responders.',
    href: '/admin/konsehal',
    icon: MapPin,
    accent: 'bg-teal-50 text-teal-700',
  },
] as const;

export default async function AdminHallLandingPage() {
  const { profile } = await getCurrentUserAndProfile();

  // Automatically route signed-in officials straight to their tailored role workspace
  if (profile) {
    redirect(getDefaultRouteForRole(profile.role));
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <Building2 className="h-3.5 w-3.5" />
              {BARANGAY_INFO.name} &mdash; Officials RBAC Hub
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#0F172A]">
              Barangay Hall Official Workspaces
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Sign in with an official Barangay Hall account to be directed to
              your role-specific workspace, or select an administrative desk
              below.
            </p>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
          >
            <ShieldCheck className="h-4 w-4 text-[#93C5FD]" />
            Sign In
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {OFFICIAL_WORKSPACES.map((ws) => {
          const Icon = ws.icon;
          return (
            <Link
              key={ws.href}
              href={ws.href}
              className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:border-[#93C5FD] hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${ws.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {ws.role}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-bold text-[#0F172A] group-hover:text-[#1D4ED8]">
                  {ws.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {ws.description}
                </p>
              </div>

              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6]">
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
