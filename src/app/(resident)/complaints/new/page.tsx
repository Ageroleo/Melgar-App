import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, MessageSquareWarning } from 'lucide-react';
import { ComplaintSubmitForm } from '@/components/complaints/complaint-submit-form';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Submit a Complaint',
};

export default async function NewComplaintPage() {
  const { profile } = await getCurrentUserAndProfile();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/complaints"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Complaints Tab
        </Link>

        <div className="mt-2 flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
            <MessageSquareWarning className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Submit a Barangay Complaint
            </h1>
            <p className="text-sm text-slate-500">
              Your concern is tagged with a trackable ticket number and routed to
              Barangay Hall and your Sitio Konsehal.
            </p>
          </div>
        </div>
      </div>

      <ComplaintSubmitForm defaultSitio={profile?.sitio ?? 'Balunbon'} />
    </div>
  );
}
