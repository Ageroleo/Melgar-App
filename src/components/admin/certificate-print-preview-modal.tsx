'use client';

import { useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Printer, ShieldCheck, X } from 'lucide-react';
import { BarangayLogo } from '@/components/ui/barangay-logo';
import { ModalDialog } from '@/components/ui/modal-dialog';
import {
  BARANGAY_INFO,
  CERTIFICATE_TYPE_META,
} from '@/lib/constants/barangay';
import {
  parseBusinessDetails,
  type CertificateRequestWithResident,
} from '@/types/database';
import { formatOfficialDate, formatPeso } from '@/lib/utils';

interface CertificatePrintPreviewModalProps {
  request: CertificateRequestWithResident | null;
  onClose: () => void;
}

function getDocumentHeading(
  type: CertificateRequestWithResident['certificate_type']
): string {
  switch (type) {
    case 'barangay_clearance':
      return 'BARANGAY CLEARANCE';
    case 'indigency':
      return 'CERTIFICATE OF INDIGENCY';
    case 'residency':
      return 'CERTIFICATE OF RESIDENCY';
    case 'business_clearance':
      return 'BARANGAY BUSINESS CLEARANCE';
    case 'first_time_jobseeker':
      return 'BARANGAY CERTIFICATION (FIRST-TIME JOBSEEKER — RA 11261)';
  }
}

export function CertificatePrintPreviewModal({
  request,
  onClose,
}: CertificatePrintPreviewModalProps) {
  const [origin, setOrigin] = useState(
    process.env.NEXT_PUBLIC_SITE_URL || ''
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  if (!request) return null;

  const residentName = request.resident?.full_name || 'Barangay Resident';
  const residentSitio = request.resident?.sitio || 'Balunbon';
  const residentAddress = request.resident?.address
    ? `${request.resident.address}, ${residentSitio}`
    : residentSitio;
  const businessDetails = parseBusinessDetails(request.business_details);
  const issueDate = formatOfficialDate(
    request.released_at || request.updated_at || request.created_at
  );
  const verifyUrl = origin
    ? `${origin}/verify/${request.qr_token}`
    : `/verify/${request.qr_token}`;
  const typeMeta = CERTIFICATE_TYPE_META[request.certificate_type];

  function handlePrint() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  return (
    <ModalDialog
      open={Boolean(request)}
      onClose={onClose}
      placement="document"
      ariaLabel="Printable Official Certificate Preview"
      dialogClassName="print-dialog"
      panelClassName="max-w-[840px] space-y-4 print:max-w-none print:space-y-0"
    >
        {/* Modal Control Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-md">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              Official Certificate Print Preview (A4 / Letter)
            </p>
            <p className="text-xs text-slate-500">
              {request.reference_code} &middot; {typeMeta.label}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
            >
              <Printer className="h-4 w-4" />
              Print Certificate
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </div>
        </div>

        {/* Printable A4 / Letter Document Sheet */}
        <div className="print-only-sheet mx-auto rounded-xl border border-slate-200 bg-white p-8 text-[#0F172A] shadow-xl sm:p-12 print:rounded-none print:border-0 print:p-6 print:shadow-none">
          {/* Official Republic / Barangay Letterhead */}
          <div className="flex items-center justify-between border-b-2 border-[#0F172A] pb-5">
            <BarangayLogo size="xl" priority />

            <div className="px-4 text-center">
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500">
                Republic of the Philippines
              </p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                {BARANGAY_INFO.municipality}
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold uppercase tracking-tight text-[#0F172A] sm:text-2xl">
                {BARANGAY_INFO.name}
              </h1>
              <p className="mt-0.5 text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">
                Office of the Punong Barangay
              </p>
            </div>

            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-center text-[9px] font-semibold uppercase text-slate-400">
              <span>Official</span>
              <span>Dry Seal</span>
            </div>
          </div>

          {/* Document Title */}
          <div className="mt-8 text-center">
            <h2 className="inline-block border-b-2 border-[#3B82F6] pb-1 text-lg font-extrabold tracking-wide text-[#0F172A] sm:text-xl">
              {getDocumentHeading(request.certificate_type)}
            </h2>
            <p className="mt-2 font-mono text-xs text-slate-500">
              Control / Reference No.:{' '}
              <span className="font-bold text-[#0F172A]">
                {request.reference_code}
              </span>
            </p>
          </div>

          {/* Formal Civic Certification Body */}
          <div className="mt-8 space-y-5 text-sm leading-7 text-slate-800 sm:text-[15px]">
            <p className="font-semibold uppercase tracking-wide text-[#0F172A]">
              TO WHOM IT MAY CONCERN:
            </p>

            {request.certificate_type === 'business_clearance' &&
            businessDetails ? (
              <>
                <p className="indent-8">
                  This is to certify that{' '}
                  <strong className="uppercase text-[#0F172A]">
                    {businessDetails.business_name}
                  </strong>
                  , classified under{' '}
                  <strong>{businessDetails.business_type}</strong>, owned and
                  operated by{' '}
                  <strong className="uppercase text-[#0F172A]">
                    {residentName}
                  </strong>{' '}
                  and located at{' '}
                  <strong>
                    {businessDetails.business_sitio}, {BARANGAY_INFO.name},{' '}
                    {BARANGAY_INFO.municipality}
                  </strong>
                  , is hereby granted this Barangay Business Clearance to
                  operate in accordance with existing barangay ordinances.
                </p>
                <p className="indent-8">
                  This clearance is issued upon request of the owner for{' '}
                  <strong>{request.purpose}</strong> and is valid unless revoked
                  for cause.
                </p>
              </>
            ) : request.certificate_type === 'indigency' ? (
              <>
                <p className="indent-8">
                  This is to certify that{' '}
                  <strong className="uppercase text-[#0F172A]">
                    {residentName}
                  </strong>
                  , of legal age and a bona fide resident of{' '}
                  <strong>
                    {residentAddress}, {BARANGAY_INFO.name},{' '}
                    {BARANGAY_INFO.municipality}
                  </strong>
                  , belongs to an indigent family in this barangay and has
                  limited financial capacity.
                </p>
                <p className="indent-8">
                  This Certificate of Indigency is issued free of charge (₱0.00)
                  upon the request of the above-named resident strictly for{' '}
                  <strong>{request.purpose}</strong>.
                </p>
              </>
            ) : request.certificate_type === 'first_time_jobseeker' ? (
              <>
                <p className="indent-8">
                  This is to certify that{' '}
                  <strong className="uppercase text-[#0F172A]">
                    {residentName}
                  </strong>
                  , a resident of{' '}
                  <strong>
                    {residentAddress}, {BARANGAY_INFO.name},{' '}
                    {BARANGAY_INFO.municipality}
                  </strong>{' '}
                  for at least six (6) months, is a qualified availing citizen
                  under{' '}
                  <strong>
                    Republic Act No. 11261 (First-Time Jobseekers Assistance
                    Act)
                  </strong>
                  .
                </p>
                <p className="indent-8">
                  The bearer is entitled to one-time waiver of government fees
                  and charges for pre-employment documents. Purpose:{' '}
                  <strong>{request.purpose}</strong>. Issued free of charge
                  (₱0.00).
                </p>
              </>
            ) : request.certificate_type === 'residency' ? (
              <>
                <p className="indent-8">
                  This is to certify that{' '}
                  <strong className="uppercase text-[#0F172A]">
                    {residentName}
                  </strong>{' '}
                  is a bona fide resident of{' '}
                  <strong>
                    {residentAddress}, {BARANGAY_INFO.name},{' '}
                    {BARANGAY_INFO.municipality}
                  </strong>
                  , and is actively recorded in our Barangay Registry of
                  Inhabitants (RBI).
                </p>
                <p className="indent-8">
                  This certification is issued upon the request of the
                  above-named person for{' '}
                  <strong>{request.purpose}</strong>.
                </p>
              </>
            ) : (
              <>
                <p className="indent-8">
                  This is to certify that{' '}
                  <strong className="uppercase text-[#0F172A]">
                    {residentName}
                  </strong>
                  , a bona fide resident of{' '}
                  <strong>
                    {residentAddress}, {BARANGAY_INFO.name},{' '}
                    {BARANGAY_INFO.municipality}
                  </strong>
                  , is known to be of good moral character, a law-abiding
                  citizen, and has no derogatory record or pending Katarungang
                  Pambarangay case on file as of this date.
                </p>
                <p className="indent-8">
                  This Barangay Clearance is issued upon request of the
                  interested party for{' '}
                  <strong>{request.purpose}</strong>.
                </p>
              </>
            )}

            <p className="indent-8">
              Issued this <strong>{issueDate}</strong> at the Office of the
              Punong Barangay, {BARANGAY_INFO.name},{' '}
              {BARANGAY_INFO.municipality}.
            </p>
          </div>

          {/* Signature Block */}
          <div className="mt-12 grid grid-cols-2 gap-8 pt-4">
            <div className="text-center">
              <div className="mx-auto mt-10 w-52 border-t border-slate-800 pt-1.5">
                <p className="text-xs font-bold uppercase text-[#0F172A]">
                  Barangay Secretary
                </p>
                <p className="text-[11px] text-slate-500">
                  Attested &amp; Verified (RBI)
                </p>
              </div>
            </div>

            <div className="text-center">
              <div className="mx-auto mt-10 w-52 border-t border-slate-800 pt-1.5">
                <p className="text-xs font-bold uppercase text-[#0F172A]">
                  Hon. Punong Barangay
                </p>
                <p className="text-[11px] text-slate-500">
                  {BARANGAY_INFO.name}
                </p>
              </div>
            </div>
          </div>

          {/* QR Authenticity Footer */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
            <div className="space-y-1 text-xs text-slate-500">
              <div className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8]">
                <ShieldCheck className="h-4 w-4 text-[#3B82F6]" />
                Digitally Verifiable Barangay Issuance
              </div>
              <p>
                Fee Collected:{' '}
                <strong className="text-[#0F172A]">
                  {formatPeso(request.fee_amount)}
                </strong>
              </p>
              <p>
                Scan QR code with any phone camera to verify record authenticity
                online.
              </p>
              <p className="font-mono text-[10px] text-slate-400">
                Token: {request.qr_token}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-2">
              <QRCodeCanvas
                value={verifyUrl}
                size={96}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0F172A"
              />
            </div>
          </div>
        </div>
    </ModalDialog>
  );
}
