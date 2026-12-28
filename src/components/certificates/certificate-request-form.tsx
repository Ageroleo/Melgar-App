'use client';

import { useActionState, useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  HeartHandshake,
  Home,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  createCertificateRequestAction,
  type CreateCertificateActionState,
} from '@/app/actions/certificates';
import {
  BARANGAY_SITIOS,
  BUSINESS_TYPES,
  CERTIFICATE_TYPE_META,
  PICKUP_PREFERENCE_META,
} from '@/lib/constants/barangay';
import type {
  CertificateType,
  PickupPreference,
  Sitio,
} from '@/types/database';
import { cn } from '@/lib/utils';

const CERTIFICATE_CARDS: Array<{
  type: CertificateType;
  icon: React.ComponentType<{ className?: string }>;
  highlight: string;
}> = [
    {
      type: 'barangay_clearance',
      icon: FileCheck2,
      highlight: 'Employment · Postal ID · Police/NBI',
    },
    {
      type: 'indigency',
      icon: HeartHandshake,
      highlight: 'Medical · Financial · Scholarship · Legal',
    },
    {
      type: 'residency',
      icon: Home,
      highlight: 'Proof of stay in the Barangay',
    },
    {
      type: 'business_clearance',
      icon: Building2,
      highlight: 'Store & commercial permit clearance',
    },
    {
      type: 'first_time_jobseeker',
      icon: GraduationCap,
      highlight: 'RA 11261 fee waiver certification',
    },
  ];

interface CertificateRequestFormProps {
  initialType?: CertificateType;
  residentSitio?: Sitio;
}

const initialState: CreateCertificateActionState = {};

export function CertificateRequestForm({
  initialType = 'barangay_clearance',
  residentSitio = BARANGAY_SITIOS[0],
}: CertificateRequestFormProps) {
  const [state, formAction, isPending] = useActionState(
    createCertificateRequestAction,
    initialState
  );

  const [selectedType, setSelectedType] =
    useState<CertificateType>(initialType);
  const [purpose, setPurpose] = useState('');
  const [pickupPreference, setPickupPreference] =
    useState<PickupPreference>('walk_in_cash');
  const [ftjsChecked, setFtjsChecked] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeMeta = CERTIFICATE_TYPE_META[selectedType];

  function handleClearFile() {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  return (
    <form
      action={formAction}
      className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start"
    >
      {/* Hidden input synced to selected certificate card */}
      <input type="hidden" name="certificate_type" value={selectedType} />

      {/* Left Main Form Column */}
      <div className="space-y-6">
        {state.error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{state.error}</span>
          </div>
        )}

        {/* Step 1: Certificate Selector Card Grid */}
        <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
                Step 1 of 3
              </p>
              <h2
                id="cert-type-heading"
                className="text-base font-bold text-[#0F172A] sm:text-lg"
              >
                Select Certificate Type
              </h2>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="cert-type-heading"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {CERTIFICATE_CARDS.map(({ type, icon: Icon, highlight }) => {
              const meta = CERTIFICATE_TYPE_META[type];
              const isSelected = selectedType === type;

              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedType(type)}
                  className={cn(
                    'flex flex-col justify-between rounded-xl border p-4 text-left transition-all',
                    isSelected
                      ? 'border-[#3B82F6] bg-[#EFF6FF]/80 ring-2 ring-[#DBEAFE]'
                      : 'border-slate-200/90 bg-white hover:border-[#93C5FD] hover:bg-slate-50/70'
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-xl',
                          isSelected
                            ? 'bg-[#3B82F6] text-white'
                            : 'bg-[#DBEAFE] text-[#2563EB]'
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-bold',
                          meta.isFree
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-700'
                        )}
                      >
                        {meta.fee}
                      </span>
                    </div>

                    <h3 className="mt-3 text-sm font-bold text-[#0F172A]">
                      {meta.label}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {highlight}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100/90 pt-2.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {meta.processingTime}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Selected
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Request Details & Conditional Fields */}
        <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
              Step 2 of 3
            </p>
            <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
              Purpose &amp; Supporting Details
            </h2>
          </div>

          {/* Suggested Purpose Chips */}
          <div className="space-y-2">
            <label
              htmlFor="purpose"
              className="block text-sm font-semibold text-[#0F172A]"
            >
              Purpose of Certificate <span className="text-rose-500">*</span>
            </label>

            <div className="flex flex-wrap gap-1.5">
              {activeMeta.suggestedPurposes.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPurpose(suggestion)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                    purpose === suggestion
                      ? 'border-[#3B82F6] bg-[#DBEAFE] text-[#1D4ED8]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-[#93C5FD] hover:text-[#1D4ED8]'
                  )}
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <textarea
              id="purpose"
              name="purpose"
              required
              minLength={3}
              maxLength={500}
              rows={3}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Briefly state where or why this certificate will be used..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          {/* Conditional Fields: Barangay Business Clearance */}
          {selectedType === 'business_clearance' && (
            <div className="space-y-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
                <Briefcase className="h-4 w-4 text-[#3B82F6]" />
                Business Establishment Information
              </div>

              <div>
                <label
                  htmlFor="business_name"
                  className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                >
                  Registered Business / Store Name{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="business_name"
                  name="business_name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="e.g., Nanay Rosa Sari-Sari Store"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="business_type"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Business Type / Category{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="business_type"
                    name="business_type"
                    required
                    defaultValue={BUSINESS_TYPES[0]}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  >
                    {BUSINESS_TYPES.map((bType) => (
                      <option key={bType} value={bType}>
                        {bType}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="business_sitio"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Business Location (Sitio){' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <select
                      id="business_sitio"
                      name="business_sitio"
                      required
                      defaultValue={residentSitio}
                      className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                    >
                      {BARANGAY_SITIOS.map((sitio) => (
                        <option key={sitio} value={sitio}>
                          {sitio}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                      ▾
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Conditional Checkbox: First-Time Jobseeker (RA 11261) */}
          {selectedType === 'first_time_jobseeker' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  name="first_time_jobseeker_confirmed"
                  required
                  checked={ftjsChecked}
                  onChange={(e) => setFtjsChecked(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-emerald-400 text-[#3B82F6] focus:ring-[#3B82F6]"
                />
                <span className="text-xs leading-relaxed text-emerald-950">
                  <span className="block font-bold text-emerald-900">
                    RA 11261 First-Time Jobseeker Eligibility Attestation *
                  </span>
                  I certify that I am a Filipino citizen actively seeking
                  employment for the first time, have resided in this Barangay
                  for at least six (6) months, and have not previously availed
                  of the First-Time Jobseekers Assistance Act (RA 11261) fee
                  waiver.
                </span>
              </label>
            </div>
          )}

          {/* Auto-free banner for Indigency */}
          {selectedType === 'indigency' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                <span className="font-semibold">Fee Automatically Waived (Free / ₱0):</span>{' '}
                Certificates of Indigency are issued free of charge by the
                Barangay Hall for medical, financial, scholarship, and legal
                assistance.
              </p>
            </div>
          )}
        </section>

        {/* Step 3: Pickup Preference & Supporting Valid ID Attachment */}
        <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
              Step 3 of 3
            </p>
            <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
              Pickup Preference &amp; Supporting ID
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              ['walk_in_cash', 'gcash_upload'] as readonly PickupPreference[]
            ).map((pref) => {
              const meta = PICKUP_PREFERENCE_META[pref];
              const isSelected = pickupPreference === pref;
              const Icon = pref === 'walk_in_cash' ? Wallet : CreditCard;

              return (
                <label
                  key={pref}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all',
                    isSelected
                      ? 'border-[#3B82F6] bg-[#EFF6FF]/75 ring-2 ring-[#DBEAFE]'
                      : 'border-slate-200 bg-white hover:border-[#93C5FD]'
                  )}
                >
                  <input
                    type="radio"
                    name="pickup_preference"
                    value={pref}
                    checked={isSelected}
                    onChange={() => setPickupPreference(pref)}
                    className="mt-1 h-4 w-4 text-[#3B82F6] focus:ring-[#3B82F6]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                      <Icon className="h-4 w-4 text-[#3B82F6]" />
                      <span>{meta.label}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {meta.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Optional Valid ID / Proof Attachment */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="valid_id_file"
                className="text-sm font-semibold text-[#0F172A]"
              >
                Upload Valid ID or Supporting Proof
              </label>
              <span
                id="valid-id-file-hint"
                className="text-xs text-slate-500 tabular-nums"
              >
                Optional &middot; Max 5 MB
              </span>
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4">
              <input
                ref={fileInputRef}
                id="valid_id_file"
                name="valid_id_file"
                type="file"
                aria-describedby="valid-id-file-hint"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />

              {selectedFile ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-white px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-5 w-5 shrink-0 text-[#3B82F6]" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {(selectedFile.size / 1024).toFixed(0)} KB &middot;
                        Stored privately in certificate-attachments
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    aria-label="Remove uploaded file"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="valid_id_file"
                  className="flex cursor-pointer flex-col items-center justify-center py-3 text-center"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                    Tap to upload Valid ID, Cedula, or GCash Receipt
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    JPEG, PNG, WebP, or PDF up to 5 MB &mdash; stored securely
                    in a private Barangay bucket.
                  </p>
                </label>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Right Sticky Summary Card */}
      <aside className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs lg:sticky lg:top-24 sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
              Request Summary
            </p>
            <h3 className="mt-0.5 text-base font-bold text-[#0F172A]">
              {activeMeta.shortLabel}
            </h3>
          </div>
          <span
            className={cn(
              'rounded-full px-3 py-1 text-xs font-bold',
              activeMeta.isFree
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-[#DBEAFE] text-[#1D4ED8]'
            )}
          >
            {activeMeta.fee}
          </span>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span>Processing Estimate</span>
            <span className="font-semibold text-[#0F172A]">
              {activeMeta.processingTime}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>Pickup / Payment</span>
            <span className="font-semibold text-[#0F172A]">
              {pickupPreference === 'gcash_upload'
                ? 'GCash Upload'
                : 'Walk-in Cash'}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
            <span className="font-semibold text-[#0F172A]">Estimated Fee</span>
            <span
              className={cn(
                'text-base font-extrabold',
                activeMeta.isFree ? 'text-emerald-700' : 'text-[#0F172A]'
              )}
            >
              {activeMeta.fee}
            </span>
          </div>
        </div>

        {/* Processing Steps */}
        <div className="mt-5 rounded-xl bg-[#F8FAFC] p-4">
          <p className="text-xs font-bold text-[#0F172A]">What happens next?</p>
          <ol className="mt-2.5 space-y-2">
            {activeMeta.processingSteps.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#1D4ED8]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <button
          type="submit"
          disabled={
            isPending ||
            (selectedType === 'first_time_jobseeker' && !ftjsChecked)
          }
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating Reference &amp; QR Stub...
            </>
          ) : (
            <>
              <FileCheck2 className="h-4 w-4" />
              Submit Certificate Request
            </>
          )}
        </button>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
          Auto-generates QR verification token
        </p>
      </aside>
    </form>
  );
}
