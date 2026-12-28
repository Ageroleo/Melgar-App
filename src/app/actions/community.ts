'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  BARANGAY_SITIOS,
  isExecutiveRole,
  isStaffRole,
  KONSEHAL_ALLOWED_CATEGORIES,
} from '@/lib/constants/barangay';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerClient } from '@/lib/supabase/server';
import type {
  Announcement,
  AnnouncementCategory,
  BookingStatus,
  EmergencyHotlineRow,
  FacilityItemType,
  HotlineCategory,
  Sitio,
} from '@/types/database';

const ALLOWED_ANNOUNCEMENT_CATEGORIES: readonly AnnouncementCategory[] = [
  'general',
  'ayuda',
  'health',
  'emergency',
  'utility_advisory',
];

const ALLOWED_FACILITY_ITEMS: readonly FacilityItemType[] = [
  'covered_court',
  'tents',
  'monoblock_chairs',
  'sound_system',
];

const ALLOWED_HOTLINE_CATEGORIES: readonly HotlineCategory[] = [
  'barangay',
  'medical',
  'rescue_fire',
  'police',
  'utility',
];

const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function sanitizeImageName(rawName: string): string {
  const cleaned = rawName
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 72);
  return cleaned || 'banner.jpg';
}

// ============================================================================
// 1. ANNOUNCEMENTS PUBLISHER ACTIONS
// ============================================================================

export interface SaveAnnouncementResult {
  error?: string;
  announcement?: Announcement;
}

export async function saveAnnouncementAction(
  formData: FormData
): Promise<SaveAnnouncementResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local and run migration 004 to publish announcements.',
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, assigned_sitio')
    .eq('id', user.id)
    .maybeSingle();

  if (!isStaffRole(profile?.role) || profile?.role === 'treasurer') {
    return {
      error:
        'Forbidden. Only Kapitan, Barangay Secretary, or Sitio Konsehals may publish announcements.',
    };
  }

  const announcementId = String(formData.get('id') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const content = String(formData.get('content') ?? '').trim();
  const category = String(
    formData.get('category') ?? 'general'
  ).trim() as AnnouncementCategory;
  const targetSitioRaw = String(formData.get('target_sitio') ?? '').trim();
  const isPinned =
    formData.get('is_pinned') === 'on' || formData.get('is_pinned') === 'true';
  const removeImage = formData.get('remove_image') === 'true';
  const existingImageUrl = String(
    formData.get('existing_image_url') ?? ''
  ).trim();

  if (title.length < 3 || title.length > 200) {
    return { error: 'Announcement title must be between 3 and 200 characters.' };
  }

  if (content.length < 5 || content.length > 4000) {
    return {
      error: 'Announcement content must be between 5 and 4,000 characters.',
    };
  }

  if (!ALLOWED_ANNOUNCEMENT_CATEGORIES.includes(category)) {
    return { error: 'Please select a valid announcement category.' };
  }

  if (
    profile?.role === 'konsehal' &&
    !KONSEHAL_ALLOWED_CATEGORIES.includes(category)
  ) {
    return {
      error:
        'Sitio Konsehals may publish General, Health, Emergency, or Utility advisories.',
    };
  }

  let targetSitio: Sitio | null = null;
  if (profile?.role === 'konsehal') {
    if (!profile.assigned_sitio) {
      return {
        error:
          'Your Konsehal account does not have an assigned Sitio yet. Please contact the Kapitan.',
      };
    }
    targetSitio = profile.assigned_sitio;
  } else if (targetSitioRaw && targetSitioRaw !== 'all') {
    if (!BARANGAY_SITIOS.includes(targetSitioRaw as Sitio)) {
      return { error: 'Please select a valid target Sitio or All Sitios.' };
    }
    targetSitio = targetSitioRaw as Sitio;
  }

  // Optional banner image upload to public `announcement-banners` bucket
  let imageUrl: string | null = removeImage ? null : existingImageUrl || null;
  const bannerFile = formData.get('banner_image');

  if (bannerFile instanceof File && bannerFile.size > 0) {
    if (bannerFile.size > MAX_BANNER_BYTES) {
      return { error: 'Banner image exceeds the 5 MB size limit.' };
    }
    if (!ALLOWED_IMAGE_MIMES.has(bannerFile.type)) {
      return {
        error: 'Banner image must be a JPEG, PNG, or WebP file.',
      };
    }

    const safeName = sanitizeImageName(bannerFile.name);
    const objectPath = `${user.id}/${Date.now()}-${safeName}`;
    const buffer = Buffer.from(await bannerFile.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('announcement-banners')
      .upload(objectPath, buffer, {
        contentType: bannerFile.type,
        upsert: false,
      });

    if (uploadError) {
      return { error: `Banner upload failed: ${uploadError.message}` };
    }

    const { data: publicUrlData } = supabase.storage
      .from('announcement-banners')
      .getPublicUrl(objectPath);

    imageUrl = publicUrlData.publicUrl;
  }

  if (announcementId) {
    const { data: updated, error: updateError } = await supabase
      .from('announcements')
      .update({
        title,
        content,
        category,
        target_sitio: targetSitio,
        image_url: imageUrl,
        is_pinned: isPinned,
      })
      .eq('id', announcementId)
      .select('*')
      .single();

    if (updateError || !updated) {
      return {
        error:
          updateError?.message ||
          'Unable to update announcement. Check your role permissions.',
      };
    }

    revalidatePath('/');
    revalidatePath('/announcements');
    revalidatePath('/admin/announcements');
    revalidatePath('/admin');
    return { announcement: updated };
  }

  const { data: created, error: insertError } = await supabase
    .from('announcements')
    .insert({
      title,
      content,
      category,
      target_sitio: targetSitio,
      image_url: imageUrl,
      is_pinned: isPinned,
      author_id: user.id,
    })
    .select('*')
    .single();

  if (insertError || !created) {
    return {
      error:
        insertError?.message ||
        'Unable to publish announcement right now. Please try again.',
    };
  }

  revalidatePath('/');
  revalidatePath('/announcements');
  revalidatePath('/admin/announcements');
  revalidatePath('/admin');
  return { announcement: created };
}

export async function toggleAnnouncementPinAction(
  announcementId: string,
  nextPinned: boolean
): Promise<{ error?: string }> {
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

  if (!isStaffRole(profile?.role) || profile?.role === 'treasurer') {
    return { error: 'Forbidden.' };
  }

  const { error } = await supabase
    .from('announcements')
    .update({ is_pinned: nextPinned })
    .eq('id', announcementId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/');
  revalidatePath('/announcements');
  revalidatePath('/admin/announcements');
  return {};
}

export async function deleteAnnouncementAction(
  announcementId: string
): Promise<{ error?: string }> {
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

  if (!isStaffRole(profile?.role) || profile?.role === 'treasurer') {
    return { error: 'Forbidden.' };
  }

  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', announcementId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/');
  revalidatePath('/announcements');
  revalidatePath('/admin/announcements');
  revalidatePath('/admin');
  return {};
}

// ============================================================================
// 2. FACILITY & EQUIPMENT BOOKING ACTIONS (WITH OVERLAP & STOCK VALIDATION)
// ============================================================================

export interface CreateBookingActionState {
  error?: string;
}

export async function createFacilityBookingAction(
  _prevState: CreateBookingActionState,
  formData: FormData
): Promise<CreateBookingActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local and run migration 004 to submit live bookings.',
    };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Please sign in to reserve Barangay facilities or equipment.' };
  }

  const itemType = String(
    formData.get('item_type') ?? ''
  ).trim() as FacilityItemType;
  const rawQty = Number(formData.get('quantity') ?? 1);
  const eventPurpose = String(formData.get('event_purpose') ?? '').trim();
  const startRaw = String(formData.get('start_datetime') ?? '').trim();
  const endRaw = String(formData.get('end_datetime') ?? '').trim();

  if (!ALLOWED_FACILITY_ITEMS.includes(itemType)) {
    return { error: 'Please select a valid Barangay facility or equipment item.' };
  }

  const quantity = itemType === 'covered_court' ? 1 : Math.floor(rawQty);
  if (!Number.isFinite(quantity) || quantity < 1) {
    return { error: 'Please enter a valid quantity (at least 1).' };
  }

  if (eventPurpose.length < 3 || eventPurpose.length > 400) {
    return {
      error: 'Please state your event or borrowing purpose (3–400 characters).',
    };
  }

  const startDate = new Date(startRaw);
  const endDate = new Date(endRaw);
  if (
    !startRaw ||
    !endRaw ||
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime())
  ) {
    return { error: 'Please select valid start and end date/time values.' };
  }

  if (endDate <= startDate) {
    return { error: 'Return/end date & time must be after the start date & time.' };
  }

  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  // Server-side inventory & overlap validation BEFORE inserting
  const [{ data: inventory }, { data: approvedSlots }] = await Promise.all([
    supabase
      .from('facility_inventory')
      .select('display_name, total_available_stock, unit_label, is_active')
      .eq('item_type', itemType)
      .maybeSingle(),
    supabase.rpc('get_approved_booking_slots', {
      p_from: startIso,
      p_to: endIso,
    }),
  ]);

  if (!inventory || !inventory.is_active) {
    return {
      error: 'This Barangay asset is currently unavailable for reservation.',
    };
  }

  const overlappingQty = (approvedSlots ?? [])
    .filter(
      (slot) =>
        slot.item_type === itemType &&
        new Date(slot.start_datetime) < endDate &&
        new Date(slot.end_datetime) > startDate
    )
    .reduce((sum, slot) => sum + slot.quantity, 0);

  const remainingStock = Math.max(
    inventory.total_available_stock - overlappingQty,
    0
  );

  if (itemType === 'covered_court' && remainingStock < 1) {
    return {
      error:
        'The Barangay Covered Court is already booked during your selected date/time window. Please choose another schedule.',
    };
  }

  if (quantity > remainingStock) {
    return {
      error: `Requested quantity (${quantity}) exceeds available ${inventory.display_name} stock for this time range. Only ${remainingStock} of ${inventory.total_available_stock} ${inventory.unit_label} remaining.`,
    };
  }

  const { error: insertError } = await supabase
    .from('facility_bookings')
    .insert({
      resident_id: user.id,
      item_type: itemType,
      quantity,
      event_purpose: eventPurpose,
      start_datetime: startIso,
      end_datetime: endIso,
      status: 'pending',
    });

  if (insertError) {
    return {
      error: insertError.message || 'Unable to create booking request.',
    };
  }

  revalidatePath('/bookings');
  revalidatePath('/admin/bookings');
  revalidatePath('/admin');
  redirect('/bookings?booked=1');
}

export async function cancelMyBookingAction(
  bookingId: string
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
    .from('facility_bookings')
    .delete()
    .eq('id', bookingId)
    .eq('resident_id', user.id)
    .eq('status', 'pending');

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/bookings');
  revalidatePath('/admin/bookings');
  revalidatePath('/admin');
  return {};
}

export interface UpdateBookingStatusInput {
  bookingId: string;
  status: 'approved' | 'rejected' | 'returned';
  adminRemarks?: string;
}

export interface UpdateBookingStatusResult {
  error?: string;
  booking?: {
    id: string;
    status: BookingStatus;
    admin_remarks: string | null;
    returned_at: string | null;
    approved_by: string | null;
    updated_at: string;
  };
}

export async function updateBookingStatusAction(
  input: UpdateBookingStatusInput
): Promise<UpdateBookingStatusResult> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const trimmedRemarks = (input.adminRemarks ?? '').trim();
  if (input.status === 'rejected' && trimmedRemarks.length < 5) {
    return {
      error: 'Please enter a brief explanation in Admin Remarks before rejecting.',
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

  if (
    !profile?.role ||
    !['kapitan', 'secretary', 'treasurer'].includes(profile.role)
  ) {
    return {
      error:
        'Forbidden. Only the Kapitan, Barangay Secretary, or Treasurer may update facility booking approvals.',
    };
  }

  const updatePayload: {
    status: BookingStatus;
    admin_remarks?: string | null;
    approved_by: string;
    returned_at?: string | null;
  } = {
    status: input.status,
    approved_by: user.id,
  };

  if (input.adminRemarks !== undefined) {
    updatePayload.admin_remarks = trimmedRemarks || null;
  }

  if (input.status === 'returned') {
    updatePayload.returned_at = new Date().toISOString();
  } else {
    updatePayload.returned_at = null;
  }

  const { data: updated, error: updateError } = await supabase
    .from('facility_bookings')
    .update(updatePayload)
    .eq('id', input.bookingId)
    .select('id, status, admin_remarks, returned_at, approved_by, updated_at')
    .single();

  if (updateError || !updated) {
    return {
      error:
        updateError?.message ||
        'Could not update booking status. Verify there is no stock conflict.',
    };
  }

  revalidatePath('/admin/bookings');
  revalidatePath('/bookings');
  revalidatePath('/admin');

  return { booking: updated };
}

// ============================================================================
// 3. EMERGENCY HOTLINES CRUD ACTIONS (SECRETARY & KAPITAN ONLY)
// ============================================================================

export interface SaveHotlineInput {
  id?: string;
  agency_name: string;
  category: HotlineCategory;
  phone_number: string;
  secondary_number?: string | null;
  description: string;
  sort_order?: number;
  is_active?: boolean;
}

export interface SaveHotlineResult {
  error?: string;
  hotline?: EmergencyHotlineRow;
}

export async function saveHotlineAction(
  input: SaveHotlineInput
): Promise<SaveHotlineResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        'Supabase is not configured. Connect .env.local to manage emergency hotlines.',
    };
  }

  const agencyName = input.agency_name.trim();
  const phoneNumber = input.phone_number.trim();
  const secondaryNumber = (input.secondary_number ?? '').trim() || null;
  const description = input.description.trim();
  const sortOrder = Number.isFinite(input.sort_order)
    ? Number(input.sort_order)
    : 50;
  const isActive = input.is_active ?? true;

  if (agencyName.length < 2) {
    return { error: 'Please enter the agency or office name.' };
  }
  if (!ALLOWED_HOTLINE_CATEGORIES.includes(input.category)) {
    return { error: 'Please select a valid hotline category.' };
  }
  if (phoneNumber.length < 3) {
    return { error: 'Please enter a valid primary phone number.' };
  }
  if (description.length < 3) {
    return { error: 'Please enter a short description for this hotline.' };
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
        'Forbidden. Only the Barangay Secretary or Punong Barangay may manage emergency hotlines.',
    };
  }

  if (input.id) {
    const { data, error } = await supabase
      .from('emergency_hotlines')
      .update({
        agency_name: agencyName,
        category: input.category,
        phone_number: phoneNumber,
        secondary_number: secondaryNumber,
        description,
        sort_order: sortOrder,
        is_active: isActive,
      })
      .eq('id', input.id)
      .select('*')
      .single();

    if (error || !data) {
      return { error: error?.message || 'Unable to update hotline.' };
    }

    revalidatePath('/hotlines');
    revalidatePath('/admin/hotlines');
    return { hotline: data };
  }

  const { data, error } = await supabase
    .from('emergency_hotlines')
    .insert({
      agency_name: agencyName,
      category: input.category,
      phone_number: phoneNumber,
      secondary_number: secondaryNumber,
      description,
      sort_order: sortOrder,
      is_active: isActive,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { error: error?.message || 'Unable to add emergency hotline.' };
  }

  revalidatePath('/hotlines');
  revalidatePath('/admin/hotlines');
  return { hotline: data };
}

export async function deleteHotlineAction(
  hotlineId: string
): Promise<{ error?: string }> {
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
        'Forbidden. Only the Barangay Secretary or Punong Barangay may delete hotlines.',
    };
  }

  const { error } = await supabase
    .from('emergency_hotlines')
    .delete()
    .eq('id', hotlineId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/hotlines');
  revalidatePath('/admin/hotlines');
  return {};
}
