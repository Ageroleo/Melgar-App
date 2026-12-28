'use server';

import { revalidatePath } from 'next/cache';
import {
  BARANGAY_SITIOS,
  compareSitios,
  isExecutiveRole,
  isStaffRole,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type {
  BhsAppointment,
  BhsAppointmentStatus,
  BhsSchedule,
  BhsServiceType,
  Household,
  HouseholdMember,
  HouseholdRelationship,
  HousingType,
  PersonSex,
  RbiVerificationStatus,
  Sitio,
} from '@/types/database';
import { calculateAge, toCsvString } from '@/lib/utils';

const ALLOWED_HOUSING_TYPES: readonly HousingType[] = [
  'owned',
  'rented',
  'living_with_relatives',
];

const ALLOWED_RELATIONSHIPS: readonly HouseholdRelationship[] = [
  'head',
  'spouse',
  'child',
  'parent',
  'sibling',
  'other',
];

const ALLOWED_BHS_SERVICES: readonly BhsServiceType[] = [
  'prenatal_checkup',
  'child_immunization',
  'bp_blood_sugar_monitoring',
  'general_consultation',
  'free_medicine_distribution',
];

// ============================================================================
// 1. DIGITAL RBI HOUSEHOLD & MEMBER ACTIONS
// ============================================================================

export interface SaveHouseholdInput {
  house_number_street: string;
  sitio: Sitio;
  housing_type: HousingType;
  is_4ps_beneficiary: boolean;
}

export async function saveHouseholdAction(
  input: SaveHouseholdInput
): Promise<{ error?: string; household?: Household }> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local to save your RBI household.',
    };
  }

  const address = input.house_number_street.trim();
  if (address.length < 2) {
    return { error: 'Please enter your house number and street address.' };
  }
  if (!BARANGAY_SITIOS.includes(input.sitio)) {
    return { error: 'Please select a valid Sitio.' };
  }
  if (!ALLOWED_HOUSING_TYPES.includes(input.housing_type)) {
    return { error: 'Please select a valid housing type.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Please sign in to save your household record.' };

  const { data: existing } = await supabase
    .from('households')
    .select('id')
    .eq('household_head_id', user.id)
    .maybeSingle();

  if (existing) {
    const { data, error } = await supabase
      .from('households')
      .update({
        house_number_street: address,
        sitio: input.sitio,
        housing_type: input.housing_type,
        is_4ps_beneficiary: input.is_4ps_beneficiary,
      })
      .eq('id', existing.id)
      .eq('household_head_id', user.id)
      .select('*')
      .single();

    if (error || !data) {
      return { error: error?.message || 'Unable to update household details.' };
    }

    revalidatePath('/household');
    revalidatePath('/admin/rbi');
    return { household: data };
  }

  const { data, error } = await supabase
    .from('households')
    .insert({
      household_head_id: user.id,
      house_number_street: address,
      sitio: input.sitio,
      housing_type: input.housing_type,
      is_4ps_beneficiary: input.is_4ps_beneficiary,
      verification_status: 'unverified',
    })
    .select('*')
    .single();

  if (error || !data) {
    return { error: error?.message || 'Unable to create household record.' };
  }

  revalidatePath('/household');
  revalidatePath('/admin/rbi');
  return { household: data };
}

export interface SaveHouseholdMemberInput {
  id?: string;
  household_id: string;
  full_name: string;
  relationship_to_head: HouseholdRelationship;
  birthdate: string;
  sex: PersonSex;
  civil_status: string;
  occupation?: string | null;
  is_senior_citizen: boolean;
  is_pwd: boolean;
  is_solo_parent: boolean;
  is_pregnant_lactating: boolean;
  is_out_of_school_youth: boolean;
}

export async function saveHouseholdMemberAction(
  input: SaveHouseholdMemberInput
): Promise<{ error?: string; member?: HouseholdMember }> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const fullName = input.full_name.trim();
  if (fullName.length < 2) {
    return { error: 'Please enter the member’s full name.' };
  }
  if (!ALLOWED_RELATIONSHIPS.includes(input.relationship_to_head)) {
    return { error: 'Please select a valid relationship to household head.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthdate)) {
    return { error: 'Please enter a valid birthdate.' };
  }
  if (input.sex !== 'male' && input.sex !== 'female') {
    return { error: 'Please select sex (male or female).' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: hh } = await supabase
    .from('households')
    .select('id, household_head_id')
    .eq('id', input.household_id)
    .maybeSingle();

  if (!hh || hh.household_head_id !== user.id) {
    return {
      error: 'Forbidden. You can only manage members in your own household.',
    };
  }

  const payload = {
    household_id: input.household_id,
    full_name: fullName,
    relationship_to_head: input.relationship_to_head,
    birthdate: input.birthdate,
    sex: input.sex,
    civil_status: input.civil_status.trim() || 'Single',
    occupation: (input.occupation ?? '').trim() || null,
    is_senior_citizen: input.is_senior_citizen,
    is_pwd: input.is_pwd,
    is_solo_parent: input.is_solo_parent,
    is_pregnant_lactating:
      input.sex === 'female' ? input.is_pregnant_lactating : false,
    is_out_of_school_youth: input.is_out_of_school_youth,
  };

  if (input.id) {
    const { data, error } = await supabase
      .from('household_members')
      .update(payload)
      .eq('id', input.id)
      .eq('household_id', input.household_id)
      .select('*')
      .single();

    if (error || !data) {
      return { error: error?.message || 'Unable to update household member.' };
    }

    revalidatePath('/household');
    revalidatePath('/admin/rbi');
    return { member: data };
  }

  const { data, error } = await supabase
    .from('household_members')
    .insert(payload)
    .select('*')
    .single();

  if (error || !data) {
    return { error: error?.message || 'Unable to add household member.' };
  }

  revalidatePath('/household');
  revalidatePath('/admin/rbi');
  return { member: data };
}

export async function deleteHouseholdMemberAction(
  memberId: string
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { error } = await supabase
    .from('household_members')
    .delete()
    .eq('id', memberId);

  if (error) return { error: error.message };

  revalidatePath('/household');
  revalidatePath('/admin/rbi');
  return {};
}

export async function verifyHouseholdAction(
  householdId: string,
  nextStatus: RbiVerificationStatus
): Promise<{ error?: string; verification_status?: RbiVerificationStatus }> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isExecutiveRole(profile?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Secretary or Punong Barangay may verify RBI household records.',
    };
  }

  const { data: updated, error } = await supabase
    .from('households')
    .update({
      verification_status: nextStatus,
      verified_by: nextStatus === 'verified' ? user.id : null,
    })
    .eq('id', householdId)
    .select('id, household_head_id, verification_status')
    .single();

  if (error || !updated) {
    return {
      error: error?.message || 'Unable to update RBI verification status.',
    };
  }

  await supabase
    .from('profiles')
    .update({ is_verified: nextStatus === 'verified' })
    .eq('id', updated.household_head_id);

  revalidatePath('/admin/rbi');
  revalidatePath('/admin/residents');
  revalidatePath('/household');
  return { verification_status: updated.verification_status };
}

export async function exportRbiCsvAction(): Promise<{
  error?: string;
  csv?: string;
  fileName?: string;
}> {
  if (!isSupabaseConfigured()) {
    return {
      error: 'Connect Supabase to export the live RBI CSV masterlist.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isExecutiveRole(profile?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Secretary or Kapitan may export the RBI masterlist.',
    };
  }

  const { data: households, error } = await supabase
    .from('households')
    .select(
      '*, head:profiles!households_household_head_id_fkey(full_name, contact_number), members:household_members(*)'
    )
    .order('sitio', { ascending: true });

  if (error || !households) {
    return { error: error?.message || 'Unable to load RBI data for export.' };
  }

  const headers = [
    'Sitio',
    'Household Head',
    'Contact Number',
    'House No. & Street',
    'Housing Type',
    '4Ps Beneficiary',
    'RBI Status',
    'Member Name',
    'Relationship',
    'Sex',
    'Birthdate',
    'Age',
    'Civil Status',
    'Occupation',
    'Senior Citizen',
    'PWD',
    'Solo Parent',
    'Pregnant/Lactating',
    'OSY',
  ];

  const rows: Array<Array<string | number | boolean | null>> = [];

  const sortedHouseholds = [...households].sort((a, b) =>
    compareSitios(
      (a as { sitio?: string }).sitio,
      (b as { sitio?: string }).sitio
    )
  );

  for (const hh of sortedHouseholds) {
    const head = (
      hh as unknown as {
        head?: { full_name?: string; contact_number?: string | null };
      }
    ).head;
    const members =
      (hh as unknown as { members?: HouseholdMember[] }).members ?? [];

    if (members.length === 0) {
      rows.push([
        hh.sitio,
        head?.full_name ?? 'Unknown',
        head?.contact_number ?? '',
        hh.house_number_street,
        hh.housing_type,
        hh.is_4ps_beneficiary ? 'Yes' : 'No',
        hh.verification_status,
        '(No members listed)',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ]);
      continue;
    }

    for (const m of members) {
      rows.push([
        hh.sitio,
        head?.full_name ?? 'Unknown',
        head?.contact_number ?? '',
        hh.house_number_street,
        hh.housing_type,
        hh.is_4ps_beneficiary ? 'Yes' : 'No',
        hh.verification_status,
        m.full_name,
        m.relationship_to_head,
        m.sex,
        m.birthdate,
        calculateAge(m.birthdate) ?? '',
        m.civil_status,
        m.occupation ?? '',
        m.is_senior_citizen ? 'Yes' : 'No',
        m.is_pwd ? 'Yes' : 'No',
        m.is_solo_parent ? 'Yes' : 'No',
        m.is_pregnant_lactating ? 'Yes' : 'No',
        m.is_out_of_school_youth ? 'Yes' : 'No',
      ]);
    }
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  return {
    csv: toCsvString(headers, rows),
    fileName: `barangay-rbi-masterlist-${dateStamp}.csv`,
  };
}

// ============================================================================
// 2. BARANGAY HEALTH STATION (BHS) SCHEDULER ACTIONS
// ============================================================================

export interface BookBhsAppointmentInput {
  schedule_id: string;
  patient_name: string;
  patient_sitio: Sitio;
  notes?: string | null;
}

export async function bookBhsAppointmentAction(
  input: BookBhsAppointmentInput
): Promise<{ error?: string; appointment?: BhsAppointment }> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local to book live clinic slots.',
    };
  }

  const patientName = input.patient_name.trim();
  if (patientName.length < 2) {
    return { error: 'Please enter the patient full name.' };
  }
  if (!BARANGAY_SITIOS.includes(input.patient_sitio)) {
    return { error: 'Please select a valid Sitio.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Please sign in to book a Barangay Health Station slot.' };
  }

  const [{ data: schedule }, { data: countRows }] = await Promise.all([
    supabase
      .from('bhs_schedules')
      .select('id, max_slots, is_active')
      .eq('id', input.schedule_id)
      .maybeSingle(),
    supabase.rpc('get_bhs_schedule_counts'),
  ]);

  if (!schedule || !schedule.is_active) {
    return { error: 'This BHS clinic schedule is closed or unavailable.' };
  }

  const bookedCount = Number(
    (countRows ?? []).find((c) => c.schedule_id === input.schedule_id)
      ?.booked_count ?? 0
  );

  if (bookedCount >= schedule.max_slots) {
    return {
      error: `All ${schedule.max_slots} slots for this clinic session are already filled.`,
    };
  }

  const { data, error } = await supabase
    .from('bhs_appointments')
    .insert({
      schedule_id: input.schedule_id,
      resident_id: user.id,
      patient_name: patientName,
      patient_sitio: input.patient_sitio,
      notes: (input.notes ?? '').trim() || null,
      status: 'booked',
    })
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        error: `${patientName} already has an active appointment booked for this clinic session.`,
      };
    }
    return { error: error?.message || 'Unable to book clinic slot.' };
  }

  revalidatePath('/health');
  revalidatePath('/admin/health');
  return { appointment: data };
}

export async function cancelBhsAppointmentAction(
  appointmentId: string
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { error } = await supabase
    .from('bhs_appointments')
    .update({ status: 'cancelled' })
    .eq('id', appointmentId)
    .eq('resident_id', user.id)
    .eq('status', 'booked');

  if (error) return { error: error.message };

  revalidatePath('/health');
  revalidatePath('/admin/health');
  return {};
}

export interface SaveBhsScheduleInput {
  service_type: BhsServiceType;
  title: string;
  schedule_date: string;
  start_time: string;
  end_time: string;
  max_slots: number;
  medicine_notes?: string | null;
}

export async function saveBhsScheduleAction(
  input: SaveBhsScheduleInput
): Promise<{ error?: string; schedule?: BhsSchedule }> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  if (!ALLOWED_BHS_SERVICES.includes(input.service_type)) {
    return { error: 'Please select a valid health service type.' };
  }
  if (input.title.trim().length < 3) {
    return { error: 'Please enter a clinic session title (min 3 chars).' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.schedule_date)) {
    return { error: 'Please select a valid schedule date.' };
  }
  if (
    !input.start_time ||
    !input.end_time ||
    input.end_time <= input.start_time
  ) {
    return { error: 'End time must be strictly after start time.' };
  }
  if (
    !Number.isFinite(input.max_slots) ||
    input.max_slots < 1 ||
    input.max_slots > 500
  ) {
    return { error: 'Max slots must be between 1 and 500.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isStaffRole(profile?.role) || profile?.role === 'treasurer') {
    return {
      error:
        'Forbidden. Only the Kapitan, Secretary, or assigned Konsehal may publish clinic schedules.',
    };
  }

  const { data, error } = await supabase
    .from('bhs_schedules')
    .insert({
      service_type: input.service_type,
      title: input.title.trim(),
      schedule_date: input.schedule_date,
      start_time: input.start_time,
      end_time: input.end_time,
      max_slots: Math.floor(input.max_slots),
      medicine_notes: (input.medicine_notes ?? '').trim() || null,
      created_by: user.id,
      is_active: true,
    })
    .select('*')
    .single();

  if (error || !data) {
    return {
      error: error?.message || 'Unable to create BHS clinic schedule.',
    };
  }

  revalidatePath('/health');
  revalidatePath('/admin/health');
  return { schedule: data };
}

export async function toggleBhsScheduleActiveAction(
  scheduleId: string,
  isActive: boolean
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured()) return { error: 'Supabase is not configured.' };

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isStaffRole(profile?.role) || profile?.role === 'treasurer')
    return { error: 'Forbidden.' };

  const { error } = await supabase
    .from('bhs_schedules')
    .update({ is_active: isActive })
    .eq('id', scheduleId);

  if (error) return { error: error.message };

  revalidatePath('/health');
  revalidatePath('/admin/health');
  return {};
}

export async function updateBhsAppointmentStatusAction(
  appointmentId: string,
  status: BhsAppointmentStatus
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured()) return { error: 'Supabase is not configured.' };

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isStaffRole(profile?.role) || profile?.role === 'treasurer')
    return { error: 'Forbidden.' };

  const { error } = await supabase
    .from('bhs_appointments')
    .update({ status })
    .eq('id', appointmentId);

  if (error) return { error: error.message };

  revalidatePath('/health');
  revalidatePath('/admin/health');
  return {};
}
