-- ============================================================================
-- Barangay Digital Portal - Phase 1 Initial Database Schema & RLS Policies
-- Migration: 001_initial_schema.sql
-- Target: Supabase PostgreSQL (Auth, Database, Storage)
-- ============================================================================

-- 1. EXTENSIONS
create extension if not exists pgcrypto with schema extensions;

-- 2. CUSTOM ENUM TYPES
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum (
      'resident',
      'secretary',
      'captain',
      'staff_sk_bhw'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'announcement_category') then
    create type public.announcement_category as enum (
      'general',
      'ayuda',
      'health',
      'sk_youth',
      'emergency'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'certificate_type') then
    create type public.certificate_type as enum (
      'barangay_clearance',
      'indigency',
      'residency',
      'business_clearance',
      'first_time_jobseeker'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'certificate_status') then
    create type public.certificate_status as enum (
      'pending',
      'under_review',
      'ready_for_pickup',
      'released',
      'rejected'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'blotter_status') then
    create type public.blotter_status as enum (
      'filed',
      'mediation_scheduled',
      'settled',
      'cfa_issued'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'facility_item_type') then
    create type public.facility_item_type as enum (
      'covered_court',
      'tents',
      'monoblock_chairs',
      'sound_system'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'booking_status') then
    create type public.booking_status as enum (
      'pending',
      'approved',
      'rejected'
    );
  end if;
end
$$;

-- ============================================================================
-- 3. CORE TABLES
-- ============================================================================

-- 3.1 Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  role public.user_role not null default 'resident',
  sitio text not null default 'Sitio 1' check (
    char_length(trim(sitio)) >= 2
  ),
  contact_number text,
  address text,
  avatar_url text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'User profiles linked to auth.users with Barangay role, Sitio assignment, and RBI verification status.';

-- 3.2 Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 3),
  content text not null check (char_length(trim(content)) >= 5),
  category public.announcement_category not null default 'general',
  target_sitio text check (
    target_sitio is null
    or char_length(trim(target_sitio)) >= 2
  ),
  author_id uuid not null references public.profiles(id) on delete restrict,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.announcements is 'Barangay notices, ayuda distributions, health schedules, SK youth events, and emergency alerts. NULL target_sitio means all Sitios.';

-- 3.3 Certificate Requests
create sequence if not exists public.certificate_ref_seq start with 1 increment by 1;

create table if not exists public.certificate_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  resident_id uuid not null references public.profiles(id) on delete cascade,
  certificate_type public.certificate_type not null,
  purpose text not null check (char_length(trim(purpose)) >= 3),
  status public.certificate_status not null default 'pending',
  remarks text,
  qr_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.certificate_requests is 'Digital requests for Barangay clearances, indigency, residency, business clearances, and first-time jobseeker certificates.';

-- 3.4 Katarungang Pambarangay Blotter Reports (Strictly Private)
create sequence if not exists public.blotter_case_seq start with 1 increment by 1;

create table if not exists public.blotter_reports (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  complainant_id uuid not null references public.profiles(id) on delete restrict,
  respondent_name text not null check (char_length(trim(respondent_name)) >= 2),
  incident_type text not null check (char_length(trim(incident_type)) >= 2),
  incident_date timestamptz not null,
  location_sitio text not null check (
    char_length(trim(location_sitio)) >= 2
  ),
  narrative text not null check (char_length(trim(narrative)) >= 10),
  evidence_urls text[] not null default '{}',
  status public.blotter_status not null default 'filed',
  mediation_schedule timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.blotter_reports is 'Confidential Katarungang Pambarangay incident and blotter records accessible strictly to the complainant, secretary, and captain.';

-- 3.5 Facility & Equipment Bookings
create table if not exists public.facility_bookings (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.profiles(id) on delete cascade,
  item_type public.facility_item_type not null,
  quantity integer not null default 1 check (quantity > 0),
  event_purpose text not null check (char_length(trim(event_purpose)) >= 3),
  start_datetime timestamptz not null,
  end_datetime timestamptz not null,
  status public.booking_status not null default 'pending',
  created_at timestamptz not null default now(),
  constraint chk_facility_booking_time_range check (end_datetime > start_datetime)
);

comment on table public.facility_bookings is 'Resident reservations for Barangay covered court, tents, monoblock chairs, and sound system.';

-- ============================================================================
-- 4. INDEXES
-- ============================================================================

-- Profiles
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_sitio on public.profiles (sitio);
create index if not exists idx_profiles_is_verified on public.profiles (is_verified);

-- Announcements
create index if not exists idx_announcements_feed on public.announcements (is_pinned desc, created_at desc);
create index if not exists idx_announcements_target_sitio on public.announcements (target_sitio);
create index if not exists idx_announcements_category on public.announcements (category);
create index if not exists idx_announcements_author_id on public.announcements (author_id);

-- Certificate Requests
create index if not exists idx_certificate_requests_resident on public.certificate_requests (resident_id, created_at desc);
create index if not exists idx_certificate_requests_status on public.certificate_requests (status, created_at desc);
create index if not exists idx_certificate_requests_qr_token on public.certificate_requests (qr_token);

-- Blotter Reports
create index if not exists idx_blotter_reports_complainant on public.blotter_reports (complainant_id, created_at desc);
create index if not exists idx_blotter_reports_status on public.blotter_reports (status, created_at desc);
create index if not exists idx_blotter_reports_location_sitio on public.blotter_reports (location_sitio);
create index if not exists idx_blotter_reports_mediation_schedule on public.blotter_reports (mediation_schedule)
  where mediation_schedule is not null;

-- Facility Bookings
create index if not exists idx_facility_bookings_resident on public.facility_bookings (resident_id, created_at desc);
create index if not exists idx_facility_bookings_schedule on public.facility_bookings (item_type, start_datetime, end_datetime);
create index if not exists idx_facility_bookings_status on public.facility_bookings (status, start_datetime);

-- ============================================================================
-- 5. SECURITY DEFINER HELPER FUNCTIONS (PREVENT RLS RECURSION)
-- ============================================================================

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

create or replace function public.has_role(allowed_roles public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = any(allowed_roles), false);
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

revoke all on function public.has_role(public.user_role[]) from public;
grant execute on function public.has_role(public.user_role[]) to authenticated;

-- ============================================================================
-- 6. AUTOMATION TRIGGERS & DATA INTEGRITY FUNCTIONS
-- ============================================================================

-- 6.1 Generic updated_at stamper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_certificate_requests_updated_at on public.certificate_requests;
create trigger trg_certificate_requests_updated_at
  before update on public.certificate_requests
  for each row execute function public.set_updated_at();

-- 6.2 Auto-generate Certificate Reference Code (e.g., BRGY-2026-0001)
create or replace function public.generate_certificate_reference_code()
returns trigger
language plpgsql
as $$
declare
  seq_val bigint;
  yr text;
begin
  if new.reference_code is null or trim(new.reference_code) = '' then
    seq_val := nextval('public.certificate_ref_seq');
    yr := to_char(now() at time zone 'Asia/Manila', 'YYYY');
    new.reference_code := 'BRGY-' || yr || '-' || lpad(seq_val::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_certificate_requests_ref_code on public.certificate_requests;
create trigger trg_certificate_requests_ref_code
  before insert on public.certificate_requests
  for each row execute function public.generate_certificate_reference_code();

-- 6.3 Auto-generate Katarungang Pambarangay Case Number (e.g., KP-2026-0001)
create or replace function public.generate_blotter_case_number()
returns trigger
language plpgsql
as $$
declare
  seq_val bigint;
  yr text;
begin
  if new.case_number is null or trim(new.case_number) = '' then
    seq_val := nextval('public.blotter_case_seq');
    yr := to_char(now() at time zone 'Asia/Manila', 'YYYY');
    new.case_number := 'KP-' || yr || '-' || lpad(seq_val::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_blotter_reports_case_number on public.blotter_reports;
create trigger trg_blotter_reports_case_number
  before insert on public.blotter_reports
  for each row execute function public.generate_blotter_case_number();

-- 6.4 Protect sensitive profile columns (role, is_verified) against privilege escalation
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  -- Allow direct SQL Editor / service_role administrative updates
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role();

  -- Non-secretary/non-captain users may never alter role or verification state
  if actor_role not in ('secretary', 'captain') then
    if new.role is distinct from old.role then
      raise exception 'Insufficient permissions to modify user role.';
    end if;
    if new.is_verified is distinct from old.is_verified then
      raise exception 'Insufficient permissions to modify resident verification status.';
    end if;
  end if;

  -- Secretaries may verify residents and adjust non-captain roles,
  -- but only the Punong Barangay (captain) may assign or alter the captain role.
  if actor_role = 'secretary' and new.role is distinct from old.role then
    if old.role = 'captain' or new.role = 'captain' then
      raise exception 'Only the Barangay Captain may assign or modify the captain role.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_sensitive on public.profiles;
create trigger trg_profiles_protect_sensitive
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- 6.5 Protect official-only blotter fields when updated by complainant
create or replace function public.protect_blotter_official_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role();

  if actor_role not in ('secretary', 'captain') then
    if old.status <> 'filed' then
      raise exception 'Blotter record can no longer be edited once mediation or resolution has started.';
    end if;
    if new.status is distinct from old.status
      or new.mediation_schedule is distinct from old.mediation_schedule
      or new.case_number is distinct from old.case_number
      or new.complainant_id is distinct from old.complainant_id then
      raise exception 'Only Barangay Secretary or Captain may modify blotter case status or mediation schedule.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_blotter_protect_official on public.blotter_reports;
create trigger trg_blotter_protect_official
  before update on public.blotter_reports
  for each row execute function public.protect_blotter_official_columns();

-- 6.6 Auto-create public.profiles row when a new auth.users account signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  raw_sitio text;
  valid_sitio text;
  raw_contact text;
  raw_address text;
  raw_avatar text;
begin
  raw_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if raw_name is null or char_length(raw_name) < 2 then
    raw_name := coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Barangay Resident');
    if char_length(raw_name) < 2 then
      raw_name := 'Barangay Resident';
    end if;
  end if;

  raw_sitio := nullif(trim(coalesce(new.raw_user_meta_data ->> 'sitio', '')), '');
  if raw_sitio is not null and char_length(raw_sitio) >= 2 then
    valid_sitio := raw_sitio;
  else
    valid_sitio := 'Sitio 1';
  end if;

  raw_contact := nullif(trim(coalesce(new.raw_user_meta_data ->> 'contact_number', '')), '');
  raw_address := nullif(trim(coalesce(new.raw_user_meta_data ->> 'address', '')), '');
  raw_avatar := nullif(trim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), '');

  -- Always enforce default role = 'resident' and is_verified = false on signup
  insert into public.profiles (
    id,
    full_name,
    role,
    sitio,
    contact_number,
    address,
    avatar_url,
    is_verified
  )
  values (
    new.id,
    raw_name,
    'resident',
    valid_sitio,
    raw_contact,
    raw_address,
    raw_avatar,
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.announcements enable row level security;
alter table public.certificate_requests enable row level security;
alter table public.blotter_reports enable row level security;
alter table public.facility_bookings enable row level security;

-- ----------------------------------------------------------------------------
-- 7.1 PROFILES POLICIES
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff"
  on public.profiles
  for select
  to authenticated
  using (
    auth.uid() = id
    or public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

drop policy if exists "profiles_insert_own_resident" on public.profiles;
create policy "profiles_insert_own_resident"
  on public.profiles
  for insert
  to authenticated
  with check (
    auth.uid() = id
    and role = 'resident'
    and is_verified = false
  );

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles
  for update
  to authenticated
  using (
    auth.uid() = id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  )
  with check (
    auth.uid() = id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

-- ----------------------------------------------------------------------------
-- 7.2 ANNOUNCEMENTS POLICIES
-- ----------------------------------------------------------------------------
drop policy if exists "announcements_select_public" on public.announcements;
create policy "announcements_select_public"
  on public.announcements
  for select
  to anon, authenticated
  using (true);

drop policy if exists "announcements_insert_officials" on public.announcements;
create policy "announcements_insert_officials"
  on public.announcements
  for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and (
      public.has_role(array['secretary', 'captain']::public.user_role[])
      or (
        public.has_role(array['staff_sk_bhw']::public.user_role[])
        and category in ('sk_youth', 'health', 'emergency')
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
      and author_id = auth.uid()
      and category in ('sk_youth', 'health', 'emergency')
    )
  )
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or (
      public.has_role(array['staff_sk_bhw']::public.user_role[])
      and author_id = auth.uid()
      and category in ('sk_youth', 'health', 'emergency')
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
      and author_id = auth.uid()
      and category in ('sk_youth', 'health', 'emergency')
    )
  );

-- ----------------------------------------------------------------------------
-- 7.3 CERTIFICATE REQUESTS POLICIES
-- ----------------------------------------------------------------------------
drop policy if exists "certificate_requests_select_own_or_admin" on public.certificate_requests;
create policy "certificate_requests_select_own_or_admin"
  on public.certificate_requests
  for select
  to authenticated
  using (
    auth.uid() = resident_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "certificate_requests_insert_resident" on public.certificate_requests;
create policy "certificate_requests_insert_resident"
  on public.certificate_requests
  for insert
  to authenticated
  with check (
    auth.uid() = resident_id
    and status = 'pending'
    and remarks is null
  );

drop policy if exists "certificate_requests_update_admin" on public.certificate_requests;
create policy "certificate_requests_update_admin"
  on public.certificate_requests
  for update
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
  )
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "certificate_requests_delete_pending_or_captain" on public.certificate_requests;
create policy "certificate_requests_delete_pending_or_captain"
  on public.certificate_requests
  for delete
  to authenticated
  using (
    (auth.uid() = resident_id and status = 'pending')
    or public.has_role(array['captain']::public.user_role[])
  );

-- ----------------------------------------------------------------------------
-- 7.4 BLOTTER REPORTS POLICIES (STRICTLY PRIVATE: COMPLAINANT, SECRETARY, CAPTAIN)
-- ----------------------------------------------------------------------------
drop policy if exists "blotter_reports_select_private" on public.blotter_reports;
create policy "blotter_reports_select_private"
  on public.blotter_reports
  for select
  to authenticated
  using (
    auth.uid() = complainant_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "blotter_reports_insert_private" on public.blotter_reports;
create policy "blotter_reports_insert_private"
  on public.blotter_reports
  for insert
  to authenticated
  with check (
    (
      auth.uid() = complainant_id
      and status = 'filed'
      and mediation_schedule is null
    )
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "blotter_reports_update_private" on public.blotter_reports;
create policy "blotter_reports_update_private"
  on public.blotter_reports
  for update
  to authenticated
  using (
    auth.uid() = complainant_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  )
  with check (
    auth.uid() = complainant_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "blotter_reports_delete_captain_only" on public.blotter_reports;
create policy "blotter_reports_delete_captain_only"
  on public.blotter_reports
  for delete
  to authenticated
  using (
    public.has_role(array['captain']::public.user_role[])
  );

-- ----------------------------------------------------------------------------
-- 7.5 FACILITY BOOKINGS POLICIES
-- ----------------------------------------------------------------------------
drop policy if exists "facility_bookings_select_own_or_staff" on public.facility_bookings;
create policy "facility_bookings_select_own_or_staff"
  on public.facility_bookings
  for select
  to authenticated
  using (
    auth.uid() = resident_id
    or public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[])
  );

drop policy if exists "facility_bookings_insert_resident" on public.facility_bookings;
create policy "facility_bookings_insert_resident"
  on public.facility_bookings
  for insert
  to authenticated
  with check (
    auth.uid() = resident_id
    and status = 'pending'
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
    (auth.uid() = resident_id and status = 'pending')
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

-- ============================================================================
-- 8. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- ============================================================================

-- Public avatars bucket (2 MB limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Private blotter evidence bucket (10 MB limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blotter-evidence',
  'blotter-evidence',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS: Avatars (public read, owner write in <user_id>/* folder)
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'avatars');

drop policy if exists "avatars_owner_insert" on storage.objects;
create policy "avatars_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_update" on storage.objects;
create policy "avatars_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_delete" on storage.objects;
create policy "avatars_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS: Blotter Evidence (strictly private: uploader, secretary, captain)
drop policy if exists "blotter_evidence_private_read" on storage.objects;
create policy "blotter_evidence_private_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'blotter-evidence'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(array['secretary', 'captain']::public.user_role[])
    )
  );

drop policy if exists "blotter_evidence_owner_insert" on storage.objects;
create policy "blotter_evidence_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'blotter-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "blotter_evidence_owner_or_captain_delete" on storage.objects;
create policy "blotter_evidence_owner_or_captain_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'blotter-evidence'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_role(array['captain']::public.user_role[])
    )
  );

-- ============================================================================
-- 9. SAFE PUBLIC ANNOUNCEMENT FEED RPC (EXPOSES AUTHOR NAME/ROLE ONLY, NO PII)
-- ============================================================================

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
  limit 50;
$$;

revoke all on function public.get_public_announcements(text, public.announcement_category) from public;
grant execute on function public.get_public_announcements(text, public.announcement_category) to anon, authenticated;

