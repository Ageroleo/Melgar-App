import Link from 'next/link';
import { ArrowLeft, Compass, ShieldCheck } from 'lucide-react';
import { BARANGAY_INFO } from '@/lib/constants/barangay';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl items-center justify-center px-4 py-12">
      <div className="w-full rounded-2xl border border-[#DBEAFE] bg-white p-6 text-center shadow-xs sm:p-10">
        <div
          aria-hidden="true"
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DBEAFE] text-[#2563EB]"
        >
          <Compass className="h-7 w-7" />
        </div>

        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
          {BARANGAY_INFO.name} &middot; 404
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
          Page Not Found
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          The portal page or record link you followed does not exist or may have
          been moved.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to Resident Portal
          </Link>
          <Link
            href="/official-login"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
          >
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            Officials Portal
          </Link>
        </div>
      </div>
    </main>
  );
}

