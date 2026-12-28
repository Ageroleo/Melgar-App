'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  BARANGAY_SITIOS,
  COMPLAINT_CATEGORIES,
  isExecutiveRole,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type {
  ComplaintCategory,
  ComplaintStatus,
  ComplaintUrgency,
  Sitio,
} from '@/types/database';

const MAX_COMPLAINT_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_URGENCIES = new Set<ComplaintUrgency>([
  'low',
  'normal',
  'high',
  'urgent',
]);
const ALLOWED_STATUSES = new Set<ComplaintStatus>([
  'submitted',
  'acknowledged',
  'in_progress',
  'resolved',
  'dismissed',
]);

export interface SubmitComplaintActionState {
  error?: string;
}

export interface UpdateComplaintStatusInput {
  complaintId: string;
  status: ComplaintStatus;
  officialResponse: string;
}

export interface UpdateComplaintStatusResult {
  error?: string;
  updated?: {
    id: string;
    status: ComplaintStatus;
    official_response: string | null;
    handled_by: string | null;
    resolved_at: string | null;
    updated_at: string;
  };
}

export interface SignedComplaintPhotoItem {
  path: string;
  fileName: string;
  signedUrl: string;
}

export interface SignedComplaintPhotosResult {
  error?: string;
  items?: SignedComplaintPhotoItem[];
}

function sanitizeImageName(rawName: string): string {
  const cleaned = rawName
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 72);
  return cleaned || 'complaint-photo.jpg';
}

export async function submitComplaintAction(
  _prevState: SubmitComplaintActionState,
  formData: FormData
): Promise<SubmitComplaintActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured yet. Connect NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and run migration 008_resident_complaints.sql.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: 'Please sign in to submit a barangay complaint.',
    };
  }

  const category = String(formData.get('category') ?? '').trim() as ComplaintCategory;
  const subject = String(formData.get('subject') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const locationSitio = String(formData.get('location_sitio') ?? '').trim() as Sitio;
  const specificLocation = String(formData.get('specific_location') ?? '').trim();
  const urgency = (String(formData.get('urgency') ?? 'normal').trim() ||
    'normal') as ComplaintUrgency;

  if (!COMPLAINT_CATEGORIES.includes(category)) {
    return { error: 'Please choose a valid complaint category.' };
  }

  if (subject.length < 3 || subject.length > 180) {
    return {
      error: 'Please enter a concise complaint subject (3–180 characters).',
    };
  }

  if (description.length < 15 || description.length > 2500) {
    return {
      error:
        'Please describe the issue in detail (15–2,500 characters) so the barangay can act on it.',
    };
  }

  if (!BARANGAY_SITIOS.includes(locationSitio)) {
    return { error: 'Please select the Sitio where the concern is located.' };
  }

  if (!ALLOWED_URGENCIES.has(urgency)) {
    return { error: 'Please choose a valid urgency level.' };
  }

  const rawFiles = formData
    .getAll('photo_files')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (rawFiles.length > MAX_COMPLAINT_PHOTOS) {
    return {
      error: `You may attach up to ${MAX_COMPLAINT_PHOTOS} supporting photos per complaint.`,
    };
  }

  for (const file of rawFiles) {
    if (file.size > MAX_PHOTO_BYTES) {
      return {
        error: `"${file.name}" exceeds the 5 MB per-photo size limit.`,
      };
    }
    if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
      return {
        error: `"${file.name}" is not supported. Only JPEG, PNG, and WebP images are allowed.`,
      };
    }
  }

  const { data: inserted, error: insertError } = await supabase
    .from('barangay_complaints')
    .insert({
      resident_id: user.id,
      category,
      subject,
      description,
      location_sitio: locationSitio,
      specific_location: specificLocation || null,
      urgency,
      photo_urls: [],
      status: 'submitted',
    })
    .select('id, ticket_number')
    .single();

  if (insertError || !inserted) {
    return {
      error:
        insertError?.message ||
        'Unable to submit your complaint right now. Ensure migration 008_resident_complaints.sql has been applied.',
    };
  }

  if (rawFiles.length > 0) {
    const uploadedPaths: string[] = [];

    for (let i = 0; i < rawFiles.length; i += 1) {
      const file = rawFiles[i];
      const safeName = sanitizeImageName(file.name);
      const objectPath = `${user.id}/${inserted.ticket_number}/${Date.now()}-${i + 1}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from('complaint-attachments')
        .upload(objectPath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        if (uploadedPaths.length > 0) {
          await supabase.storage
            .from('complaint-attachments')
            .remove(uploadedPaths);
        }
        return {
          error: `Complaint ${inserted.ticket_number} was logged, but photo upload failed: ${uploadError.message}`,
        };
      }

      uploadedPaths.push(objectPath);
    }

    const { error: updatePathsError } = await supabase
      .from('barangay_complaints')
      .update({ photo_urls: uploadedPaths })
      .eq('id', inserted.id);

    if (updatePathsError) {
      await supabase.storage
        .from('complaint-attachments')
        .remove(uploadedPaths);
      return {
        error: `Could not link attached photos: ${updatePathsError.message}`,
      };
    }
  }

  revalidatePath('/complaints');
  revalidatePath('/admin/complaints');
  revalidatePath('/admin/secretary');
  revalidatePath('/admin/konsehal');
  revalidatePath('/admin/kapitan');
  redirect(`/complaints/${inserted.id}?submitted=1`);
}

export async function updateComplaintStatusAction(
  input: UpdateComplaintStatusInput
): Promise<UpdateComplaintStatusResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Connect Supabase in .env.local to update live complaint tickets.',
    };
  }

  if (!input.complaintId || !ALLOWED_STATUSES.has(input.status)) {
    return { error: 'Invalid complaint update request.' };
  }

  const trimmedResponse = input.officialResponse.trim();
  if (
    (input.status === 'resolved' || input.status === 'dismissed') &&
    trimmedResponse.length < 5
  ) {
    return {
      error:
        'Please enter an official action note / explanation before marking Resolved or Closed.',
    };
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

  const isExecutive = isExecutiveRole(actor?.role);
  const isKonsehal = actor?.role === 'konsehal';

  if (!isExecutive && !isKonsehal) {
    return {
      error:
        'Forbidden. Only the Kapitan, Barangay Secretary, or assigned Sitio Konsehal may respond to complaints.',
    };
  }

  if (isKonsehal) {
    const { data: target } = await supabase
      .from('barangay_complaints')
      .select('id, location_sitio')
      .eq('id', input.complaintId)
      .maybeSingle();

    if (!target || target.location_sitio !== actor?.assigned_sitio) {
      return {
        error:
          'You may only update complaints located within your assigned Sitio.',
      };
    }
  }

  const { data, error } = await supabase
    .from('barangay_complaints')
    .update({
      status: input.status,
      official_response: trimmedResponse || null,
      handled_by: user.id,
    })
    .eq('id', input.complaintId)
    .select('id, status, official_response, handled_by, resolved_at, updated_at')
    .single();

  if (error || !data) {
    return {
      error: error?.message || 'Unable to update complaint ticket.',
    };
  }

  revalidatePath('/complaints');
  revalidatePath(`/complaints/${input.complaintId}`);
  revalidatePath('/admin/complaints');
  revalidatePath('/admin/secretary');
  revalidatePath('/admin/konsehal');
  revalidatePath('/admin/kapitan');

  return { updated: data };
}

export async function getComplaintPhotoUrlsAction(
  complaintId: string
): Promise<SignedComplaintPhotosResult> {
  if (!isSupabaseConfigured()) {
    return { items: [] };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized.' };

  const [{ data: profile }, { data: complaint }] = await Promise.all([
    supabase
      .from('profiles')
      .select('role, assigned_sitio')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('barangay_complaints')
      .select('id, resident_id, location_sitio, photo_urls')
      .eq('id', complaintId)
      .maybeSingle(),
  ]);

  if (!complaint) {
    return { error: 'Complaint ticket not found or access denied.' };
  }

  const isOwner = complaint.resident_id === user.id;
  const isExecutive = isExecutiveRole(profile?.role);
  const isSitioKonsehal =
    profile?.role === 'konsehal' &&
    profile.assigned_sitio === complaint.location_sitio;

  if (!isOwner && !isExecutive && !isSitioKonsehal) {
    return { error: 'Forbidden.' };
  }

  const paths = complaint.photo_urls ?? [];
  if (paths.length === 0) {
    return { items: [] };
  }

  const signedItems: SignedComplaintPhotoItem[] = [];
  for (const path of paths) {
    const { data, error } = await supabase.storage
      .from('complaint-attachments')
      .createSignedUrl(path, 300);

    if (!error && data?.signedUrl) {
      const rawName = path.split('/').pop() || 'complaint-photo';
      const cleanName = rawName.replace(/^\d+-\d+-/, '');
      signedItems.push({
        path,
        fileName: cleanName,
        signedUrl: data.signedUrl,
      });
    }
  }

  return { items: signedItems };
}
