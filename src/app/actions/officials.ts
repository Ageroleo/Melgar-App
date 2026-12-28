'use server';

import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  isKapitanRole,
  isTreasuryRole,
  isValidSitio,
  OFFICIAL_ROLES,
} from '@/lib/constants/barangay';
import type {
  CedulaCtcLog,
  CtcType,
  PaymentStatus,
  Profile,
  Sitio,
  UserRole,
} from '@/types/database';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ============================================================================
// 1. KAPITAN — BARANGAY OFFICIALS & 7-SITIO KONSEHAL ASSIGNMENT MANAGER
// ============================================================================

export interface UpdateOfficialAssignmentInput {
  profileId: string;
  role: UserRole;
  assignedSitio?: Sitio | '' | null;
  committeeName?: string | null;
  isActive: boolean;
}

export interface UpdateOfficialAssignmentResult {
  error?: string;
  profile?: Profile;
}

export async function updateOfficialAssignmentAction(
  input: UpdateOfficialAssignmentInput
): Promise<UpdateOfficialAssignmentResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to persist Barangay Official assignments.',
    };
  }

  const validRoles: readonly UserRole[] = ['resident', ...OFFICIAL_ROLES];
  if (!validRoles.includes(input.role)) {
    return { error: 'Invalid official role selected.' };
  }

  const normalizedSitio =
    input.role === 'konsehal' ? (input.assignedSitio || '').trim() : null;

  if (input.role === 'konsehal' && !isValidSitio(normalizedSitio)) {
    return {
      error:
        'Every Konsehal must be assigned to a specific Sitio (Balunbon–Bonifacio).',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: actor } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isKapitanRole(actor?.role)) {
    return {
      error:
        'Forbidden. Only the Punong Barangay (Kapitan) may manage official roles and Sitio assignments.',
    };
  }

  if (input.profileId === user.id && (input.role !== 'kapitan' || !input.isActive)) {
    return {
      error:
        'You cannot demote or deactivate your own Kapitan account while signed in.',
    };
  }

  const committeeClean = (input.committeeName ?? '').trim();

  const { data: updated, error } = await supabase
    .from('profiles')
    .update({
      role: input.role,
      assigned_sitio: input.role === 'konsehal' ? normalizedSitio : null,
      committee_name:
        input.role === 'resident' ? null : committeeClean || null,
      is_active: input.isActive,
      is_verified: input.role !== 'resident' ? true : undefined,
    })
    .eq('id', input.profileId)
    .select('*')
    .single();

  if (error || !updated) {
    return {
      error: error?.message || 'Unable to update official assignment.',
    };
  }

  revalidatePath('/admin/kapitan');
  revalidatePath('/admin/kapitan/officials');
  revalidatePath('/admin/residents');
  return { profile: updated };
}

// ============================================================================
// 2. TREASURER — CERTIFICATE & BOOKING OR PAYMENTS + CEDULA/CTC LOGS
// ============================================================================

export interface RecordCertificatePaymentInput {
  requestId: string;
  paymentStatus: PaymentStatus;
  orNumber?: string;
  amountPaid: number;
}

export interface RecordPaymentResult {
  error?: string;
  updatedAt?: string;
  paidAt?: string | null;
  orNumber?: string | null;
  amountPaid?: number;
  paymentStatus?: PaymentStatus;
}

export async function recordCertificatePaymentAction(
  input: RecordCertificatePaymentInput
): Promise<RecordPaymentResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to record live Official Receipts (OR #).',
    };
  }

  const trimmedOr = (input.orNumber ?? '').trim().toUpperCase();
  const numericAmount = Number(input.amountPaid);

  if (Number.isNaN(numericAmount) || numericAmount < 0) {
    return { error: 'Amount paid must be a valid non-negative peso amount.' };
  }

  if (input.paymentStatus === 'paid' && trimmedOr.length < 3) {
    return {
      error:
        'Please enter a valid Official Receipt (OR #) number (at least 3 characters).',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: actor } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isTreasuryRole(actor?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Treasurer or Kapitan may record Official Receipts and payments.',
    };
  }

  const nowIso = new Date().toISOString();
  const payload =
    input.paymentStatus === 'paid'
      ? {
          payment_status: 'paid' as PaymentStatus,
          or_number: trimmedOr,
          amount_paid: numericAmount,
          collected_by: user.id,
          paid_at: nowIso,
        }
      : input.paymentStatus === 'exempt_free'
        ? {
            payment_status: 'exempt_free' as PaymentStatus,
            or_number: null,
            amount_paid: 0,
            collected_by: user.id,
            paid_at: nowIso,
          }
        : {
            payment_status: 'unpaid' as PaymentStatus,
            or_number: null,
            amount_paid: 0,
            collected_by: null,
            paid_at: null,
          };

  const { data, error } = await supabase
    .from('certificate_requests')
    .update(payload)
    .eq('id', input.requestId)
    .select('id, payment_status, or_number, amount_paid, paid_at, updated_at')
    .single();

  if (error || !data) {
    return {
      error: error?.message || 'Unable to record certificate payment.',
    };
  }

  revalidatePath('/admin/treasurer');
  revalidatePath('/admin/kapitan');
  revalidatePath('/admin/certificates');
  revalidatePath('/admin/secretary');
  revalidatePath('/certificates');

  return {
    updatedAt: data.updated_at,
    paidAt: data.paid_at,
    orNumber: data.or_number,
    amountPaid: Number(data.amount_paid),
    paymentStatus: data.payment_status,
  };
}

export interface RecordBookingPaymentInput {
  bookingId: string;
  paymentStatus: PaymentStatus;
  orNumber?: string;
  amountPaid: number;
}

export async function recordBookingPaymentAction(
  input: RecordBookingPaymentInput
): Promise<RecordPaymentResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to record live facility rental payments.',
    };
  }

  const trimmedOr = (input.orNumber ?? '').trim().toUpperCase();
  const numericAmount = Number(input.amountPaid);

  if (Number.isNaN(numericAmount) || numericAmount < 0) {
    return { error: 'Amount paid must be a valid non-negative peso amount.' };
  }

  if (input.paymentStatus === 'paid' && trimmedOr.length < 3) {
    return {
      error:
        'Please enter a valid Official Receipt (OR #) number before marking paid.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: actor } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isTreasuryRole(actor?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Treasurer or Kapitan may record rental OR payments.',
    };
  }

  const nowIso = new Date().toISOString();
  const payload =
    input.paymentStatus === 'paid'
      ? {
          payment_status: 'paid' as PaymentStatus,
          or_number: trimmedOr,
          amount_paid: numericAmount,
          collected_by: user.id,
          paid_at: nowIso,
        }
      : input.paymentStatus === 'exempt_free'
        ? {
            payment_status: 'exempt_free' as PaymentStatus,
            or_number: null,
            amount_paid: 0,
            collected_by: user.id,
            paid_at: nowIso,
          }
        : {
            payment_status: 'unpaid' as PaymentStatus,
            or_number: null,
            amount_paid: 0,
            collected_by: null,
            paid_at: null,
          };

  const { data, error } = await supabase
    .from('facility_bookings')
    .update(payload)
    .eq('id', input.bookingId)
    .select('id, payment_status, or_number, amount_paid, paid_at, updated_at')
    .single();

  if (error || !data) {
    return {
      error: error?.message || 'Unable to record equipment/court payment.',
    };
  }

  revalidatePath('/admin/treasurer');
  revalidatePath('/admin/kapitan');
  revalidatePath('/admin/bookings');
  revalidatePath('/bookings');

  return {
    updatedAt: data.updated_at,
    paidAt: data.paid_at,
    orNumber: data.or_number,
    amountPaid: Number(data.amount_paid),
    paymentStatus: data.payment_status,
  };
}

export interface LogCedulaCtcInput {
  orNumber: string;
  residentName: string;
  sitio: Sitio;
  ctcType: CtcType;
  amountPaid: number;
  remarks?: string;
}

export interface LogCedulaCtcResult {
  error?: string;
  entry?: CedulaCtcLog;
}

export async function logCedulaCtcAction(
  input: LogCedulaCtcInput
): Promise<LogCedulaCtcResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to persist Cedula / CTC batch records.',
    };
  }

  const orNumber = input.orNumber.trim().toUpperCase();
  const residentName = input.residentName.trim();
  const amountPaid = Number(input.amountPaid);

  if (orNumber.length < 4) {
    return { error: 'Please enter a valid Cedula / CTC Official Receipt number.' };
  }
  if (residentName.length < 2) {
    return { error: 'Please enter the taxpayer full name.' };
  }
  if (!isValidSitio(input.sitio)) {
    return { error: 'Please select a valid Sitio.' };
  }
  if (Number.isNaN(amountPaid) || amountPaid <= 0) {
    return { error: 'Cedula amount paid must be greater than ₱0.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: actor } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isTreasuryRole(actor?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Treasurer or Kapitan may log Cedula / CTC collections.',
    };
  }

  const { data, error } = await supabase
    .from('cedula_ctc_logs')
    .insert({
      or_number: orNumber,
      resident_name: residentName,
      sitio: input.sitio,
      ctc_type: input.ctcType,
      amount_paid: amountPaid,
      collected_by: user.id,
      remarks: (input.remarks ?? '').trim() || null,
    })
    .select('*')
    .single();

  if (error || !data) {
    return {
      error:
        error?.message ||
        'Unable to log Cedula record. Check if the OR/CTC number already exists.',
    };
  }

  revalidatePath('/admin/treasurer');
  revalidatePath('/admin/kapitan');
  return { entry: data };
}

export async function exportTreasuryCollectionsCsvAction(): Promise<{
  error?: string;
  csv?: string;
  fileName?: string;
}> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to export live treasury collections.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: actor } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isTreasuryRole(actor?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Treasurer or Kapitan may export treasury ledgers.',
    };
  }

  const [{ data: certRows }, { data: bookingRows }, { data: ctcRows }] =
    await Promise.all([
      supabase
        .from('certificate_requests')
        .select(
          'reference_code, certificate_type, payment_status, or_number, amount_paid, paid_at, created_at, resident:profiles!certificate_requests_resident_id_fkey(full_name, sitio)'
        )
        .in('payment_status', ['paid', 'exempt_free'])
        .order('paid_at', { ascending: false })
        .limit(500),
      supabase
        .from('facility_bookings')
        .select(
          'id, item_type, quantity, payment_status, or_number, amount_paid, paid_at, created_at, resident:profiles!facility_bookings_resident_id_fkey(full_name, sitio)'
        )
        .in('payment_status', ['paid', 'exempt_free'])
        .order('paid_at', { ascending: false })
        .limit(500),
      supabase
        .from('cedula_ctc_logs')
        .select('*')
        .order('issued_at', { ascending: false })
        .limit(500),
    ]);

  const headers = [
    'Date',
    'Collection Category',
    'Reference / Item',
    'OR / CTC Number',
    'Payor Name',
    'Sitio',
    'Payment Status',
    'Amount (PHP)',
  ];

  const rows: string[] = [headers.join(',')];

  for (const c of certRows ?? []) {
    const res = c.resident as unknown as {
      full_name?: string;
      sitio?: string;
    } | null;
    rows.push(
      [
        escapeCsvCell(c.paid_at ?? c.created_at),
        escapeCsvCell(`Certificate — ${c.certificate_type}`),
        escapeCsvCell(c.reference_code),
        escapeCsvCell(c.or_number ?? 'EXEMPT'),
        escapeCsvCell(res?.full_name ?? 'Resident'),
        escapeCsvCell(res?.sitio ?? ''),
        escapeCsvCell(c.payment_status),
        escapeCsvCell(Number(c.amount_paid ?? 0).toFixed(2)),
      ].join(',')
    );
  }

  for (const b of bookingRows ?? []) {
    const res = b.resident as unknown as {
      full_name?: string;
      sitio?: string;
    } | null;
    rows.push(
      [
        escapeCsvCell(b.paid_at ?? b.created_at),
        escapeCsvCell(`Facility Rental — ${b.item_type}`),
        escapeCsvCell(`Qty ${b.quantity}`),
        escapeCsvCell(b.or_number ?? 'EXEMPT'),
        escapeCsvCell(res?.full_name ?? 'Resident'),
        escapeCsvCell(res?.sitio ?? ''),
        escapeCsvCell(b.payment_status),
        escapeCsvCell(Number(b.amount_paid ?? 0).toFixed(2)),
      ].join(',')
    );
  }

  for (const ctc of ctcRows ?? []) {
    rows.push(
      [
        escapeCsvCell(ctc.issued_at),
        escapeCsvCell(`Cedula / CTC (${ctc.ctc_type})`),
        escapeCsvCell(ctc.remarks ?? 'Community Tax Certificate'),
        escapeCsvCell(ctc.or_number),
        escapeCsvCell(ctc.resident_name),
        escapeCsvCell(ctc.sitio),
        escapeCsvCell('paid'),
        escapeCsvCell(Number(ctc.amount_paid ?? 0).toFixed(2)),
      ].join(',')
    );
  }

  const todayStamp = new Date().toISOString().slice(0, 10);
  return {
    csv: rows.join('\n'),
    fileName: `barangay-treasury-collections-${todayStamp}.csv`,
  };
}

// ============================================================================
// 3. KONSEHAL — SITIO FIELD INSPECTION NOTES & ENDORSEMENT TO KAPITAN/LUPON
// ============================================================================

export interface UpdateKonsehalFieldNoteInput {
  blotterId: string;
  konsehalNotes: string;
  endorsedToKapitan: boolean;
}

export interface UpdateKonsehalFieldNoteResult {
  error?: string;
  konsehalNotes?: string | null;
  endorsedToKapitan?: boolean;
}

export async function updateKonsehalFieldNoteAction(
  input: UpdateKonsehalFieldNoteInput
): Promise<UpdateKonsehalFieldNoteResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to save live Sitio inspection notes.',
    };
  }

  const trimmedNotes = input.konsehalNotes.trim();
  if (trimmedNotes.length > 1500) {
    return { error: 'Field inspection notes must be under 1,500 characters.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const { data: actor } = await supabase
    .from('profiles')
    .select('role, assigned_sitio')
    .eq('id', user.id)
    .maybeSingle();

  if (!actor || (actor.role !== 'konsehal' && actor.role !== 'kapitan')) {
    return {
      error:
        'Forbidden. Only the assigned Sitio Konsehal or Kapitan may log Sitio field notes.',
    };
  }

  // Verify Sitio jurisdiction for Konsehal before updating
  if (actor.role === 'konsehal') {
    const { data: targetCase } = await supabase
      .from('blotter_reports')
      .select('id, location_sitio')
      .eq('id', input.blotterId)
      .maybeSingle();

    if (!targetCase || targetCase.location_sitio !== actor.assigned_sitio) {
      return {
        error:
          'You may only record field notes or endorse complaints within your assigned Sitio.',
      };
    }
  }

  const { data, error } = await supabase
    .from('blotter_reports')
    .update({
      konsehal_notes: trimmedNotes || null,
      endorsed_to_kapitan: input.endorsedToKapitan,
    })
    .eq('id', input.blotterId)
    .select('id, konsehal_notes, endorsed_to_kapitan')
    .single();

  if (error || !data) {
    return {
      error: error?.message || 'Unable to save Sitio inspection note.',
    };
  }

  revalidatePath('/admin/konsehal');
  revalidatePath('/admin/kapitan');
  revalidatePath('/admin/secretary');
  revalidatePath('/admin/blotter');

  return {
    konsehalNotes: data.konsehal_notes,
    endorsedToKapitan: data.endorsed_to_kapitan,
  };
}
