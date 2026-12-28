import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import { BARANGAY_INFO } from '@/lib/constants/barangay';

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-[#ECFDF5]/45 flex flex-col">
      {/* Vibrant Civic Top Accent Bar */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-[#1D4ED8] via-[#10B981] to-[#FACC15]"
      />
      {/* Minimal civic top bar */}
      <header className="w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-[#0F172A] transition-opacity hover:opacity-85"
          >
            <BarangayLogo size="sm" priority />
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight text-[#0F172A]">
                {BARANGAY_INFO.name}
              </p>
              <p className="text-xs text-slate-500">Digital Citizen Portal</p>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Portal
          </Link>
        </div>
      </header>

      {/* Main auth canvas */}
      <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-[#2563EB]/15 via-[#10B981]/10 to-transparent"
        />

        <div className="relative z-10 w-full max-w-md">{children}</div>

        <div className="relative z-10 mt-6 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#3B82F6]" />
          <span>Protected by Barangay Data Privacy &amp; Row-Level Security</span>
        </div>
      </main>
    </div>
  );
}
