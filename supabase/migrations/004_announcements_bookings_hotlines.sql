-- ============================================================================
-- Barangay Digital Portal - Phase 4: Sitio Standardization, Announcements,
-- Facility Inventory & Bookings Calendar, and Emergency Hotlines
-- Migration: 004_announcements_bookings_hotlines.sql
-- Depends on: 001_initial_schema.sql, 002_certificates_and_storage.sql, 003_blotter_and_hearings.sql
-- ============================================================================

-- 1. EXTEND ENUM TYPES (TRANSACTION-SAFE: AVOID USING NEW ENUM LITERALS DIRECTLY BELOW)
alter type public.announcement_category add value if not exists 'utility_advisory';
alter type public.booking_status add value if not exists 'returned';

-- ============================================================================
-- 2. ANNOUNCEMENTS ENHANCEMENTS & BANNER STORAGE
-- (Legacy column renames live in 006_rename_purok_to_sitio.sql)
-- ============================================================================

alter table public.announcements
  add column if not exists image_url text,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_announcements_updated_at on public.announcements;
create trigger trg_announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

-- Update public announcements RPC (Sitio-filtered + image_url)
drop function if exists public.get_public_announcements(text, public.announcement_category);
create or replace function public.get_public_announcements(
  p_sitio text default null,
  p_category public.announcement_category default null
)
returns table (
  id uuid,
  title text,
  content text,
  category public.announcement_category,
  target_sitio text,
  image_url text,
  author_id uuid,
  author_name text,
  author_role public.user_role,
  is_pinned boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id,
    a.title,
    a.content,
    a.category,
    a.target_sitio,
    a.image_url,
    a.author_id,
    p.full_name as author_name,
    p.role as author_role,
    a.is_pinned,
    a.created_at
  from public.announcements a
  join public.profiles p on p.id = a.author_id
  where (
    p_sitio is null
    or a.target_sitio is null
    or a.target_sitio = p_sitio
  )
  and (
    p_category is null
    or a.category = p_category
  )
  order by a.is_pinned desc, a.created_at desc
  limit 60;
$$;

revoke all on function public.get_public_announcements(text, public.announcement_category) from public;
grant execute on function public.get_public_announcements(text, public.announcement_category) to anon, authenticated;

-- Refresh announcements RLS so staff_sk_bhw can publish & manage sk_youth, health, emergency, utility_advisory
drop policy if exists "announcements_insert_officials" on public.announcements;
create policy "announcements_insert_officials"
  on public.announcements
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and (
      public.has_role(array['secretary', 'captain']::public.user_role[])
      or (
        public.has_role(array['staff_sk_bhw']::public.user_role[])
        and category::text in ('sk_youth', 'health', 'emergency', 'utility_advisory')
      )
    )
  );

drop policy if exists "announcements_update_officials" on public.announcements;
create policy "announcements_update_officials"
  on public.announcements
  for update
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or (
      public.has_role(array['staff_sk_bhw']::public.user_role[])
      and author_id = (select auth.uid())
      and category::text in ('sk_youth', 'health', 'emergency', 'utility_advisory')
    )
  )
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or (
      public.has_role(array['staff_sk_bhw']::public.user_role[])
      and author_id = (select auth.uid())
      and category::text in ('sk_youth', 'health', 'emergency', 'utility_advisory')
    )
  );

drop policy if exists "announcements_delete_officials" on public.announcements;
create policy "announcements_delete_officials"
  on public.announcements
  for delete
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or (
      public.has_role(array['staff_sk_bhw']::public.user_role[])
      and author_id = (select auth.uid())
      and category::text in ('sk_youth', 'health', 'emergency', 'utility_advisory')
    )
  );

-- Public storage bucket: announcement-banners
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'announcement-banners',
  'announcement-banners',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "announcement_banners_public_read" on storage.objects;
create policy "announcement_banners_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'announcement-banners');

drop policy if exists "announcement_banners_staff_insert" on storage.objects;
create policy "announcement_banners_staff_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'announcement-banners'
    and public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

drop policy if exists "announcement_banners_staff_update" on storage.objects;
create policy "announcement_banners_staff_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'announcement-banners'
    and public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

drop policy if exists "announcement_banners_staff_delete" on storage.objects;
create policy "announcement_banners_staff_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'announcement-banners'
    and public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

-- ============================================================================
-- 3. FACILITY INVENTORY & BOOKING OVERLAP / PRIVACY RULES
-- ============================================================================

create table if not exists public.facility_inventory (
  id uuid primary key default gen_random_uuid(),
  item_type public.facility_item_type not null unique,
  display_name text not null check (char_length(trim(display_name)) >= 2),
  total_available_stock integer not null check (total_available_stock >= 0),
  unit_label text not null check (char_length(trim(unit_label)) >= 1),
  description text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.facility_inventory is 'Master inventory stock and venue capacities for Barangay Covered Court and borrowable equipment.';

drop trigger if exists trg_facility_inventory_updated_at on public.facility_inventory;
create trigger trg_facility_inventory_updated_at
  before update on public.facility_inventory
  for each row execute function public.set_updated_at();

alter table public.facility_inventory enable row level security;

drop policy if exists "facility_inventory_select_public" on public.facility_inventory;
create policy "facility_inventory_select_public"
  on public.facility_inventory
  for select
  to anon, authenticated
  using (true);

drop policy if exists "facility_inventory_manage_executive" on public.facility_inventory;
create policy "facility_inventory_manage_executive"
  on public.facility_inventory
  for all
  to authenticated
  using (public.has_role(array['secretary', 'captain']::public.user_role[]))
  with check (public.has_role(array['secretary', 'captain']::public.user_role[]));

-- Seed default Barangay assets
insert into public.facility_inventory (
  item_type,
  display_name,
  total_available_stock,
  unit_label,
  description,
  is_active
)
values
  (
    'covered_court',
    'Barangay Covered Court',
    1,
    'venue',
    'Multi-purpose covered court for community assemblies, SK sports leagues, and approved resident events.',
    true
  ),
  (
    'tents',
    'Foldable Canopy Tents (3m × 3m)',
    10,
    'tents',
    'Heavy-duty shade tents available for family gatherings, wakes, and Sitio outreach activities.',
    true
  ),
  (
    'monoblock_chairs',
    'Monoblock Event Chairs',
    200,
    'chairs',
    'Stackable plastic chairs borrowed in bundles for verified Barangay residents.',
    true
  ),
  (
    'sound_system',
    'Portable PA & Sound System',
    2,
    'sets',
    'Dual-speaker PA system with wireless microphones for assemblies and community events.',
    true
  )
on conflict (item_type) do nothing;

-- Enhance facility_bookings columns
alter table public.facility_bookings
  add column if not exists admin_remarks text,
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists returned_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

comment on column public.facility_bookings.admin_remarks is 'Staff pickup/return notes or rejection explanation.';
comment on column public.facility_bookings.approved_by is 'Barangay official who approved, rejected, or logged return of the booking.';
comment on column public.facility_bookings.returned_at is 'Timestamp when borrowed items were returned and stock restored.';

drop trigger if exists trg_facility_bookings_updated_at on public.facility_bookings;
create trigger trg_facility_bookings_updated_at
  before update on public.facility_bookings
  for each row execute function public.set_updated_at();

create index if not exists idx_facility_bookings_approved_slots
  on public.facility_bookings (item_type, start_datetime, end_datetime)
  where returned_at is null;

create index if not exists idx_facility_bookings_approved_by
  on public.facility_bookings (approved_by)
  where approved_by is not null;

-- Atomic overlap & stock capacity enforcement trigger
create or replace function public.enforce_facility_booking_availability()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  max_stock integer;
  booked_qty integer;
begin
  if new.end_datetime <= new.start_datetime then
    raise exception 'End date/time must be strictly after start date/time.';
  end if;

  -- Stamp returned_at automatically when status transitions to returned
  if new.status::text = 'returned' then
    new.returned_at := coalesce(new.returned_at, now());
    return new;
  elsif tg_op = 'UPDATE' and old.status::text = 'returned' and new.status::text <> 'returned' then
    new.returned_at := null;
  end if;

  -- Validate stock against active approved overlapping bookings on insert or approval
  if tg_op = 'INSERT' or new.status::text = 'approved' then
    select total_available_stock
    into max_stock
    from public.facility_inventory
    where item_type = new.item_type
      and is_active = true;

    if max_stock is null then
      raise exception 'Requested barangay asset is currently unavailable.';
    end if;

    select coalesce(sum(quantity), 0)
    into booked_qty
    from public.facility_bookings
    where item_type = new.item_type
      and id is distinct from new.id
      and status::text = 'approved'
      and returned_at is null
      and start_datetime < new.end_datetime
      and end_datetime > new.start_datetime;

    if booked_qty + new.quantity > max_stock then
      raise exception 'Insufficient remaining stock for this time range. Only % remaining out of %.',
        greatest(max_stock - booked_qty, 0), max_stock;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_facility_bookings_availability on public.facility_bookings;
create trigger trg_facility_bookings_availability
  before insert or update on public.facility_bookings
  for each row execute function public.enforce_facility_booking_availability();

-- Optimize facility_bookings RLS (keeps resident_id & event_purpose strictly private to owner & staff)
drop policy if exists "facility_bookings_select_own_or_staff" on public.facility_bookings;
create policy "facility_bookings_select_own_or_staff"
  on public.facility_bookings
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

drop policy if exists "facility_bookings_insert_resident" on public.facility_bookings;
create policy "facility_bookings_insert_resident"
  on public.facility_bookings
  for insert
  to authenticated
  with check (
    (select auth.uid()) = resident_id
    and status::text = 'pending'
    and approved_by is null
    and returned_at is null
  );

drop policy if exists "facility_bookings_update_staff" on public.facility_bookings;
create policy "facility_bookings_update_staff"
  on public.facility_bookings
  for update
  to authenticated
  using (
    public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  )
  with check (
    public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

drop policy if exists "facility_bookings_delete_pending_or_admin" on public.facility_bookings;
create policy "facility_bookings_delete_pending_or_admin"
  on public.facility_bookings
  for delete
  to authenticated
  using (
    ((select auth.uid()) = resident_id and status::text = 'pending')
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

-- Privacy-preserving calendar availability RPC:
-- Exposes ONLY item_type, quantity, start_datetime, end_datetime, and status
-- for active approved slots (NEVER exposes resident_id or event_purpose to other residents).
create or replace function public.get_approved_booking_slots(
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns table (
  id uuid,
  item_type public.facility_item_type,
  quantity integer,
  start_datetime timestamptz,
  end_datetime timestamptz,
  status public.booking_status
)
language sql
stable
security definer
set search_path = public
as $$
  select
    fb.id,
    fb.item_type,
    fb.quantity,
    fb.start_datetime,
    fb.end_datetime,
    fb.status
  from public.facility_bookings fb
  where fb.status::text = 'approved'
    and fb.returned_at is null
    and (p_from is null or fb.end_datetime >= p_from)
    and (p_to is null or fb.start_datetime <= p_to)
  order by fb.start_datetime asc;
$$;

revoke all on function public.get_approved_booking_slots(timestamptz, timestamptz) from public;
grant execute on function public.get_approved_booking_slots(timestamptz, timestamptz) to authenticated;

-- ============================================================================
-- 4. EMERGENCY HOTLINES DIRECTORY TABLE & ORIENTAL MINDORO / NAUJAN SEED DATA
-- ============================================================================

create table if not exists public.emergency_hotlines (
  id uuid primary key default gen_random_uuid(),
  agency_name text not null check (char_length(trim(agency_name)) >= 2),
  category text not null check (
    category in ('barangay', 'medical', 'rescue_fire', 'police', 'utility')
  ),
  phone_number text not null check (char_length(trim(phone_number)) >= 3),
  secondary_number text,
  description text not null check (char_length(trim(description)) >= 3),
  sort_order integer not null default 10,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.emergency_hotlines is 'Admin-editable local emergency response, medical, police/fire, and utility hotlines.';

drop trigger if exists trg_emergency_hotlines_updated_at on public.emergency_hotlines;
create trigger trg_emergency_hotlines_updated_at
  before update on public.emergency_hotlines
  for each row execute function public.set_updated_at();

create index if not exists idx_emergency_hotlines_active_sort
  on public.emergency_hotlines (is_active, sort_order asc, agency_name asc);

alter table public.emergency_hotlines enable row level security;

drop policy if exists "emergency_hotlines_select_public" on public.emergency_hotlines;
create policy "emergency_hotlines_select_public"
  on public.emergency_hotlines
  for select
  to anon, authenticated
  using (
    is_active = true
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "emergency_hotlines_manage_executive" on public.emergency_hotlines;
create policy "emergency_hotlines_manage_executive"
  on public.emergency_hotlines
  for all
  to authenticated
  using (public.has_role(array['secretary', 'captain']::public.user_role[]))
  with check (public.has_role(array['secretary', 'captain']::public.user_role[]));

-- Seed realistic Oriental Mindoro / Naujan hotlines (idempotent)
insert into public.emergency_hotlines (
  agency_name,
  category,
  phone_number,
  secondary_number,
  description,
  sort_order,
  is_active
)
select *
from (
  values
    (
      'Barangay Tanod Outpost (BPSO)',
      'barangay',
      '0917-555-0142',
      '(043) 208-0142',
      '24/7 Barangay Peace & Order desk, Sitio night patrols, and immediate local response.',
      10,
      true
    ),
    (
      'Barangay Hall Secretary Desk',
      'barangay',
      '(043) 208-0101',
      '0918-555-0101',
      'Official desk for certificates, RBI Sitio verification, equipment borrowing, and KP inquiries (Mon–Fri, 8AM–5PM).',
      20,
      true
    ),
    (
      'Barangay Health Station (BHS)',
      'medical',
      '0918-555-0130',
      null,
      'Maternal care, pediatric vaccination, blood pressure monitoring, and BHW triage desk.',
      30,
      true
    ),
    (
      'MDRRMO Naujan Rescue & Ambulance',
      'rescue_fire',
      '0917-821-9110',
      '(043) 208-3211',
      '24/7 Municipal Disaster Risk Reduction & Management Office — flood response, typhoon rescue, and emergency ambulance dispatch.',
      40,
      true
    ),
    (
      'Naujan Municipal Police Station (PNP)',
      'police',
      '0998-598-5820',
      '911',
      '24/7 urgent crime reporting, traffic emergencies, and law enforcement assistance.',
      50,
      true
    ),
    (
      'Bureau of Fire Protection (BFP) Naujan',
      'rescue_fire',
      '0917-840-2160',
      '(043) 208-3160',
      '24/7 fire suppression, hazardous emergency response, and rescue dispatch.',
      60,
      true
    ),
    (
      'ORMECO Emergency Hotline',
      'utility',
      '(043) 288-7801',
      '0917-867-6326',
      'Oriental Mindoro Electric Cooperative — power outages, downed lines, transformer sparks, and scheduled brownout advisories.',
      70,
      true
    ),
    (
      'Naujan Water & Public Utilities Desk',
      'utility',
      '(043) 208-3415',
      null,
      'Water supply interruption reports, mainline leaks, and barangay drainage/utility coordination.',
      80,
      true
    )
) as seed(agency_name, category, phone_number, secondary_number, description, sort_order, is_active)
where not exists (
  select 1 from public.emergency_hotlines eh
  where eh.agency_name = seed.agency_name
);
