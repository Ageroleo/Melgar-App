import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  FileCheck2,
  HeartPulse,
  HousePlus,
  MessageSquareWarning,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface QuickAction {
  title: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
  iconBg: string;
  iconColor: string;
  cardAccent: string;
  badgeStyle: string;
  ctaColor: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    title: 'Request Certificate',
    description: 'Clearance, Indigency, Residency & First-Time Jobseeker',
    href: '/certificates',
    icon: FileCheck2,
    badge: 'Online Filing',
    iconBg: 'bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] shadow-xs',
    iconColor: 'text-white',
    cardAccent:
      'border-[#BFDBFE]/80 border-t-4 border-t-[#2563EB] bg-gradient-to-b from-[#EFF6FF]/65 via-white to-white hover:border-[#60A5FA]',
    badgeStyle: 'bg-[#DBEAFE] text-[#1D4ED8]',
    ctaColor: 'text-[#1D4ED8]',
  },
  {
    title: 'Report Incident',
    description: 'Confidential Katarungang Pambarangay blotter filing',
    href: '/blotter',
    icon: ShieldAlert,
    badge: 'Private & Secure',
    iconBg: 'bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] shadow-xs',
    iconColor: 'text-white',
    cardAccent:
      'border-sky-200/80 border-t-4 border-t-[#0EA5E9] bg-gradient-to-b from-sky-50/65 via-white to-white hover:border-sky-300',
    badgeStyle: 'bg-sky-100 text-sky-800',
    ctaColor: 'text-sky-700',
  },
  {
    title: 'Borrow Equipment',
    description: 'Reserve covered court, tents, chairs & sound system',
    href: '/bookings',
    icon: CalendarClock,
    badge: 'Barangay Assets',
    iconBg: 'bg-gradient-to-br from-[#10B981] to-[#059669] shadow-xs',
    iconColor: 'text-white',
    cardAccent:
      'border-emerald-200/80 border-t-4 border-t-[#10B981] bg-gradient-to-b from-emerald-50/60 via-white to-white hover:border-emerald-300',
    badgeStyle: 'bg-emerald-100 text-emerald-800',
    ctaColor: 'text-emerald-700',
  },
  {
    title: 'Emergency Hotlines',
    description: '24/7 Tanod outpost, BDRRMC rescue & health desk',
    href: '/hotlines',
    icon: PhoneCall,
    badge: '24/7 Ready',
    iconBg: 'bg-gradient-to-br from-[#F43F5E] to-[#E11D48] shadow-xs',
    iconColor: 'text-white',
    cardAccent:
      'border-rose-200/85 border-t-4 border-t-[#E11D48] bg-gradient-to-b from-rose-50/65 via-white to-white hover:border-rose-300',
    badgeStyle: 'bg-rose-100 text-rose-800',
    ctaColor: 'text-rose-700',
  },
];

export function QuickActionGrid() {
  return (
    <section aria-labelledby="quick-actions-heading" className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2
            id="quick-actions-heading"
            className="text-base font-bold tracking-tight text-[#0F172A] sm:text-lg"
          >
            Quick Citizen Services
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            Start a request or reach emergency desks in one tap.
          </p>
        </div>
        <span className="hidden rounded-full bg-[#FEF08A] px-3 py-1 text-xs font-bold text-[#0F172A] tabular-nums shadow-2xs sm:inline-flex">
          7 Services Ready
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.href}
              href={action.href}
              className={cn(
                'group flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] sm:p-5',
                action.cardAccent
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105',
                      action.iconBg,
                      action.iconColor
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span
                    className={cn(
                      'hidden rounded-full px-2.5 py-0.5 text-xs font-bold sm:inline-block',
                      action.badgeStyle
                    )}
                  >
                    {action.badge}
                  </span>
                </div>

                <h3 className="mt-3.5 text-sm font-bold text-[#0F172A] sm:text-base">
                  {action.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {action.description}
                </p>
              </div>

              <div
                className={cn(
                  'mt-4 flex items-center gap-1 text-xs font-bold',
                  action.ctaColor
                )}
              >
                <span>Open</span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                />
              </div>
            </Link>
          );
        })}
      </div>
      {/* Community Programs, Complaints & RBI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          href="/complaints"
          className="group flex min-h-16 items-center gap-3.5 rounded-2xl border border-amber-200/85 bg-gradient-to-r from-amber-50/75 via-white to-white p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-sm active:scale-[0.99]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-xs">
            <MessageSquareWarning className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#0F172A] group-hover:text-[#B45309]">
              Submit Complaint
            </p>
            <p className="truncate text-xs text-slate-600">
              Streetlights, waste, drainage &amp; feedback
            </p>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-amber-600 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>

        <Link
          href="/household"
          className="group flex min-h-16 items-center gap-3.5 rounded-2xl border border-emerald-200/85 bg-gradient-to-r from-emerald-50/75 via-white to-white p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-sm active:scale-[0.99]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] text-white shadow-xs">
            <HousePlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#0F172A] group-hover:text-emerald-700">
              My Household (RBI)
            </p>
            <p className="truncate text-xs text-slate-600">
              Family census, Senior/PWD &amp; 4Ps profile
            </p>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-emerald-600 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>

        <Link
          href="/health"
          className="group flex min-h-16 items-center gap-3.5 rounded-2xl border border-cyan-200/85 bg-gradient-to-r from-cyan-50/75 via-white to-white p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-sm active:scale-[0.99]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#06B6D4] to-[#0284C7] text-white shadow-xs">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#0F172A] group-hover:text-cyan-700">
              Health Station (BHS)
            </p>
            <p className="truncate text-xs text-slate-600">
              Prenatal, vaccines &amp; free meds slots
            </p>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-cyan-700 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}
