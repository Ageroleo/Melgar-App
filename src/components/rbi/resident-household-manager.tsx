'use client';

import { useState, useTransition } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Edit3,
  Home,
  Loader2,
  MapPin,
  Plus,
  Save,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ModalDialog } from '@/components/ui/modal-dialog';
import {
  deleteHouseholdMemberAction,
  saveHouseholdAction,
  saveHouseholdMemberAction,
} from '@/app/actions/rbi-health';
import {
  BARANGAY_SITIOS,
  CIVIL_STATUS_OPTIONS,
  HOUSING_TYPE_META,
  RELATIONSHIP_META,
} from '@/lib/constants/barangay';
import type {
  Household,
  HouseholdMember,
  HouseholdRelationship,
  HousingType,
  PersonSex,
  Sitio,
} from '@/types/database';
import { calculateAge, cn } from '@/lib/utils';

interface ResidentHouseholdManagerProps {
  initialHousehold: Household | null;
  initialMembers: HouseholdMember[];
  defaultSitio: Sitio;
  defaultAddress: string;
  defaultHeadName: string;
  isLive: boolean;
}

interface MemberFormState {
  id?: string;
  full_name: string;
  relationship_to_head: HouseholdRelationship;
  birthdate: string;
  sex: PersonSex;
  civil_status: string;
  occupation: string;
  is_senior_citizen: boolean;
  is_pwd: boolean;
  is_solo_parent: boolean;
  is_pregnant_lactating: boolean;
  is_out_of_school_youth: boolean;
}

const EMPTY_MEMBER: MemberFormState = {
  full_name: '',
  relationship_to_head: 'child',
  birthdate: '2000-01-01',
  sex: 'male',
  civil_status: 'Single',
  occupation: '',
  is_senior_citizen: false,
  is_pwd: false,
  is_solo_parent: false,
  is_pregnant_lactating: false,
  is_out_of_school_youth: false,
};

export function ResidentHouseholdManager({
  initialHousehold,
  initialMembers,
  defaultSitio,
  defaultAddress,
  defaultHeadName,
  isLive,
}: ResidentHouseholdManagerProps) {
  const [household, setHousehold] = useState<Household | null>(initialHousehold);
  const [members, setMembers] = useState<HouseholdMember[]>(initialMembers);
  const [pendingDeleteMember, setPendingDeleteMember] =
    useState<HouseholdMember | null>(null);

  // Household form state
  const [address, setAddress] = useState(
    initialHousehold?.house_number_street ?? defaultAddress
  );
  const [sitio, setSitio] = useState<Sitio>(
    initialHousehold?.sitio ?? defaultSitio
  );
  const [housingType, setHousingType] = useState<HousingType>(
    initialHousehold?.housing_type ?? 'owned'
  );
  const [is4Ps, setIs4Ps] = useState<boolean>(
    initialHousehold?.is_4ps_beneficiary ?? false
  );
  const [hhError, setHhError] = useState<string | null>(null);
  const [hhSuccess, setHhSuccess] = useState<string | null>(null);

  // Member modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [memberForm, setMemberForm] = useState<MemberFormState>(EMPTY_MEMBER);
  const [memberError, setMemberError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  function handleSaveHousehold(e: React.FormEvent) {
    e.preventDefault();
    setHhError(null);
    setHhSuccess(null);

    if (address.trim().length < 2) {
      setHhError('Please enter your house number and street.');
      return;
    }

    if (!isLive) {
      const nowIso = new Date().toISOString();
      setHousehold((prev) => ({
        id: prev?.id ?? 'preview-hh-1',
        household_head_id: prev?.household_head_id ?? 'preview-user',
        house_number_street: address.trim(),
        sitio,
        housing_type: housingType,
        is_4ps_beneficiary: is4Ps,
        verification_status: prev?.verification_status ?? 'unverified',
        verified_by: prev?.verified_by ?? null,
        created_at: prev?.created_at ?? nowIso,
        updated_at: nowIso,
      }));
      setHhSuccess('Preview household saved! Connect Supabase to persist.');
      return;
    }

    startTransition(async () => {
      const res = await saveHouseholdAction({
        house_number_street: address,
        sitio,
        housing_type: housingType,
        is_4ps_beneficiary: is4Ps,
      });

      if (res.error || !res.household) {
        setHhError(res.error || 'Could not save household profile.');
        return;
      }

      setHousehold(res.household);
      setHhSuccess('Household census profile saved successfully.');
    });
  }

  function openAddMemberModal() {
    setMemberError(null);
    const hasHead = members.some((m) => m.relationship_to_head === 'head');
    setMemberForm({
      ...EMPTY_MEMBER,
      full_name: hasHead ? '' : defaultHeadName,
      relationship_to_head: hasHead ? 'child' : 'head',
    });
    setModalOpen(true);
  }

  function openEditMemberModal(member: HouseholdMember) {
    setMemberError(null);
    setMemberForm({
      id: member.id,
      full_name: member.full_name,
      relationship_to_head: member.relationship_to_head,
      birthdate: member.birthdate,
      sex: member.sex,
      civil_status: member.civil_status,
      occupation: member.occupation ?? '',
      is_senior_citizen: member.is_senior_citizen,
      is_pwd: member.is_pwd,
      is_solo_parent: member.is_solo_parent,
      is_pregnant_lactating: member.is_pregnant_lactating,
      is_out_of_school_youth: member.is_out_of_school_youth,
    });
    setModalOpen(true);
  }

  function handleSaveMember(e: React.FormEvent) {
    e.preventDefault();
    setMemberError(null);

    if (!household) {
      setMemberError('Save your Household Address & Sitio profile first.');
      return;
    }

    if (!isLive) {
      const nowIso = new Date().toISOString();
      if (memberForm.id) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === memberForm.id
              ? {
                ...m,
                ...memberForm,
                id: memberForm.id!,
                household_id: household.id,
                occupation: memberForm.occupation.trim() || null,
                is_pregnant_lactating:
                  memberForm.sex === 'female'
                    ? memberForm.is_pregnant_lactating
                    : false,
              }
              : m
          )
        );
      } else {
        setMembers((prev) => [
          ...prev,
          {
            ...memberForm,
            id: `preview-mem-${Date.now()}`,
            household_id: household.id,
            occupation: memberForm.occupation.trim() || null,
            is_pregnant_lactating:
              memberForm.sex === 'female'
                ? memberForm.is_pregnant_lactating
                : false,
            created_at: nowIso,
          },
        ]);
      }
      setModalOpen(false);
      return;
    }

    startTransition(async () => {
      const res = await saveHouseholdMemberAction({
        id: memberForm.id,
        household_id: household.id,
        full_name: memberForm.full_name,
        relationship_to_head: memberForm.relationship_to_head,
        birthdate: memberForm.birthdate,
        sex: memberForm.sex,
        civil_status: memberForm.civil_status,
        occupation: memberForm.occupation || null,
        is_senior_citizen: memberForm.is_senior_citizen,
        is_pwd: memberForm.is_pwd,
        is_solo_parent: memberForm.is_solo_parent,
        is_pregnant_lactating: memberForm.is_pregnant_lactating,
        is_out_of_school_youth: memberForm.is_out_of_school_youth,
      });

      if (res.error || !res.member) {
        setMemberError(res.error || 'Could not save household member.');
        return;
      }

      const saved = res.member;
      setMembers((prev) => {
        const exists = prev.some((m) => m.id === saved.id);
        return exists
          ? prev.map((m) => (m.id === saved.id ? saved : m))
          : [...prev, saved];
      });
      setModalOpen(false);
    });
  }

  function confirmDeleteMember(member: HouseholdMember) {
    if (!isLive) {
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setPendingDeleteMember(null);
      return;
    }

    startTransition(async () => {
      const res = await deleteHouseholdMemberAction(member.id);
      if (!res.error) {
        setMembers((prev) => prev.filter((m) => m.id !== member.id));
      }
      setPendingDeleteMember(null);
    });
  }

  const isVerified = household?.verification_status === 'verified';

  return (
    <div className="space-y-6">
      {/* Household Census Address & Status Card */}
      <section className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB]">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
                My Household Census Record
              </h2>
              <p className="text-xs text-slate-500">
                Used by the Barangay Hall for calamity rescue priority and ayuda
                masterlists.
              </p>
            </div>
          </div>

          {household ? (
            isVerified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <BadgeCheck className="h-4 w-4" />
                Verified RBI Record
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                <Clock className="h-4 w-4" />
                Pending Barangay Secretary Verification
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              Not Yet Registered in RBI
            </span>
          )}
        </div>

        <form onSubmit={handleSaveHousehold} className="mt-5 space-y-4">
          {hhError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{hhError}</span>
            </div>
          )}

          {hhSuccess && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{hhSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hh-address"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                House No. &amp; Street Address{' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                id="hh-address"
                type="text"
                required
                minLength={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g., Blk 4 Lot 12, Sampaguita St."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              />
            </div>

            <div>
              <label
                htmlFor="hh-sitio"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Sitio <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3B82F6]" />
                <select
                  id="hh-sitio"
                  value={sitio}
                  onChange={(e) => setSitio(e.target.value as Sitio)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                >
                  {BARANGAY_SITIOS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                  ▾
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hh-housing"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
              >
                Housing Tenure Type
              </label>
              <select
                id="hh-housing"
                value={housingType}
                onChange={(e) => setHousingType(e.target.value as HousingType)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
              >
                {(Object.keys(HOUSING_TYPE_META) as HousingType[]).map((ht) => (
                  <option key={ht} value={ht}>
                    {HOUSING_TYPE_META[ht]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={is4Ps}
                  onChange={(e) => setIs4Ps(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#3B82F6]"
                />
                Active DSWD 4Ps Beneficiary Household
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {household ? 'Update Household Profile' : 'Create Household Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Household Members & Vulnerability Badges */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Household Members ({members.length})
              </h2>
              <p className="text-xs text-slate-500">
                Include all family members residing in this household and flag
                any priority sectors.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!household}
            onClick={openAddMemberModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            Add Member
          </button>
        </div>

        {!household ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-500">
            Save your Household Address &amp; Sitio above first to begin adding
            household members.
          </div>
        ) : members.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No household members listed yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add yourself as Household Head and include your spouse, children,
              or senior parents.
            </p>
            <button
              type="button"
              onClick={openAddMemberModal}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#DBEAFE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#BFDBFE]"
            >
              <Plus className="h-4 w-4" />
              Add First Member
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {members.map((member) => {
              const age = calculateAge(member.birthdate);
              const badges: Array<{ label: string; cls: string }> = [];
              if (member.is_senior_citizen) {
                badges.push({
                  label: 'Senior Citizen',
                  cls: 'bg-sky-50 text-sky-800 border-sky-200',
                });
              }
              if (member.is_pwd) {
                badges.push({
                  label: 'PWD',
                  cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                });
              }
              if (member.is_solo_parent) {
                badges.push({
                  label: 'Solo Parent',
                  cls: 'bg-amber-50 text-amber-800 border-amber-200',
                });
              }
              if (member.is_pregnant_lactating) {
                badges.push({
                  label: 'Pregnant / Lactating',
                  cls: 'bg-pink-50 text-pink-700 border-pink-200',
                });
              }
              if (member.is_out_of_school_youth) {
                badges.push({
                  label: 'OSY',
                  cls: 'bg-violet-50 text-violet-700 border-violet-200',
                });
              }

              return (
                <article
                  key={member.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/85 bg-[#F8FAFC]/70 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-xs font-bold text-[#1D4ED8]">
                          {RELATIONSHIP_META[member.relationship_to_head]}
                        </span>
                        <h3 className="mt-1.5 text-sm font-bold text-[#0F172A]">
                          {member.full_name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditMemberModal(member)}
                          aria-label={`Edit ${member.full_name}`}
                          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-transparent p-2 text-slate-500 transition-colors hover:border-slate-200 hover:bg-white hover:text-[#2563EB]"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setPendingDeleteMember(member)}
                          aria-label={`Remove ${member.full_name}`}
                          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-transparent p-2 text-slate-500 transition-colors hover:border-rose-200 hover:bg-white hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {age !== null ? `${age} yrs` : member.birthdate} &middot;{' '}
                      <span className="capitalize">{member.sex}</span> &middot;{' '}
                      {member.civil_status}
                      {member.occupation ? ` · ${member.occupation}` : ''}
                    </p>

                    {badges.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {badges.map((b) => (
                          <span
                            key={b.label}
                            className={cn(
                              'rounded-full border px-2 py-0.5 text-xs font-bold',
                              b.cls
                            )}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Member Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        ariaLabelledBy="member-modal-title"
        panelClassName="max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h1
            id="member-modal-title"
            className="text-base font-bold text-[#0F172A]"
          >
            {memberForm.id ? 'Edit Household Member' : 'Add Household Member'}
          </h1>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSaveMember} className="space-y-4 p-5">
          {memberError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {memberError}
            </div>
          )}

          <div>
            <label
              htmlFor="member-full-name"
              className="mb-1 block text-xs font-semibold text-[#0F172A]"
            >
              Full Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="member-full-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={memberForm.full_name}
              onChange={(e) =>
                setMemberForm((prev) => ({
                  ...prev,
                  full_name: e.target.value,
                }))
              }
              placeholder="First M. Last Name"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="member-relationship"
                className="mb-1 block text-xs font-semibold text-[#0F172A]"
              >
                Relationship <span aria-hidden="true">*</span>
              </label>
              <select
                id="member-relationship"
                value={memberForm.relationship_to_head}
                onChange={(e) =>
                  setMemberForm((prev) => ({
                    ...prev,
                    relationship_to_head: e.target
                      .value as HouseholdRelationship,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none"
              >
                {(
                  Object.keys(RELATIONSHIP_META) as HouseholdRelationship[]
                ).map((rel) => (
                  <option key={rel} value={rel}>
                    {RELATIONSHIP_META[rel]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="member-birthdate"
                className="mb-1 block text-xs font-semibold text-[#0F172A]"
              >
                Birthdate <span aria-hidden="true">*</span>
              </label>
              <input
                id="member-birthdate"
                type="date"
                required
                value={memberForm.birthdate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  const computedAge = calculateAge(nextDate);
                  setMemberForm((prev) => ({
                    ...prev,
                    birthdate: nextDate,
                    is_senior_citizen:
                      computedAge !== null && computedAge >= 60
                        ? true
                        : prev.is_senior_citizen,
                  }));
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="member-sex"
                className="mb-1 block text-xs font-semibold text-[#0F172A]"
              >
                Sex <span aria-hidden="true">*</span>
              </label>
              <select
                id="member-sex"
                value={memberForm.sex}
                onChange={(e) =>
                  setMemberForm((prev) => ({
                    ...prev,
                    sex: e.target.value as PersonSex,
                    is_pregnant_lactating:
                      e.target.value === 'female'
                        ? prev.is_pregnant_lactating
                        : false,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="member-civil-status"
                className="mb-1 block text-xs font-semibold text-[#0F172A]"
              >
                Civil Status
              </label>
              <select
                id="member-civil-status"
                value={memberForm.civil_status}
                onChange={(e) =>
                  setMemberForm((prev) => ({
                    ...prev,
                    civil_status: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none"
              >
                {CIVIL_STATUS_OPTIONS.map((cs) => (
                  <option key={cs} value={cs}>
                    {cs}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="member-occupation"
              className="mb-1 block text-xs font-semibold text-[#0F172A]"
            >
              Occupation / Student Status (Optional)
            </label>
            <input
              id="member-occupation"
              type="text"
              value={memberForm.occupation}
              onChange={(e) =>
                setMemberForm((prev) => ({
                  ...prev,
                  occupation: e.target.value,
                }))
              }
              placeholder="e.g., Farmer, College Student, Market Vendor"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          {/* Priority Sector / Vulnerability Checkboxes */}
          <fieldset className="space-y-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-3.5">
            <legend className="px-1 text-xs font-bold text-[#1D4ED8]">
              Sector &amp; Vulnerability Flags (Calamity / Ayuda Priority)
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={memberForm.is_senior_citizen}
                  onChange={(e) =>
                    setMemberForm((prev) => ({
                      ...prev,
                      is_senior_citizen: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-[#3B82F6]"
                />
                Senior Citizen (60+)
              </label>
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={memberForm.is_pwd}
                  onChange={(e) =>
                    setMemberForm((prev) => ({
                      ...prev,
                      is_pwd: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-[#3B82F6]"
                />
                Person with Disability (PWD)
              </label>
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={memberForm.is_solo_parent}
                  onChange={(e) =>
                    setMemberForm((prev) => ({
                      ...prev,
                      is_solo_parent: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-[#3B82F6]"
                />
                Solo Parent
              </label>
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={memberForm.is_out_of_school_youth}
                  onChange={(e) =>
                    setMemberForm((prev) => ({
                      ...prev,
                      is_out_of_school_youth: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded text-[#3B82F6]"
                />
                Out-of-School Youth (OSY)
              </label>
              {memberForm.sex === 'female' && (
                <label className="flex items-center gap-2 font-medium text-[#0F172A] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={memberForm.is_pregnant_lactating}
                    onChange={(e) =>
                      setMemberForm((prev) => ({
                        ...prev,
                        is_pregnant_lactating: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded text-[#3B82F6]"
                  />
                  Pregnant or Lactating Mother
                </label>
              )}
            </div>
          </fieldset>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {memberForm.id ? 'Save Changes' : 'Add to Household'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(pendingDeleteMember)}
        onClose={() => setPendingDeleteMember(null)}
        onConfirm={() => {
          if (pendingDeleteMember) confirmDeleteMember(pendingDeleteMember);
        }}
        title="Remove Household Member?"
        description={
          pendingDeleteMember
            ? `Remove ${pendingDeleteMember.full_name} from your Barangay RBI Household Census list?`
            : ''
        }
        confirmLabel="Remove Member"
        isConfirming={isPending}
      />
    </div>
  );
}
