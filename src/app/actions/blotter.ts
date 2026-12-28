'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  BARANGAY_SITIOS,
  BLOTTER_INCIDENT_TYPES,
  DEFAULT_HEARING_VENUE,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type {
  BlotterHearing,
  BlotterStatus,
  Sitio,
} from '@/types/database';

const MAX_EVIDENCE_FILES = 3;
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface CreateBlotterActionState {
  error?: string;
}

export interface ScheduleHearingInput {
  blotterId: string;
  hearingNumber: 1 | 2 | 3;
  scheduledAt: string;
  venue?: string;
  luponMembers: string;
  summonsNotes?: string;
}

export interface ScheduleHearingResult {
  error?: string;
  hearing?: BlotterHearing;
  parentStatus?: BlotterStatus;
  mediationSchedule?: string;
}

export interface ResolveBlotterInput {
  blotterId: string;
  status: 'settled' | 'cfa_issued';
  resolutionSummary: string;
}

export interface ResolveBlotterResult {
  error?: string;
  caseRecord?: {
    id: string;
    status: BlotterStatus;
    resolution_summary: string | null;
    settled_at: string | null;
    updated_at: string;
  };
}

export interface SignedEvidenceItem {
  path: string;
  fileName: string;
  signedUrl: string;
}

export interface SignedEvidenceResult {
  error?: string;
  items?: SignedEvidenceItem[];
}

function sanitizeImageName(rawName: string): string {
  const cleaned = rawName
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 72);
  return cleaned || 'evidence.jpg';
}

export async function createBlotterReportAction(
  _prevState: CreateBlotterActionState,
  formData: FormData
): Promise<CreateBlotterActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and apply migrations 001–003.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: 'Please sign in to file a confidential Katarungang Pambarangay report.',
    };
  }

  const incidentType = String(formData.get('incident_type') ?? '').trim();
  const respondentName = String(formData.get('respondent_name') ?? '').trim();
  const respondentSitioRaw = String(
    formData.get('respondent_sitio') ?? ''
  ).trim();
  const incidentDateRaw = String(formData.get('incident_date') ?? '').trim();
  const incidentTimeRaw = String(formData.get('incident_time') ?? '').trim();
  const locationSitio = String(
    formData.get('location_sitio') ?? ''
  ).trim() as Sitio;
  const locationLandmark = String(
    formData.get('location_landmark') ?? ''
  ).trim();
  const narrative = String(formData.get('narrative') ?? '').trim();

  if (
    !BLOTTER_INCIDENT_TYPES.includes(
      incidentType as (typeof BLOTTER_INCIDENT_TYPES)[number]
    )
  ) {
    return { error: 'Please select a valid incident category.' };
  }

  if (respondentName.length < 2 || respondentName.length > 160) {
    return {
      error: 'Please enter the respondent name or identifier (2–160 characters).',
    };
  }

  let respondentSitio: Sitio | null = null;
  if (respondentSitioRaw) {
    if (!BARANGAY_SITIOS.includes(respondentSitioRaw as Sitio)) {
      return {
        error:
          'Please select a valid Respondent Sitio or leave blank if unknown.',
      };
    }
    respondentSitio = respondentSitioRaw as Sitio;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDateRaw)) {
    return { error: 'Please enter a valid incident date.' };
  }

  const normalizedTime = /^\d{2}:\d{2}$/.test(incidentTimeRaw)
    ? incidentTimeRaw
    : '08:00';
  const combinedIso = `${incidentDateRaw}T${normalizedTime}:00+08:00`;
  if (Number.isNaN(new Date(combinedIso).getTime())) {
    return { error: 'Please enter a valid incident date and time.' };
  }

  if (!BARANGAY_SITIOS.includes(locationSitio)) {
    return { error: 'Please select the Sitio where the incident occurred.' };
  }

  if (narrative.length < 20 || narrative.length > 2500) {
    return {
      error:
        'Please provide a clear narrative statement between 20 and 2,500 characters.',
    };
  }

  // Validate evidence files BEFORE inserting the blotter record
  const rawFiles = formData
    .getAll('evidence_files')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (rawFiles.length > MAX_EVIDENCE_FILES) {
    return {
      error: `You may attach up to ${MAX_EVIDENCE_FILES} evidence photos per blotter report.`,
    };
  }

  for (const file of rawFiles) {
    if (file.size > MAX_EVIDENCE_BYTES) {
      return {
        error: `"${file.name}" exceeds the 5 MB per-photo size limit.`,
      };
    }
    if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
      return {
        error: `"${file.name}" is not a supported image format. Only JPEG, PNG, and WebP images are allowed.`,
      };
    }
  }

  // Step 1: Insert blotter record so Postgres auto-generates unique KP-YYYY-XXXX case_number
  const { data: inserted, error: insertError } = await supabase
    .from('blotter_reports')
    .insert({
      complainant_id: user.id,
      respondent_name: respondentName,
      respondent_sitio: respondentSitio,
      incident_type: incidentType,
      incident_date: combinedIso,
      incident_time: incidentTimeRaw || null,
      location_sitio: locationSitio,
      location_landmark: locationLandmark || null,
      narrative,
      evidence_urls: [],
      status: 'filed',
    })
    .select('id, case_number')
    .single();

  if (insertError || !inserted) {
    return {
      error:
        insertError?.message ||
        'Unable to file your blotter report right now. Please try again.',
    };
  }

  // Step 2: Upload evidence images to blotter-evidence/{user_id}/{case_number}/...
  if (rawFiles.length > 0) {
    const uploadedPaths: string[] = [];

    for (let i = 0; i < rawFiles.length; i += 1) {
      const file = rawFiles[i];
      const safeName = sanitizeImageName(file.name);
      const objectPath = `${user.id}/${inserted.case_number}/${Date.now()}-${i + 1}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from('blotter-evidence')
        .upload(objectPath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        if (uploadedPaths.length > 0) {
          await supabase.storage
            .from('blotter-evidence')
            .remove(uploadedPaths);
        }
        return {
          error: `Report ${inserted.case_number} was created, but evidence upload failed: ${uploadError.message}`,
        };
      }

      uploadedPaths.push(objectPath);
    }

    const { error: updatePathsError } = await supabase
      .from('blotter_reports')
      .update({ evidence_urls: uploadedPaths })
      .eq('id', inserted.id);

    if (updatePathsError) {
      await supabase.storage.from('blotter-evidence').remove(uploadedPaths);
      return {
        error: `Could not link uploaded evidence photos: ${updatePathsError.message}`,
      };
    }
  }

  revalidatePath('/blotter');
  revalidatePath('/admin/blotter');
  revalidatePath('/admin');
  redirect(`/blotter/${inserted.id}?filed=1`);
}

export async function scheduleBlotterHearingAction(
  input: ScheduleHearingInput
): Promise<ScheduleHearingResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local to save scheduled Lupon hearings.',
    };
  }

  if (!input.blotterId) {
    return { error: 'Missing blotter case ID.' };
  }

  if (![1, 2, 3].includes(input.hearingNumber)) {
    return { error: 'Hearing number must be 1st, 2nd, or 3rd Summons.' };
  }

  const scheduledDate = new Date(input.scheduledAt);
  if (!input.scheduledAt || Number.isNaN(scheduledDate.getTime())) {
    return { error: 'Please select a valid hearing date and time.' };
  }

  const luponMembers = input.luponMembers.trim();
  if (luponMembers.length < 2) {
    return {
      error: 'Please enter the assigned Lupon Tagapamayapa member(s) or presiding officer.',
    };
  }

  const venue = (input.venue ?? DEFAULT_HEARING_VENUE).trim() || DEFAULT_HEARING_VENUE;
  const summonsNotes = (input.summonsNotes ?? '').trim() || null;

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  const { data: actorProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isExecutiveRole(actorProfile?.role)) {
    return {
      error:
        'Forbidden. Only the Punong Barangay or Barangay Secretary may schedule Lupon hearings.',
    };
  }

  const { data: parentCase } = await supabase
    .from('blotter_reports')
    .select('id, status')
    .eq('id', input.blotterId)
    .maybeSingle();

  if (!parentCase) {
    return { error: 'Blotter case not found.' };
  }

  if (parentCase.status === 'settled' || parentCase.status === 'cfa_issued') {
    return {
      error:
        'Cannot schedule a new mediation hearing for a case that is already closed.',
    };
  }

  const scheduledIso = scheduledDate.toISOString();

  const { data: hearing, error: hearingError } = await supabase
    .from('blotter_hearings')
    .upsert(
      {
        blotter_id: input.blotterId,
        hearing_number: input.hearingNumber,
        scheduled_at: scheduledIso,
        venue,
        lupon_members: luponMembers,
        summons_notes: summonsNotes,
        created_by: user.id,
      },
      { onConflict: 'blotter_id,hearing_number' }
    )
    .select('*')
    .single();

  if (hearingError || !hearing) {
    return {
      error:
        hearingError?.message ||
        'Unable to schedule Lupon mediation hearing. Please try again.',
    };
  }

  // Ensure parent status transitions cleanly to mediation_scheduled
  const nextStatus: BlotterStatus = 'mediation_scheduled';
  await supabase
    .from('blotter_reports')
    .update({
      status: nextStatus,
      mediation_schedule: scheduledIso,
    })
    .eq('id', input.blotterId);

  revalidatePath('/admin/blotter');
  revalidatePath(`/admin/blotter/${input.blotterId}`);
  revalidatePath('/admin');
  revalidatePath('/blotter');
  revalidatePath(`/blotter/${input.blotterId}`);

  return {
    hearing,
    parentStatus: nextStatus,
    mediationSchedule: scheduledIso,
  };
}

export async function resolveBlotterCaseAction(
  input: ResolveBlotterInput
): Promise<ResolveBlotterResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local to record case resolution.',
    };
  }

  if (!input.blotterId) {
    return { error: 'Missing blotter case ID.' };
  }

  if (input.status !== 'settled' && input.status !== 'cfa_issued') {
    return { error: 'Invalid case resolution status.' };
  }

  const summary = input.resolutionSummary.trim();
  if (summary.length < 10) {
    return {
      error:
        input.status === 'settled'
          ? 'Please enter the Amicable Settlement summary (at least 10 characters).'
          : 'Please enter official remarks explaining the Certificate to File Action (CFA) issuance (at least 10 characters).',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  const { data: actorProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isExecutiveRole(actorProfile?.role)) {
    return {
      error:
        'Forbidden. Only the Punong Barangay or Barangay Secretary may resolve blotter cases.',
    };
  }

  const settledAt =
    input.status === 'settled' ? new Date().toISOString() : null;

  const { data: updated, error: updateError } = await supabase
    .from('blotter_reports')
    .update({
      status: input.status,
      resolution_summary: summary,
      settled_at: settledAt,
    })
    .eq('id', input.blotterId)
    .select('id, status, resolution_summary, settled_at, updated_at')
    .single();

  if (updateError || !updated) {
    return {
      error:
        updateError?.message ||
        'Could not save case resolution. Please try again.',
    };
  }

  revalidatePath('/admin/blotter');
  revalidatePath(`/admin/blotter/${input.blotterId}`);
  revalidatePath('/admin');
  revalidatePath('/blotter');
  revalidatePath(`/blotter/${input.blotterId}`);

  return { caseRecord: updated };
}

export async function getBlotterEvidenceSignedUrlsAction(
  blotterId: string
): Promise<SignedEvidenceResult> {
  if (!isSupabaseConfigured()) {
    return {
      error: 'Signed evidence gallery requires a live Supabase connection.',
    };
  }

  if (!blotterId) {
    return { error: 'Missing blotter case ID.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  const [{ data: profile }, { data: report }] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', user.id).maybeSingle(),
    supabase
      .from('blotter_reports')
      .select('id, complainant_id, evidence_urls')
      .eq('id', blotterId)
      .maybeSingle(),
  ]);

  if (!report) {
    return { error: 'Case record not found or access denied.' };
  }

  // Strictly enforce complainant_id, secretary, or kapitan ONLY (zero access for treasurer)
  const isComplainant = report.complainant_id === user.id;
  const isExecutive = isExecutiveRole(profile?.role);

  if (!isComplainant && !isExecutive) {
    return {
      error:
        'Forbidden. Blotter evidence is restricted to the complainant, Barangay Secretary, and Punong Barangay.',
    };
  }

  const paths = report.evidence_urls ?? [];
  if (paths.length === 0) {
    return { items: [] };
  }

  const signedItems: SignedEvidenceItem[] = [];
  for (const path of paths) {
    const { data, error } = await supabase.storage
      .from('blotter-evidence')
      .createSignedUrl(path, 300); // Strictly 5-minute signed URL

    if (!error && data?.signedUrl) {
      const rawName = path.split('/').pop() || 'evidence-photo';
      signedItems.push({
        path,
        fileName: rawName.replace(/^\d+-\d+-/, ''),
        signedUrl: data.signedUrl,
      });
    }
  }

  if (signedItems.length === 0) {
    return {
      error:
        'Unable to generate signed preview links. Verify the private blotter-evidence bucket policies.',
    };
  }

  return { items: signedItems };
}
