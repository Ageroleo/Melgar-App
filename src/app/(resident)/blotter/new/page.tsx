import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { BlotterReportForm } from '@/components/blotter/blotter-report-form';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'File Incident / Blotter Report',
};

export default async function NewBlotterReportPage() {
  const { profile } = await getCurrentUserAndProfile();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/blotter"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Blotter Reports
        </Link>

        <div className="mt-2 flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              File an Incident / Blotter Report
            </h1>
            <p className="text-sm text-slate-500">
              Submit a formal statement to the Office of the Punong Barangay
              &amp; Lupong Tagapamayapa.
            </p>
          </div>
        </div>
      </div>

      <BlotterReportForm defaultSitio={profile?.sitio ?? 'Balunbon'} />
    </div>
  );
}
