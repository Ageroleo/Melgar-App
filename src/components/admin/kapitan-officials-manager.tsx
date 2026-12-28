'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { ModalDialog } from '@/components/ui/modal-dialog';
import { updateOfficialAssignmentAction } from '@/app/actions/officials';
import {
  BARANGAY_COMMITTEES,
  BARANGAY_SITIOS,
  isOfficialRole,
  ROLE_META,
} from '@/lib/constants/barangay';
import type { Profile, Sitio, UserRole } from '@/types/database';
import { cn, getInitials } from '@/lib/utils';

interface KapitanOfficialsManagerProps {
  initialProfiles: Profile[];
  currentUserId: string | null;
  isConfigured: boolean;
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'kapitan', label: 'Punong Barangay (Kapitan)' },
  { value: 'secretary', label: 'Barangay Secretary' },
  { value: 'treasurer', label: 'Barangay Treasurer' },
  { value: 'konsehal', label: 'Barangay Konsehal (Sitio Assigned)' },
  { value: 'resident', label: 'Resident (Revoke Official Role)' },
];

export function KapitanOfficialsManager({
  initialProfiles,
  currentUserId,
  isConfigured,
}: KapitanOfficialsManagerProps) {
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<
    'officials' | 'konsehals' | 'all' | 'residents'
  >('officials');
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);

  // Modal form fields
  const [formRole, setFormRole] = useState<UserRole>('konsehal');
  const [formAssignedSitio, setFormAssignedSitio] = useState<Sitio | ''>(
    'Balunbon'
  );
  const [formCommittee, setFormCommittee] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const sitioAssignments = useMemo(() => {
    return BARANGAY_SITIOS.map((sitio) => {
      const assigned = profiles.filter(
        (p) =>
          p.role === 'konsehal' &&
          p.assigned_sitio === sitio &&
          p.is_active !== false
      );
      return { sitio, assigned };
    });
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (filterTab === 'officials' && !isOfficialRole(p.role)) return false;
      if (filterTab === 'konsehals' && p.role !== 'konsehal') return false;
      if (filterTab === 'residents' && p.role !== 'resident') return false;

      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.committee_name ?? '').toLowerCase().includes(q) ||
        (p.assigned_sitio ?? '').toLowerCase().includes(q) ||
        p.sitio.toLowerCase().includes(q) ||
        ROLE_META[p.role].label.toLowerCase().includes(q)
      );
    });
  }, [profiles, search, filterTab]);

  function openEditor(target: Profile) {
    setEditingProfile(target);
    setFormRole(target.role);
    setFormAssignedSitio(
      target.assigned_sitio ?? (target.sitio as Sitio) ?? 'Balunbon'
    );
    setFormCommittee(target.committee_name ?? '');
    setFormIsActive(target.is_active !== false);
    setFeedback(null);
  }

  function handleSaveAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProfile) return;

    if (formRole === 'konsehal' && !formAssignedSitio) {
      setFeedback({
        type: 'error',
        message: 'Please choose an assigned Sitio (Balunbon–Bonifacio) for this Konsehal.',
      });
      return;
    }

    if (!isConfigured) {
      setProfiles((prev) =>
        prev.map((item) =>
          item.id === editingProfile.id
            ? {
                ...item,
                role: formRole,
                assigned_sitio:
                  formRole === 'konsehal'
                    ? (formAssignedSitio as Sitio)
                    : null,
                committee_name:
                  formRole === 'resident'
                    ? null
                    : formCommittee.trim() || null,
                is_active: formIsActive,
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message: `Preview updated: ${editingProfile.full_name} is now ${ROLE_META[formRole].shortLabel}${formRole === 'konsehal' ? ` (${formAssignedSitio})` : ''}. Connect Supabase to persist.`,
      });
      setEditingProfile(null);
      return;
    }

    startTransition(async () => {
      const result = await updateOfficialAssignmentAction({
        profileId: editingProfile.id,
        role: formRole,
        assignedSitio:
          formRole === 'konsehal' ? (formAssignedSitio as Sitio) : null,
        committeeName: formRole === 'resident' ? null : formCommittee.trim(),
        isActive: formIsActive,
      });

      if (result.error) {
        setFeedback({ type: 'error', message: result.error });
        return;
      }

      if (result.profile) {
        setProfiles((prev) =>
          prev.map((item) =>
            item.id === result.profile!.id ? result.profile! : item
          )
        );
      }

      setFeedback({
        type: 'success',
        message: `Saved official assignment for ${editingProfile.full_name}.`,
      });
      setEditingProfile(null);
    });
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 7-Sitio Konsehal Coverage Grid */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              7-Sitio Konsehal Coverage Map
            </h2>
            <p className="text-xs text-slate-500">
              Each Konsehal&apos;s Row-Level Security (RLS) access to Sitio
              complaints and emergencies is strictly bound to the Sitio shown
              below.
            </p>
          </div>
          <span className="rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
            {sitioAssignments.filter((s) => s.assigned.length > 0).length} / 7
            Sitios Covered
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sitioAssignments.map(({ sitio, assigned }) => {
            const primary = assigned[0];
            return (
              <div
                key={sitio}
                className={cn(
                  'rounded-xl border p-3.5 transition-colors',
                  primary
                    ? 'border-[#DBEAFE] bg-[#F8FAFC]'
                    : 'border-amber-200 bg-amber-50/50'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8]">
                    <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                    {sitio}
                  </span>
                  {primary ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      Assigned
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-2.5 w-2.5" />
                      Vacant
                    </span>
                  )}
                </div>

                {primary ? (
                  <div className="mt-2.5">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {primary.full_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {primary.committee_name || 'No committee set'}
                    </p>
                    <button
                      type="button"
                      onClick={() => openEditor(primary)}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6] hover:text-[#1D4ED8] hover:underline"
                    >
                      <Edit3 className="h-3 w-3" />
                      Reassign / Edit
                    </button>
                  </div>
                ) : (
                  <p className="mt-2.5 text-xs text-amber-800">
                    No active Konsehal assigned. Select an account below to
                    assign to {sitio}.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Roster Search, Filters & Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['officials', 'Barangay Officials'],
                ['konsehals', '7 Konsehals'],
                ['residents', 'Residents'],
                ['all', 'All Accounts'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterTab(key)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  filterTab === key
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <search className="relative w-full sm:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              aria-label="Search officials and residents by name, Sitio, or committee"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, Sitio, committee..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
            />
          </search>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Barangay officials and residents directory"
          className="overflow-x-auto overscroll-x-contain"
        >
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">
              Barangay Officials and Resident Accounts Roster
            </caption>
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="px-5 py-3.5">Official / Resident</th>
                <th scope="col" className="px-4 py-3.5">Role</th>
                <th scope="col" className="px-4 py-3.5">Assigned Sitio</th>
                <th scope="col" className="px-4 py-3.5">Committee / Office</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProfiles.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    {profiles.length === 0
                      ? 'No barangay officials or resident profiles found yet.'
                      : 'No accounts match your current filter.'}
                  </td>
                </tr>
              ) : (
                filteredProfiles.map((item) => {
                  const active = item.is_active !== false;
                  const isSelf = currentUserId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#1D4ED8]">
                            {getInitials(item.full_name)}
                          </div>
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {item.full_name}{' '}
                              {isSelf && (
                                <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500">
                              {item.contact_number || 'No phone'} &middot; Home:{' '}
                              {item.sitio}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                            ROLE_META[item.role].badgeClass
                          )}
                        >
                          {ROLE_META[item.role].shortLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#0F172A]">
                        {item.role === 'konsehal' ? (
                          item.assigned_sitio ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-semibold text-[#1D4ED8]">
                              <MapPin className="h-3 w-3" />
                              {item.assigned_sitio}
                            </span>
                          ) : (
                            <span className="text-amber-700">Unassigned</span>
                          )
                        ) : item.role === 'resident' ? (
                          <span className="text-slate-500">—</span>
                        ) : (
                          <span className="text-slate-600">All 7 Sitios</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {item.committee_name || (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {active ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <UserCheck className="h-3 w-3" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            <UserX className="h-3 w-3" />
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditor(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit Role & Sitio Assignment Modal */}
      <ModalDialog
        open={Boolean(editingProfile)}
        onClose={() => setEditingProfile(null)}
        ariaLabelledBy="assign-modal-title"
        panelClassName="max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        {editingProfile && (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Kapitan RBAC Assignment
                </span>
                <h1
                  id="assign-modal-title"
                  className="mt-1.5 text-lg font-bold text-[#0F172A]"
                >
                  {editingProfile.full_name}
                </h1>
                <p className="text-xs text-slate-500">
                  Update Sangguniang Barangay role, Sitio jurisdiction,
                  committee, or active status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="assign-role"
                  className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                >
                  Official Role
                </label>
                <select
                  id="assign-role"
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {formRole === 'konsehal' && (
                <div>
                  <label
                    htmlFor="assign-sitio"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Assigned Sitio Jurisdiction (Required for Konsehal)
                  </label>
                  <select
                    id="assign-sitio"
                    value={formAssignedSitio}
                    onChange={(e) =>
                      setFormAssignedSitio(e.target.value as Sitio)
                    }
                    required
                    className="w-full rounded-xl border border-[#93C5FD] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  >
                    {BARANGAY_SITIOS.map((sitio) => (
                      <option key={sitio} value={sitio}>
                        {sitio}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formRole !== 'resident' && (
                <div>
                  <label
                    htmlFor="assign-committee"
                    className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                  >
                    Committee / Office Designation
                  </label>
                  <input
                    id="assign-committee"
                    type="text"
                    list="barangay-committees-list"
                    value={formCommittee}
                    onChange={(e) => setFormCommittee(e.target.value)}
                    placeholder="e.g., Peace & Order, Health & Sanitation"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                  />
                  <datalist id="barangay-committees-list">
                    {BARANGAY_COMMITTEES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              )}

              <label
                htmlFor="assign-active"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Account Active
                  </p>
                  <p className="text-xs text-slate-500">
                    Deactivated official accounts are immediately blocked from
                    accessing Barangay Hall workspaces.
                  </p>
                </div>
                <input
                  id="assign-active"
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#3B82F6] focus:ring-[#3B82F6]"
                />
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingProfile(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:opacity-65"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Save Assignment
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
