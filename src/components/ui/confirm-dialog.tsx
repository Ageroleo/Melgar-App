'use client';

import { useId } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { ModalDialog } from '@/components/ui/modal-dialog';
import { cn } from '@/lib/utils';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  isConfirming?: boolean;
}

/**
 * Accessible confirmation modal for destructive or irreversible actions.
 * Prevents accidental single-click deletions and cancellations on mobile and desktop.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  isConfirming = false,
}: ConfirmDialogProps) {
  const titleId = useId();

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        if (!isConfirming) onClose();
      }}
      ariaLabelledBy={titleId}
      placement="center"
      lightDismiss={!isConfirming}
      panelClassName="max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
    >
      <div className="flex items-start gap-3.5">
        <div
          aria-hidden="true"
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            tone === 'danger'
              ? 'bg-rose-50 text-rose-600'
              : 'bg-[#DBEAFE] text-[#2563EB]'
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-bold text-[#0F172A]">
            {title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={isConfirming}
          onClick={onClose}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          {cancelLabel}
        </button>

        <button
          type="button"
          disabled={isConfirming}
          onClick={onConfirm}
          className={cn(
            'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors disabled:opacity-60',
            tone === 'danger'
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-[#3B82F6] hover:bg-[#2563EB]'
          )}
        >
          {isConfirming && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}

