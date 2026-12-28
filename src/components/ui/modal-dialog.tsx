'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  /**
   * 'center' renders a centered modal card;
   * 'drawer' renders a right-side slide-over panel;
   * 'drawer-left' renders a left-side mobile navigation drawer;
   * 'document' renders a top-aligned scrollable print preview modal.
   */
  placement?: 'center' | 'drawer' | 'drawer-left' | 'document';
  /** Allow clicking/tapping outside the panel content to close */
  lightDismiss?: boolean;
  /** Additional classes on the inner panel container */
  panelClassName?: string;
  /** Additional classes on the native <dialog> element (e.g. 'print-dialog') */
  dialogClassName?: string;
  children: React.ReactNode;
}

const EXIT_DURATION_MS = 160;

/**
 * Accessible modal & slide-over drawer built on native HTML `<dialog>` + `showModal()`.
 * Provides native top-layer promotion, inert background, focus containment, Esc dismissal,
 * animated enter/exit transitions, focus restoration, and cross-browser light-dismiss.
 */
export function ModalDialog({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  placement = 'center',
  lightDismiss = true,
  panelClassName,
  dialogClassName,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  // Open immediately or play quick exit animation before closing & unmounting
  useEffect(() => {
    if (open) {
      setClosing(false);
      setRendered(true);
      return;
    }

    if (!rendered) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const dialog = dialogRef.current;
      if (dialog?.open) dialog.close();
      setClosing(false);
      setRendered(false);
      return;
    }

    setClosing(true);
    const timer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (dialog?.open) dialog.close();
      setClosing(false);
      setRendered(false);
    }, EXIT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  // Promote mounted <dialog> to top-layer when open
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!rendered || !open || !dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }
  }, [rendered, open]);

  // Synchronize Esc / backdrop close & light-dismiss fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!rendered || !dialog) return;

    const handleCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };

    const handleClose = () => {
      dialog.returnValue = '';
      setClosing(false);
      setRendered(false);
      onCloseRef.current();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without native `closedby="any"` support (e.g. Safari)
    let cleanupLightDismiss: (() => void) | undefined;
    if (lightDismiss && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;

      const isOutsidePanel = (clientX: number, clientY: number) => {
        const targetEl = panelRef.current;
        if (!targetEl) return false;
        const rect = targetEl.getBoundingClientRect();
        return (
          clientX < rect.left ||
          clientX > rect.right ||
          clientY < rect.top ||
          clientY > rect.bottom
        );
      };

      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutsidePanel(e.clientX, e.clientY);
      };

      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutsidePanel(e.clientX, e.clientY)) {
          onCloseRef.current();
        }
        pressedOutside = false;
      };

      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupLightDismiss = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      cleanupLightDismiss?.();
    };
  }, [rendered, lightDismiss]);

  if (!rendered) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      data-placement={placement}
      data-dialog-state={closing ? 'closing' : 'open'}
      {...(lightDismiss ? ({ closedby: 'any' } as Record<string, string>) : {})}
      className={cn(
        'fixed inset-0 m-0 h-dvh w-dvw bg-transparent p-0 text-inherit',
        placement === 'center' &&
          'open:flex items-center justify-center overflow-y-auto p-4',
        placement === 'drawer' && 'open:flex justify-end overflow-hidden p-0',
        placement === 'drawer-left' &&
          'open:flex justify-start overflow-hidden p-0',
        placement === 'document' &&
          'open:flex items-start justify-center overflow-y-auto p-3 sm:p-6',
        dialogClassName
      )}
    >
      <div
        ref={panelRef}
        className={cn(
          'modal-panel-motion',
          placement === 'drawer' || placement === 'drawer-left'
            ? 'flex h-full w-full max-w-xl flex-col bg-white shadow-2xl'
            : 'w-full',
          panelClassName
        )}
      >
        {children}
      </div>
    </dialog>
  );
}
