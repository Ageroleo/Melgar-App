'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import {
  BARANGAY_INFO,
  CERTIFICATE_TYPE_META,
  PICKUP_PREFERENCE_META,
} from '@/lib/constants/barangay';
import { CertificateStatusBadge } from '@/components/certificates/status-badge';
import type {
  CertificateStatus,
  CertificateType,
  PickupPreference,
  Sitio,
} from '@/types/database';
import { formatFullDateTime, formatPeso } from '@/lib/utils';

interface QrClaimStubProps {
  referenceCode: string;
  qrToken: string;
  residentName: string;
  sitio: Sitio;
  certificateType: CertificateType;
  status: CertificateStatus;
  feeAmount: number;
  pickupPreference: PickupPreference;
  createdAt: string;
  remarks?: string | null;
}

export function QrClaimStub({
  referenceCode,
  qrToken,
  residentName,
  sitio,
  certificateType,
  status,
  feeAmount,
  pickupPreference,
  createdAt,
  remarks,
}: QrClaimStubProps) {
  const [origin, setOrigin] = useState(
    process.env.NEXT_PUBLIC_SITE_URL || ''
  );
  const [copied, setCopied] = useState(false);
  const qrWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const verifyPath = `/verify/${qrToken}`;
  const verificationUrl = origin ? `${origin}${verifyPath}` : verifyPath;
  const certMeta = CERTIFICATE_TYPE_META[certificateType];

  async function handleCopyReference() {
    try {
      await navigator.clipboard.writeText(referenceCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }

  function handleDownloadQrPng() {
    const canvas = qrWrapperRef.current?.querySelector('canvas');
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${referenceCode}-qr-claim-stub.png`;
    link.click();
  }

  function handlePrintStub() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  return (
    <div className="print-only-sheet overflow-hidden rounded-xl border border-[#BFDBFE] bg-white shadow-sm">
      {/* Official Civic Stub Header */}
      <div className="border-b border-[#DBEAFE] bg-gradient-to-r from-[#EFF6FF] via-white to-[#EFF6FF] px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BarangayLogo size="md" priority />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Official Digital Claim Stub
              </p>
              <h2 className="text-sm font-bold text-[#0F172A] sm:text-base">
                {BARANGAY_INFO.name}
              </h2>
              <p className="text-xs text-slate-500">
                {BARANGAY_INFO.municipality}
              </p>
            </div>
          </div>

          <CertificateStatusBadge status={status} size="sm" />
        </div>
      </div>

      {/* Main Stub Body */}
      <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 md:grid-cols-[1fr_auto] md:items-center">
        {/* Left Details */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Reference Code
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="font-mono text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
                  {referenceCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyReference}
                  aria-label="Copy reference code"
                  className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Resident Name
              </dt>
              <dd className="mt-0.5 font-semibold text-[#0F172A]">
                {residentName}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">
                Assigned Sitio
              </dt>
              <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                {sitio}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">
                Certificate Type
              </dt>
              <dd className="mt-0.5 font-semibold text-[#0F172A]">
                {certMeta.label}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">
                Estimated Fee &amp; Pickup
              </dt>
              <dd className="mt-0.5 font-semibold text-[#0F172A]">
                {formatPeso(feeAmount)}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({pickupPreference === 'gcash_upload' ? 'GCash' : 'Walk-in'})
                </span>
              </dd>
            </div>

            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">
                Date Filed &middot; Pickup Method
              </dt>
              <dd className="mt-0.5 text-xs text-slate-600">
                {formatFullDateTime(createdAt)} &middot;{' '}
                {PICKUP_PREFERENCE_META[pickupPreference].label}
              </dd>
            </div>
          </dl>

          {remarks && status !== 'rejected' && (
            <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A8A]">
              <p className="font-semibold">Barangay Hall Pickup Note:</p>
              <p className="mt-0.5">{remarks}</p>
            </div>
          )}
        </div>

        {/* Right QR Code Panel */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#93C5FD] bg-[#F8FAFC] p-4 text-center">
          <div
            ref={qrWrapperRef}
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs"
          >
            <QRCodeCanvas
              value={verificationUrl}
              size={156}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
              includeMargin={false}
            />
          </div>
          <div className="mt-2.5 flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
            Scan to Verify Authenticity
          </div>
          <p className="mt-0.5 max-w-[180px] truncate font-mono text-xs text-slate-500">
            {verifyPath}
          </p>
        </div>
      </div>

      {/* Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6">
        <Link
          href={verifyPath}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open Public Verification Page
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadQrPng}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
            Save QR PNG
          </button>
          <button
            type="button"
            onClick={handlePrintStub}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
          >
            <Printer className="h-3.5 w-3.5" />
            Download / Print Claim Stub
          </button>
        </div>
      </div>
    </div>
  );
}
