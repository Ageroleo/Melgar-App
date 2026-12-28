import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  FileSearch,
  XCircle,
} from 'lucide-react';
import {
  CERTIFICATE_PROGRESS_STEPS,
  CERTIFICATE_STATUS_META,
} from '@/lib/constants/barangay';
import type { CertificateStatus } from '@/types/database';
import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: CertificateStatus;
  size?: 'sm' | 'md';
}

export function CertificateStatusBadge({
  status,
  size = 'sm',
}: StatusBadgeProps) {
  const meta = CERTIFICATE_STATUS_META[status];

  const Icon =
    status === 'pending'
      ? Clock
      : status === 'under_review'
        ? FileSearch
        : status === 'ready_for_pickup'
          ? BadgeCheck
          : status === 'released'
            ? CheckCircle2
            : XCircle;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold',
        meta.badgeClass,
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs sm:text-sm'
      )}
    >
      <Icon className={cn(size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
      {meta.label}
    </span>
  );
}

interface ProgressStepperProps {
  status: CertificateStatus;
  remarks?: string | null;
  compact?: boolean;
}

export function CertificateProgressStepper({
  status,
  remarks,
  compact = false,
}: ProgressStepperProps) {
  if (status === 'rejected') {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-800">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <div>
          <p className="font-semibold text-rose-900">Request Rejected</p>
          <p className="mt-0.5 text-rose-700">
            {remarks ||
              'Please contact the Barangay Hall Secretary desk for clarification.'}
          </p>
        </div>
      </div>
    );
  }

  const currentStep = CERTIFICATE_STATUS_META[status].stepIndex;

  return (
    <div aria-label="Certificate request progress" className="w-full">
      <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {CERTIFICATE_PROGRESS_STEPS.map((stepStatus, idx) => {
          const isCompleted = idx < currentStep;
          const isCurrent = idx === currentStep;
          const stepLabel = CERTIFICATE_STATUS_META[stepStatus].label;

          return (
            <li key={stepStatus} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-colors',
                    isCompleted
                      ? 'bg-[#3B82F6] text-white'
                      : isCurrent
                        ? 'border-2 border-[#3B82F6] bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'border border-slate-300 bg-slate-100 text-slate-600'
                  )}
                >
                  {isCompleted ? <Check className="h-3 w-3" /> : idx + 1}
                </span>
                <div
                  className={cn(
                    'h-1 flex-1 rounded-full',
                    isCompleted
                      ? 'bg-[#3B82F6]'
                      : isCurrent
                        ? 'bg-[#93C5FD]'
                        : 'bg-slate-200/80'
                  )}
                />
              </div>
              <span
                className={cn(
                  'truncate font-medium leading-tight',
                  compact ? 'text-xs sm:text-xs' : 'text-xs sm:text-xs',
                  isCompleted || isCurrent
                    ? 'font-semibold text-[#0F172A]'
                    : 'text-slate-500'
                )}
              >
                {stepLabel}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
