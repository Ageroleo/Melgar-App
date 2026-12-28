'use client';

import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface RouteErrorCardProps {
  title?: string;
  description?: string;
  homeHref?: string;
  homeLabel?: string;
  digest?: string;
  onRetry: () => void;
}

export function RouteErrorCard({
  title = 'We could not load this page right now',
  description = 'A temporary connection or server issue prevented the Barangay Digital Portal from loading this view. Your saved records remain safe.',
  homeHref = '/',
  homeLabel = 'Return Home',
  digest,
  onRetry,
}: RouteErrorCardProps) {
  return (
    <div
      role="alert"
      className="mx-auto my-8 max-w-xl rounded-xl border border-rose-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        <div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
        >
          <AlertTriangle className="h-6 w-6" />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Service Notice
          </p>
          <h1 className="text-lg font-bold text-[#0F172A] sm:text-xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            {description}
          </p>
          {digest && (
            <p className="font-mono text-xs text-slate-500 tabular-nums">
              Error Reference: {digest}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Try Again
        </button>

        <Link
          href={homeHref}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
        >
          <Home className="h-4 w-4 text-slate-500" aria-hidden="true" />
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}

