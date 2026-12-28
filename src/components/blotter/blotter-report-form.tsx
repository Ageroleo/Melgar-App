'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  FileWarning,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import {
  createBlotterReportAction,
  type CreateBlotterActionState,
} from '@/app/actions/blotter';
import { BARANGAY_SITIOS, BLOTTER_INCIDENT_TYPES } from '@/lib/constants/barangay';
import type { Sitio } from '@/types/database';

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_NARRATIVE_CHARS = 2500;

interface PhotoPreviewItem {
  file: File;
  previewUrl: string;
}

interface BlotterReportFormProps {
  defaultSitio?: Sitio;
}

const initialState: CreateBlotterActionState = {};

export function BlotterReportForm({
  defaultSitio = BARANGAY_SITIOS[0],
}: BlotterReportFormProps) {
  const [state, formAction, isPending] = useActionState(
    createBlotterReportAction,
    initialState
  );
  const [narrative, setNarrative] = useState('');
  const [photos, setPhotos] = useState<PhotoPreviewItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todayIso = new Date().toISOString().split('T')[0];

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [photos]);

  function syncFilesToInput(nextItems: PhotoPreviewItem[]) {
    if (!fileInputRef.current || typeof DataTransfer === 'undefined') return;
    const dt = new DataTransfer();
    nextItems.forEach((item) => dt.items.add(item.file));
    fileInputRef.current.files = dt.files;
  }

  function handleAddPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const incoming = Array.from(event.target.files ?? []);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setFileError(`Maximum of ${MAX_PHOTOS} evidence photos allowed.`);
      syncFilesToInput(photos);
      return;
    }

    const accepted: PhotoPreviewItem[] = [];
    for (const file of incoming.slice(0, remainingSlots)) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setFileError(
          `"${file.name}" skipped — only JPEG, PNG, or WebP images are accepted.`
        );
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setFileError(`"${file.name}" exceeds the 5 MB limit per photo.`);
        continue;
      }
      accepted.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (incoming.length > remainingSlots) {
      setFileError(
        `Only up to ${MAX_PHOTOS} photos can be attached per blotter report.`
      );
    }

    const updated = [...photos, ...accepted];
    setPhotos(updated);
    syncFilesToInput(updated);
  }

  function handleRemovePhoto(index: number) {
    setFileError(null);
    const target = photos[index];
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const updated = photos.filter((_, idx) => idx !== index);
    setPhotos(updated);
    syncFilesToInput(updated);
  }

  return (
    <form action={formAction} className="space-y-6">
      {/* Reassuring Confidentiality Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] p-4 text-sm text-[#1E3A8A]">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
          <Lock className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="font-bold text-[#0F172A]">
            Strictly Confidential Katarungang Pambarangay Filing
          </p>
          <p className="text-xs leading-relaxed text-slate-700">
            Your report and attached evidence photos are encrypted in transit
            and protected by strict Row Level Security. Only you, the{' '}
            <strong>Punong Barangay</strong>, the{' '}
            <strong>Barangay Secretary</strong>, and authorized{' '}
            <strong>Lupong Tagapamayapa</strong> officers can view this case.
            Other residents and Barangay Treasurer accounts have zero access.
          </p>
        </div>
      </div>

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{state.error}</span>
        </div>
      )}

      {/* Section 1: Incident Classification & Respondent */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
            Part 1 &middot; Incident &amp; Parties
          </p>
          <h2 className="text-base font-bold text-[#0F172A]">
            Nature of Incident &amp; Respondent Details
          </h2>
        </div>

        <div>
          <label
            htmlFor="incident_type"
            className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
          >
            Incident Category <span className="text-rose-500">*</span>
          </label>
          <select
            id="incident_type"
            name="incident_type"
            required
            defaultValue={BLOTTER_INCIDENT_TYPES[0]}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          >
            {BLOTTER_INCIDENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="respondent_name"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
            >
              Respondent Full Name / Alias{' '}
              <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="respondent_name"
                name="respondent_name"
                type="text"
                required
                minLength={2}
                maxLength={160}
                placeholder="Name of person involved"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="respondent_sitio"
              className="mb-1.5 flex items-center justify-between text-sm font-semibold text-[#0F172A]"
            >
              <span>Respondent Sitio</span>
              <span className="text-xs font-normal text-slate-500">
                Optional if unknown
              </span>
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <select
                id="respondent_sitio"
                name="respondent_sitio"
                defaultValue=""
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-8 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              >
                <option value="">Unknown / Outside Barangay</option>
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
      </section>

      {/* Section 2: Date, Time & Location */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
            Part 2 &middot; When &amp; Where
          </p>
          <h2 className="text-base font-bold text-[#0F172A]">
            Incident Date, Time &amp; Location
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="incident_date"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
            >
              Incident Date <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="incident_date"
                name="incident_date"
                type="date"
                required
                max={todayIso}
                defaultValue={todayIso}
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="incident_time"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
            >
              Approximate Time <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="incident_time"
                name="incident_time"
                type="time"
                required
                defaultValue="14:00"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="location_sitio"
              className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
            >
              Incident Sitio <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <select
                id="location_sitio"
                name="location_sitio"
                required
                defaultValue={defaultSitio}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-8 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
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

          <div>
            <label
              htmlFor="location_landmark"
              className="mb-1.5 flex items-center justify-between text-sm font-semibold text-[#0F172A]"
            >
              <span>Specific Landmark / Street</span>
              <span className="text-xs font-normal text-slate-500">
                Recommended
              </span>
            </label>
            <input
              id="location_landmark"
              name="location_landmark"
              type="text"
              maxLength={200}
              placeholder="e.g., Corner of Sampaguita St. near Sitio Chapel"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Statement Narrative & Multi-Photo Evidence */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
            Part 3 &middot; Statement &amp; Evidence
          </p>
          <h2 className="text-base font-bold text-[#0F172A]">
            Detailed Narrative &amp; Supporting Photos
          </h2>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="narrative"
              className="text-sm font-semibold text-[#0F172A]"
            >
              Complainant Statement <span className="text-rose-500">*</span>
            </label>
            <span className="text-xs font-medium text-slate-500">
              {narrative.length} / {MAX_NARRATIVE_CHARS} chars
            </span>
          </div>
          <textarea
            id="narrative"
            name="narrative"
            required
            minLength={20}
            maxLength={MAX_NARRATIVE_CHARS}
            rows={5}
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            placeholder="Describe what happened in chronological order, including witnesses present and any prior attempts to resolve the issue..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          />
          <p className="mt-1 text-xs text-slate-500">
            Minimum 20 characters. Please state factual dates, actions, and
            requested relief clearly.
          </p>
        </div>

        {/* Multi-Photo Uploader (Up to 3 images, max 5MB each) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="evidence_files"
              className="text-sm font-semibold text-[#0F172A]"
            >
              Evidence Photos (Up to 3 Images)
            </label>
            <span className="text-xs text-slate-500">
              {photos.length} / {MAX_PHOTOS} attached &middot; Max 5 MB each
            </span>
          </div>

          <input
            ref={fileInputRef}
            id="evidence_files"
            name="evidence_files"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleAddPhotos}
            className="sr-only"
          />

          {fileError && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{fileError}</span>
            </div>
          )}

          {photos.length < MAX_PHOTOS && (
            <label
              htmlFor="evidence_files"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-5 text-center transition-colors hover:border-[#3B82F6] hover:bg-[#EFF6FF]/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
                <ImagePlus className="h-5 w-5" />
              </div>
              <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                Tap to add photographic evidence
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                JPEG, PNG, or WebP (max 5 MB per photo) &mdash; stored in
                private <code className="font-mono">blotter-evidence</code>{' '}
                storage.
              </p>
            </label>
          )}

          {photos.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {photos.map((photo, idx) => (
                <div
                  key={photo.previewUrl}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="relative aspect-[4/3] w-full bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt={`Evidence preview ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      aria-label={`Remove ${photo.file.name}`}
                      className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="px-2.5 py-2 text-xs">
                    <p className="truncate font-semibold text-[#0F172A]">
                      {photo.file.name}
                    </p>
                    <p className="text-slate-500">
                      {(photo.file.size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Submit Bar */}
      <div className="flex flex-col-reverse gap-3 rounded-xl border border-[#DBEAFE] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#3B82F6]" />
          Auto-assigns a confidential case number (KP-2026-XXXX) upon filing.
        </p>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Filing Confidential Report...
            </>
          ) : (
            <>
              <FileWarning className="h-4 w-4" />
              Submit Confidential Blotter Report
            </>
          )}
        </button>
      </div>
    </form>
  );
}
