'use client';

import { useRef, useState, useTransition } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  MapPin,
  Megaphone,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  deleteAnnouncementAction,
  saveAnnouncementAction,
  toggleAnnouncementPinAction,
} from '@/app/actions/community';
import {
  ANNOUNCEMENT_CATEGORY_META,
  BARANGAY_SITIOS,
  KONSEHAL_ALLOWED_CATEGORIES,
} from '@/lib/constants/barangay';
import type {
  Announcement,
  AnnouncementCategory,
  UserRole,
} from '@/types/database';
import { cn, formatRelativeDate } from '@/lib/utils';

const ALL_CATEGORIES: AnnouncementCategory[] = [
  'general',
  'ayuda',
  'utility_advisory',
  'health',
  'emergency',
];

interface AdminAnnouncementsPublisherProps {
  initialAnnouncements: Announcement[];
  userRole: UserRole;
  assignedSitio?: string | null;
  isLive: boolean;
}

export function AdminAnnouncementsPublisher({
  initialAnnouncements,
  userRole,
  assignedSitio = null,
  isLive,
}: AdminAnnouncementsPublisherProps) {
  const allowedCategories =
    userRole === 'konsehal' ? KONSEHAL_ALLOWED_CATEGORIES : ALL_CATEGORIES;
  const isSitioLocked = userRole === 'konsehal' && Boolean(assignedSitio);

  const [items, setItems] = useState<Announcement[]>(initialAnnouncements);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>(
    allowedCategories[0]
  );
  const [targetSitio, setTargetSitio] = useState<string>(
    isSitioLocked && assignedSitio ? assignedSitio : 'all'
  );
  const [isPinned, setIsPinned] = useState(false);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] =
    useState<Announcement | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory(allowedCategories[0]);
    setTargetSitio('all');
    setIsPinned(false);
    setExistingImageUrl(null);
    setRemoveImage(false);
    setBannerFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function startEdit(item: Announcement) {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setCategory(item.category);
    setTargetSitio(item.target_sitio ?? 'all');
    setIsPinned(item.is_pinned);
    setExistingImageUrl(item.image_url);
    setRemoveImage(false);
    setBannerFile(null);
    setError(null);
    setSuccess(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (content.trim().length < 5) {
      setError('Content must be at least 5 characters.');
      return;
    }

    if (!isLive) {
      const nowIso = new Date().toISOString();
      if (editingId) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? {
                ...item,
                title: title.trim(),
                content: content.trim(),
                category,
                target_sitio: targetSitio === 'all' ? null : targetSitio,
                is_pinned: isPinned,
                updated_at: nowIso,
              }
              : item
          )
        );
        setSuccess('Preview updated! Connect Supabase to persist.');
      } else {
        const created: Announcement = {
          id: `preview-notice-${Date.now()}`,
          title: title.trim(),
          content: content.trim(),
          category,
          target_sitio: targetSitio === 'all' ? null : targetSitio,
          image_url: null,
          author_id: 'preview-official',
          is_pinned: isPinned,
          created_at: nowIso,
          updated_at: nowIso,
        };
        setItems((prev) => [created, ...prev]);
        setSuccess('Preview published! Connect Supabase to persist.');
      }
      resetForm();
      return;
    }

    const fd = new FormData();
    if (editingId) fd.set('id', editingId);
    fd.set('title', title.trim());
    fd.set('content', content.trim());
    fd.set('category', category);
    fd.set('target_sitio', targetSitio);
    fd.set('is_pinned', String(isPinned));
    if (existingImageUrl) fd.set('existing_image_url', existingImageUrl);
    if (removeImage) fd.set('remove_image', 'true');
    if (bannerFile) fd.set('banner_image', bannerFile);

    startTransition(async () => {
      const result = await saveAnnouncementAction(fd);
      if (result.error || !result.announcement) {
        setError(result.error || 'Could not save announcement.');
        return;
      }

      const saved = result.announcement;
      setItems((prev) => {
        const exists = prev.some((x) => x.id === saved.id);
        const updatedList = exists
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev];
        return updatedList.sort(
          (a, b) =>
            Number(b.is_pinned) - Number(a.is_pinned) ||
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
      setSuccess(
        editingId
          ? 'Announcement updated successfully.'
          : 'Announcement published to residents!'
      );
      resetForm();
    });
  }

  function handleTogglePin(item: Announcement) {
    setError(null);
    const nextPinned = !item.is_pinned;

    if (!isLive) {
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, is_pinned: nextPinned } : x))
      );
      return;
    }

    startTransition(async () => {
      const res = await toggleAnnouncementPinAction(item.id, nextPinned);
      if (res.error) {
        setError(res.error);
        return;
      }
      setItems((prev) =>
        prev
          .map((x) => (x.id === item.id ? { ...x, is_pinned: nextPinned } : x))
          .sort(
            (a, b) =>
              Number(b.is_pinned) - Number(a.is_pinned) ||
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
          )
      );
    });
  }

  function confirmDelete(item: Announcement) {
    setError(null);
    if (!isLive) {
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      if (editingId === item.id) resetForm();
      setPendingDeleteItem(null);
      return;
    }

    startTransition(async () => {
      const res = await deleteAnnouncementAction(item.id);
      if (res.error) {
        setError(res.error);
        setPendingDeleteItem(null);
        return;
      }
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      if (editingId === item.id) resetForm();
      setPendingDeleteItem(null);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      {/* Publisher Form */}
      <section className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
              {editingId ? (
                <Edit3 className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                {editingId ? 'Edit Announcement' : 'Publish New Announcement'}
              </h2>
              <p className="text-xs text-slate-500">
                Appears instantly in resident Sitio feeds.
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="ann-title"
              className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
            >
              Headline / Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="ann-title"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., ORMECO Scheduled Power Interruption — Ilaya 1"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          {/* Category Badge Picker */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#0F172A]">
              Category Badge <span className="text-rose-500">*</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {allowedCategories.map((cat) => {
                const meta = ANNOUNCEMENT_CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                      active
                        ? 'border-[#3B82F6] bg-[#DBEAFE] text-[#1D4ED8] ring-2 ring-[#DBEAFE]'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-[#93C5FD]'
                    )}
                  >
                    <span
                      className={cn('h-1.5 w-1.5 rounded-full', meta.dotClass)}
                    />
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Sitio Selector + Pin Toggle */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ann-sitio"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Target Audience (Sitio)
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3B82F6]" />
                <select
                  id="ann-sitio"
                  value={isSitioLocked && assignedSitio ? assignedSitio : targetSitio}
                  disabled={isSitioLocked}
                  onChange={(e) => setTargetSitio(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE] disabled:bg-slate-50"
                >
                  {!isSitioLocked && (
                    <option value="all">All Sitios (Barangay-wide)</option>
                  )}
                  {BARANGAY_SITIOS.map((sitio) => (
                    <option key={sitio} value={sitio}>
                      {sitio} Only
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                  ▾
                </span>
              </div>
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#3B82F6] focus:ring-[#3B82F6]"
                />
                <Pin className="h-3.5 w-3.5 text-[#3B82F6]" />
                Pin to Top Banner
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="ann-content"
              className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
            >
              Announcement Details <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="ann-content"
              required
              minLength={5}
              maxLength={4000}
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Include exact schedule, location, requirements, and contact instructions..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          {/* Optional Banner Image Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="ann-banner"
                className="text-xs font-semibold text-[#0F172A]"
              >
                Banner Image (Optional)
              </label>
              <span className="text-xs text-slate-500">
                Public bucket &middot; Max 5 MB
              </span>
            </div>

            <input
              ref={fileInputRef}
              id="ann-banner"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                setBannerFile(e.target.files?.[0] ?? null);
                setRemoveImage(false);
              }}
              className="sr-only"
            />

            {bannerFile ? (
              <div className="flex items-center justify-between rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-3 py-2 text-xs">
                <span className="truncate font-semibold text-[#0F172A]">
                  {bannerFile.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBannerFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="rounded p-1 text-slate-500 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : existingImageUrl && !removeImage ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="truncate text-slate-600">
                  Existing banner attached
                </span>
                <button
                  type="button"
                  onClick={() => setRemoveImage(true)}
                  className="font-semibold text-rose-600 hover:underline"
                >
                  Remove Banner
                </button>
              </div>
            ) : (
              <label
                htmlFor="ann-banner"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 py-3 text-xs font-semibold text-slate-600 transition-colors hover:border-[#3B82F6] hover:text-[#2563EB]"
              >
                <ImagePlus className="h-4 w-4 text-[#3B82F6]" />
                Upload Graphic / Advisory Poster
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving Announcement...
              </>
            ) : (
              <>
                <Megaphone className="h-4 w-4" />
                {editingId ? 'Save Changes' : 'Publish Announcement'}
              </>
            )}
          </button>
        </form>
      </section>

      {/* Published Announcements List */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-[#0F172A]">
            Published Advisories
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            {items.length} posts
          </span>
        </div>

        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No announcements published yet. Create your first Sitio notice on
            the left.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const catMeta = ANNOUNCEMENT_CATEGORY_META[item.category];
              return (
                <div key={item.id} className="space-y-2 py-4 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.is_pinned && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2 py-0.5 text-xs font-bold text-[#1D4ED8]">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold',
                        catMeta.badgeClass
                      )}
                    >
                      {catMeta.shortLabel}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {item.target_sitio ?? 'All Sitios'}
                    </span>
                    <span className="ml-auto text-xs text-slate-500">
                      {formatRelativeDate(item.created_at)}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-[#0F172A]">
                    {item.title}
                  </p>
                  <p className="line-clamp-2 text-xs text-slate-600">
                    {item.content}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleTogglePin(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-[#93C5FD] hover:text-[#1D4ED8]"
                    >
                      {item.is_pinned ? (
                        <>
                          <PinOff className="h-3 w-3" />
                          Unpin
                        </>
                      ) : (
                        <>
                          <Pin className="h-3 w-3" />
                          Pin
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-[#93C5FD] hover:text-[#1D4ED8]"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setPendingDeleteItem(item)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDeleteItem)}
        onClose={() => setPendingDeleteItem(null)}
        onConfirm={() => {
          if (pendingDeleteItem) confirmDelete(pendingDeleteItem);
        }}
        title="Delete Barangay Announcement?"
        description={
          pendingDeleteItem
            ? `Remove "${pendingDeleteItem.title}" from the resident portal feed? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Announcement"
        isConfirming={isPending}
      />
    </div>
  );
}
