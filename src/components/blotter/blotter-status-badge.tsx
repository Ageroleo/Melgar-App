import {
  CalendarClock,
  FileOutput,
  FileWarning,
  Handshake,
} from 'lucide-react';
import { BLOTTER_STATUS_META } from '@/lib/constants/barangay';
import type { BlotterStatus } from '@/types/database';
import { cn } from '@/lib/utils';

interface BlotterStatusBadgeProps {
  status: BlotterStatus;
  compact?: boolean;
  size?: 'sm' | 'md';
}

export function BlotterStatusBadge({
  status,
  compact = false,
  size = 'sm',
}: BlotterStatusBadgeProps) {
  const meta = BLOTTER_STATUS_META[status];

  const Icon =
    status === 'filed'
      ? FileWarning
      : status === 'mediation_scheduled'
        ? CalendarClock
        : status === 'settled'
          ? Handshake
          : FileOutput;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold',
        meta.badgeClass,
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs sm:text-sm'
      )}
    >
      <Icon className={cn(size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}
