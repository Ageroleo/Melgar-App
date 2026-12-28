'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  BARANGAY_SITIOS,
  CERTIFICATE_TYPE_META,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type {
  CertificateStatus,
  CertificateType,
  Json,
  PickupPreference,
  Sitio,
} from '@/types/database';

const ALLOWED_CERTIFICATE_TYPES: readonly CertificateType[] = [
  'barangay_clearance',
  'indigency',
  'residency',
  'business_clearance',
  'first_time_jobseeker',
];

const ALLOWED_PICKUP_PREFERENCES: readonly PickupPreference[] = [
  'walk_in_cash',
  'gcash_upload',
];

const ALLOWED_ADMIN_STATUS_UPDATES: readonly CertificateStatus[] = [
  'under_review',
  'ready_for_pickup',
  'released',
  'rejected',
];

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export interface CreateCertificateActionState {
  error?: string;
}

export interface UpdateCertificateStatusInput {
  requestId: string;
  status: CertificateStatus;
  remarks?: string;
}

export interface UpdateCertificateStatusResult {
  error?: string;
  request?: {
    id: string;
    status: CertificateStatus;
    remarks: string | null;
    released_at: string | null;
    updated_at: string;
  };
}

export interface SignedAttachmentResult {
  error?: string;
  signedUrl?: string;
  fileName?: string;
  isPdf?: boolean;
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return cleaned || 'supporting-document';
}

export async function createCertificateRequestAction(
  _prevState: CreateCertificateActionState,
  formData: FormData
): Promise<CreateCertificateActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and run migrations 001 & 002.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: 'Please sign in to your resident account before submitting a request.',
    };
  }

  const certificateType = String(
    formData.get('certificate_type') ?? ''
  ).trim() as CertificateType;
  const purpose = String(formData.get('purpose') ?? '').trim();
  const pickupPreference = String(
    formData.get('pickup_preference') ?? 'walk_in_cash'
  ).trim() as PickupPreference;

  if (!ALLOWED_CERTIFICATE_TYPES.includes(certificateType)) {
    return { error: 'Please choose a valid barangay certificate type.' };
  }

  if (purpose.length < 3 || purpose.length > 500) {
    return {
      error: 'Please enter a clear purpose for your certificate (3–500 characters).',
    };
  }

  if (!ALLOWED_PICKUP_PREFERENCES.includes(pickupPreference)) {
    return { error: 'Please select a valid payment/pickup preference.' };
  }

  // Conditional validation: Barangay Business Clearance
  let businessDetails: Json | null = null;
  if (certificateType === 'business_clearance') {
    const businessName = String(formData.get('business_name') ?? '').trim();
    const businessType = String(formData.get('business_type') ?? '').trim();
    const businessSitio = String(
      formData.get('business_sitio') ?? ''
    ).trim() as Sitio;

    if (businessName.length < 2) {
      return {
        error: 'Please enter the official name of your business or store.',
      };
    }
    if (businessType.length < 2) {
      return {
        error: 'Please specify the business category or type of establishment.',
      };
    }
    if (!BARANGAY_SITIOS.includes(businessSitio)) {
      return {
        error: 'Please select the Sitio where your business operates.',
      };
    }

    businessDetails = {
      business_name: businessName,
      business_type: businessType,
      business_sitio: businessSitio,
    };
  }

  // Conditional validation: First-Time Jobseeker (RA 11261)
  const ftjsConfirmed =
    formData.get('first_time_jobseeker_confirmed') === 'on' ||
    formData.get('first_time_jobseeker_confirmed') === 'true';

  if (certificateType === 'first_time_jobseeker' && !ftjsConfirmed) {
    return {
      error:
        'You must confirm your First-Time Jobseeker (RA 11261) eligibility before submitting.',
    };
  }

  // Optional Valid ID / Proof attachment upload to private bucket
  let attachmentPath: string | null = null;
  const uploadedFile = formData.get('valid_id_file');

  if (uploadedFile instanceof File && uploadedFile.size > 0) {
    if (uploadedFile.size > MAX_ATTACHMENT_BYTES) {
      return {
        error: 'Attachment file is too large. Maximum allowed size is 5 MB.',
      };
    }

    if (!ALLOWED_MIME_TYPES.has(uploadedFile.type)) {
      return {
        error:
          'Unsupported file format. Upload a JPEG, PNG, WebP image, or PDF document.',
      };
    }

    const safeFileName = sanitizeFileName(uploadedFile.name);
    const objectPath = `${user.id}/${Date.now()}-${safeFileName}`;
    const fileBuffer = Buffer.from(await uploadedFile.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('certificate-attachments')
      .upload(objectPath, fileBuffer, {
        contentType: uploadedFile.type,
        upsert: false,
      });

    if (uploadError) {
      return {
        error: `Failed to upload supporting file: ${uploadError.message}`,
      };
    }

    attachmentPath = objectPath;
  }

  const feeAmount = CERTIFICATE_TYPE_META[certificateType].feeAmount;

  const { data: inserted, error: insertError } = await supabase
    .from('certificate_requests')
    .insert({
      resident_id: user.id,
      certificate_type: certificateType,
      purpose,
      pickup_preference: pickupPreference,
      business_details: businessDetails,
      fee_amount: feeAmount,
      attachment_url: attachmentPath,
      is_first_time_jobseeker_confirmed:
        certificateType === 'first_time_jobseeker' ? ftjsConfirmed : false,
      status: 'pending',
    })
    .select('id')
    .single();

  if (insertError || !inserted) {
    // Clean up orphaned upload if DB insert fails
    if (attachmentPath) {
      await supabase.storage
        .from('certificate-attachments')
        .remove([attachmentPath]);
    }
    return {
      error:
        insertError?.message ||
        'Could not submit your certificate request. Please try again.',
    };
  }

  revalidatePath('/certificates');
  revalidatePath('/admin/certificates');
  redirect(`/certificates/${inserted.id}?created=1`);
}

export async function updateCertificateStatusAction(
  input: UpdateCertificateStatusInput
): Promise<UpdateCertificateStatusResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local to update live certificate requests.',
    };
  }

  if (!input.requestId) {
    return { error: 'Missing certificate request ID.' };
  }

  if (!ALLOWED_ADMIN_STATUS_UPDATES.includes(input.status)) {
    return { error: 'Invalid status transition selected.' };
  }

  const trimmedRemarks = (input.remarks ?? '').trim();
  if (input.status === 'rejected' && trimmedRemarks.length < 5) {
    return {
      error:
        'Please provide a clear rejection reason in Remarks (at least 5 characters) so the resident knows how to fix their request.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized. Please sign in again.' };
  }

  const { data: actorProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isExecutiveRole(actorProfile?.role)) {
    return {
      error:
        'Forbidden. Only the Barangay Secretary or Punong Barangay may update certificate request statuses.',
    };
  }

  const updatePayload: {
    status: CertificateStatus;
    remarks?: string | null;
    released_at?: string | null;
  } = {
    status: input.status,
  };

  if (input.remarks !== undefined) {
    updatePayload.remarks = trimmedRemarks || null;
  }

  if (input.status === 'released') {
    updatePayload.released_at = new Date().toISOString();
  } else {
    updatePayload.released_at = null;
  }

  const { data: updated, error: updateError } = await supabase
    .from('certificate_requests')
    .update(updatePayload)
    .eq('id', input.requestId)
    .select('id, status, remarks, released_at, updated_at')
    .single();

  if (updateError || !updated) {
    return {
      error:
        updateError?.message ||
        'Unable to update request status. Please try again.',
    };
  }

  revalidatePath('/admin/certificates');
  revalidatePath('/admin');
  revalidatePath('/certificates');
  revalidatePath(`/certificates/${input.requestId}`);

  return { request: updated };
}

export async function getCertificateAttachmentSignedUrlAction(
  requestId: string
): Promise<SignedAttachmentResult> {
  if (!isSupabaseConfigured()) {
    return {
      error: 'Signed attachment previews require a live Supabase connection.',
    };
  }

  if (!requestId) {
    return { error: 'Missing certificate request ID.' };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  const [{ data: profile }, { data: requestRow }] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', user.id).maybeSingle(),
    supabase
      .from('certificate_requests')
      .select('id, resident_id, attachment_url')
      .eq('id', requestId)
      .maybeSingle(),
  ]);

  if (!requestRow) {
    return { error: 'Certificate request not found or access denied.' };
  }

  const isOwner = requestRow.resident_id === user.id;
  const isExecutive = isExecutiveRole(profile?.role);

  if (!isOwner && !isExecutive) {
    return { error: 'Forbidden. You do not have permission to view this file.' };
  }

  if (!requestRow.attachment_url) {
    return { error: 'No supporting ID or proof file attached to this request.' };
  }

  const { data: signed, error: signError } = await supabase.storage
    .from('certificate-attachments')
    .createSignedUrl(requestRow.attachment_url, 300); // 5-minute expiring signed URL

  if (signError || !signed?.signedUrl) {
    return {
      error:
        signError?.message ||
        'Unable to generate secure file preview URL. Verify the certificate-attachments bucket exists.',
    };
  }

  const rawSegment = requestRow.attachment_url.split('/').pop() || 'attachment';
  const fileName = rawSegment.replace(/^\d+-/, '');
  const isPdf = fileName.toLowerCase().endsWith('.pdf');

  return {
    signedUrl: signed.signedUrl,
    fileName,
    isPdf,
  };
}
