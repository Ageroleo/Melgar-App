'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquareWarning,
  Send,
  Trash2,
} from 'lucide-react';
import {
  submitComplaintAction,
  type SubmitComplaintActionState,
} from '@/app/actions/complaints';
import {
  BARANGAY_SITIOS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_CATEGORY_META,
  COMPLAINT_URGENCY_META,
} from '@/lib/constants/barangay';
import type { ComplaintUrgency, Sitio } from '@/types/database';
import { cn } from '@/lib/utils';

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DESC_CHARS = 2500;

interface PhotoPreviewItem {
  file: File;
  previewUrl: string;
}

interface ComplaintSubmitFormProps {
  defaultSitio?: Sitio;
}

const initialState: SubmitComplaintActionState = {};

const URGENCY_OPTIONS: ComplaintUrgency[] = ['low', 'normal', 'high', 'urgent'];

export function ComplaintSubmitForm({
  defaultSitio = BARANGAY_SITIOS[0],
}: ComplaintSubmitFormProps) {
  const [state, formAction, isPending] = useActionState(
    submitComplaintAction,
    initialState
  );
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<ComplaintUrgency>('normal');
  const [photos, setPhotos] = useState<PhotoPreviewItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      setFileError(`Maximum of ${MAX_PHOTOS} photos allowed.`);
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
      setFileError(`Only up to ${MAX_PHOTOS} photos can be attached.`);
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
    <form
      action={formAction}
      className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="border-b border-slate-100 pb-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A] sm:text-lg">
          <MessageSquareWarning className="h-5 w-5 text-[#3B82F6]" />
          Submit a Barangay Complaint
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Report road/drainage issues, broken streetlights, waste collection
          concerns, noise disturbances, or office service feedback directly to
          Barangay Hall and your assigned Sitio Konsehal.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{state.error}</span>
        </div>
      )}

      {/* Category & Sitio */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="complaint-category"
            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
          >
            Complaint Category <span className="text-rose-500">*</span>
          </label>
          <select
            id="complaint-category"
            name="category"
            required
            defaultValue="infrastructure_roads"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          >
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {COMPLAINT_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="complaint-sitio"
            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
          >
            Location Sitio <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3B82F6]" />
            <select
              id="complaint-sitio"
              name="location_sitio"
              required
              defaultValue={defaultSitio}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            >
              {BARANGAY_SITIOS.map((sitio) => (
                <option key={sitio} value={sitio}>
                  {sitio}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Subject & Specific Location */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="complaint-subject"
            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
          >
            Complaint Title / Subject <span className="text-rose-500">*</span>
          </label>
          <input
            id="complaint-subject"
            name="subject"
            type="text"
            required
            minLength={3}
            maxLength={180}
            placeholder="e.g., Busted streetlight near Ilaya 1 Chapel"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          />
        </div>

        <div>
          <label
            htmlFor="complaint-landmark"
            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
          >
            Street / Landmark (Optional)
          </label>
          <input
            id="complaint-landmark"
            name="specific_location"
            type="text"
            maxLength={180}
            placeholder="e.g., Sampaguita St. corner Mabini"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
          />
        </div>
      </div>

      {/* Urgency Level */}
      <div>
        <span className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
          Urgency Level
        </span>
        <input type="hidden" name="urgency" value={urgency} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {URGENCY_OPTIONS.map((level) => {
            const active = urgency === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setUrgency(level)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-xs font-semibold transition-all',
                  active
                    ? 'border-[#3B82F6] bg-[#EFF6FF] text-[#1D4ED8] ring-2 ring-[#DBEAFE]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                )}
              >
                {COMPLAINT_URGENCY_META[level].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Description */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="complaint-description"
            className="text-xs font-semibold text-[#0F172A]"
          >
            Detailed Complaint Description{' '}
            <span className="text-rose-500">*</span>
          </label>
          <span className="text-xs text-slate-500">
            {description.length} / {MAX_DESC_CHARS}
          </span>
        </div>
        <textarea
          id="complaint-description"
          name="description"
          required
          minLength={15}
          maxLength={MAX_DESC_CHARS}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain what is happening, how long it has been an issue, and how Barangay Hall or your Sitio Konsehal can help resolve it..."
          className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
        />
      </div>

      {/* Optional Supporting Photo Upload */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="complaint-photos"
            className="text-xs font-semibold text-[#0F172A]"
          >
            Supporting Photos (Optional, up to {MAX_PHOTOS})
          </label>
          <span className="text-xs text-slate-500">
            JPEG, PNG, WebP &middot; Max 5 MB each
          </span>
        </div>

        <input
          ref={fileInputRef}
          id="complaint-photos"
          name="photo_files"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={handleAddPhotos}
          className="sr-only"
        />

        <div className="flex flex-wrap items-center gap-3">
          {photos.length < MAX_PHOTOS && (
            <label
              htmlFor="complaint-photos"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#93C5FD] bg-[#EFF6FF]/60 px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]/70"
            >
              <ImagePlus className="h-4 w-4" />
              Attach Photo ({photos.length}/{MAX_PHOTOS})
            </label>
          )}
        </div>

        {fileError && (
          <p className="mt-2 text-xs font-medium text-rose-600">{fileError}</p>
        )}

        {photos.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {photos.map((item, idx) => (
              <div
                key={`${item.file.name}-${idx}`}
                className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.previewUrl}
                  alt={`Attachment ${idx + 1}`}
                  className="h-24 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(idx)}
                  aria-label="Remove attached photo"
                  className="absolute right-1.5 top-1.5 rounded-lg bg-slate-900/70 p-1 text-white transition-colors hover:bg-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          For formal neighbor disputes requiring Lupon mediation, use{' '}
          <Link
            href="/blotter/new"
            className="font-semibold text-[#3B82F6] hover:underline"
          >
            Incident &amp; Blotter
          </Link>
          .
        </p>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting Complaint...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit Complaint
            </>
          )}
        </button>
      </div>
    </form>
  );
}
