'use client';

import { useState, useTransition } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  deleteHotlineAction,
  saveHotlineAction,
} from '@/app/actions/community';
import { HOTLINE_CATEGORY_META } from '@/lib/constants/barangay';
import type { EmergencyHotlineRow, HotlineCategory } from '@/types/database';
import { cn } from '@/lib/utils';

const CATEGORIES: HotlineCategory[] = [
  'barangay',
  'medical',
  'rescue_fire',
  'police',
  'utility',
];

interface AdminHotlinesManagerProps {
  initialHotlines: EmergencyHotlineRow[];
  isLive: boolean;
}

export function AdminHotlinesManager({
  initialHotlines,
  isLive,
}: AdminHotlinesManagerProps) {
  const [hotlines, setHotlines] =
    useState<EmergencyHotlineRow[]>(initialHotlines);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [agencyName, setAgencyName] = useState('');
  const [category, setCategory] = useState<HotlineCategory>('barangay');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [secondaryNumber, setSecondaryNumber] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState<number>(50);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingDeleteHotline, setPendingDeleteHotline] =
    useState<EmergencyHotlineRow | null>(null);
  const [isPending, startTransition] = useTransition();

  function resetForm() {
    setEditingId(null);
    setAgencyName('');
    setCategory('barangay');
    setPhoneNumber('');
    setSecondaryNumber('');
    setDescription('');
    setSortOrder(50);
    setIsActive(true);
  }

  function startEdit(row: EmergencyHotlineRow) {
    setEditingId(row.id);
    setAgencyName(row.agency_name);
    setCategory(row.category);
    setPhoneNumber(row.phone_number);
    setSecondaryNumber(row.secondary_number ?? '');
    setDescription(row.description);
    setSortOrder(row.sort_order);
    setIsActive(row.is_active);
    setError(null);
    setSuccess(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isLive) {
      const nowIso = new Date().toISOString();
      if (editingId) {
        setHotlines((prev) =>
          prev
            .map((h) =>
              h.id === editingId
                ? {
                  ...h,
                  agency_name: agencyName.trim(),
                  category,
                  phone_number: phoneNumber.trim(),
                  secondary_number: secondaryNumber.trim() || null,
                  description: description.trim(),
                  sort_order: sortOrder,
                  is_active: isActive,
                  updated_at: nowIso,
                }
                : h
            )
            .sort((a, b) => a.sort_order - b.sort_order)
        );
        setSuccess('Preview updated! Connect Supabase to persist.');
      } else {
        const created: EmergencyHotlineRow = {
          id: `preview-hotline-${Date.now()}`,
          agency_name: agencyName.trim(),
          category,
          phone_number: phoneNumber.trim(),
          secondary_number: secondaryNumber.trim() || null,
          description: description.trim(),
          sort_order: sortOrder,
          is_active: isActive,
          created_at: nowIso,
          updated_at: nowIso,
        };
        setHotlines((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order)
        );
        setSuccess('Preview added! Connect Supabase to persist.');
      }
      resetForm();
      return;
    }

    startTransition(async () => {
      const res = await saveHotlineAction({
        id: editingId ?? undefined,
        agency_name: agencyName,
        category,
        phone_number: phoneNumber,
        secondary_number: secondaryNumber || null,
        description,
        sort_order: sortOrder,
        is_active: isActive,
      });

      if (res.error || !res.hotline) {
        setError(res.error || 'Could not save hotline.');
        return;
      }

      const saved = res.hotline;
      setHotlines((prev) => {
        const exists = prev.some((x) => x.id === saved.id);
        const list = exists
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [...prev, saved];
        return list.sort((a, b) => a.sort_order - b.sort_order);
      });
      setSuccess(
        editingId
          ? 'Emergency hotline updated.'
          : 'New emergency hotline added to directory.'
      );
      resetForm();
    });
  }

  function confirmDelete(row: EmergencyHotlineRow) {
    setError(null);
    if (!isLive) {
      setHotlines((prev) => prev.filter((x) => x.id !== row.id));
      if (editingId === row.id) resetForm();
      setPendingDeleteHotline(null);
      return;
    }

    startTransition(async () => {
      const res = await deleteHotlineAction(row.id);
      if (res.error) {
        setError(res.error);
        setPendingDeleteHotline(null);
        return;
      }
      setHotlines((prev) => prev.filter((x) => x.id !== row.id));
      if (editingId === row.id) resetForm();
      setPendingDeleteHotline(null);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      {/* Add / Edit Hotline Form */}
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
                {editingId ? 'Edit Emergency Hotline' : 'Add Emergency Hotline'}
              </h2>
              <p className="text-xs text-slate-500">
                Changes reflect immediately on /hotlines.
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
              Cancel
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
              htmlFor="hl-agency"
              className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
            >
              Agency / Desk Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="hl-agency"
              type="text"
              required
              minLength={2}
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              placeholder="e.g., MDRRMO Naujan Rescue & Ambulance"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hl-category"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="hl-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as HotlineCategory)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {HOTLINE_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="hl-sort"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Sort Order
              </label>
              <input
                id="hl-sort"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hl-phone"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Primary Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="hl-phone"
                type="text"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0917-555-0142"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>

            <div>
              <label
                htmlFor="hl-secondary"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Secondary Number (Optional)
              </label>
              <input
                id="hl-secondary"
                type="text"
                value={secondaryNumber}
                onChange={(e) => setSecondaryNumber(e.target.value)}
                placeholder="(043) 208-0142"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="hl-desc"
              className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
            >
              Description / Operating Hours{' '}
              <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="hl-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., 24/7 power outage & downed line emergency dispatch."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#3B82F6]"
            />
            Show publicly on Resident Emergency Hotlines page
          </label>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving Hotline...
              </>
            ) : (
              <>
                <Phone className="h-4 w-4" />
                {editingId ? 'Update Hotline' : 'Add Hotline to Directory'}
              </>
            )}
          </button>
        </form>
      </section>

      {/* Existing Hotlines Directory List */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-[#0F172A]">
            Configured Emergency Numbers
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            {hotlines.length} entries
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {hotlines.map((row) => {
            const catMeta = HOTLINE_CATEGORY_META[row.category];
            return (
              <div key={row.id} className="space-y-1.5 py-3.5 first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-xs font-semibold',
                      catMeta.badgeClass
                    )}
                  >
                    {catMeta.label}
                  </span>
                  {!row.is_active && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
                      Hidden
                    </span>
                  )}
                  <span className="ml-auto text-xs text-slate-500">
                    Order #{row.sort_order}
                  </span>
                </div>

                <p className="text-sm font-bold text-[#0F172A]">
                  {row.agency_name}
                </p>
                <p className="font-mono text-xs font-bold text-[#1D4ED8]">
                  {row.phone_number}
                  {row.secondary_number ? ` · ${row.secondary_number}` : ''}
                </p>
                <p className="text-xs text-slate-500">{row.description}</p>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => startEdit(row)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-[#93C5FD] hover:text-[#1D4ED8]"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setPendingDeleteHotline(row)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingDeleteHotline)}
        onClose={() => setPendingDeleteHotline(null)}
        onConfirm={() => {
          if (pendingDeleteHotline) confirmDelete(pendingDeleteHotline);
        }}
        title="Delete Emergency Hotline?"
        description={
          pendingDeleteHotline
            ? `Remove "${pendingDeleteHotline.agency_name}" (${pendingDeleteHotline.phone_number}) from the resident emergency directory?`
            : ''
        }
        confirmLabel="Delete Hotline"
        isConfirming={isPending}
      />
    </div>
  );
}
