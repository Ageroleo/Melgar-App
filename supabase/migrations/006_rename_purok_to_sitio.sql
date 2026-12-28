-- ============================================================================
-- Barangay Digital Portal - Idempotent Terminology Standardization Migration
-- Migration: 006_rename_purok_to_sitio.sql
-- Purpose: Safely checks whether legacy purok columns still exist on profiles,
--          blotter_reports, and announcements, renames them to sitio columns,
--          migrates existing values/constraints/indexes, and refreshes RPCs.
-- Safe to run on both brand-new Sitio schemas and existing legacy databases.
-- ============================================================================

-- 1. PROFILES: purok -> sitio
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'purok'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'sitio'
  ) then
    alter table public.profiles rename column purok to sitio;
  end if;
end
$$;

alter table public.profiles drop constraint if exists profiles_purok_check;
alter table public.profiles drop constraint if exists chk_profiles_sitio;

update public.profiles
set sitio = replace(sitio, 'Purok ', 'Sitio ')
where sitio like 'Purok %';

alter table public.profiles
  alter column sitio set default 'Sitio 1';

alter table public.profiles
  add constraint chk_profiles_sitio
  check (char_length(trim(sitio)) >= 2);

drop index if exists public.idx_profiles_purok;
create index if not exists idx_profiles_sitio on public.profiles (sitio);

comment on table public.profiles is 'User profiles linked to auth.users with Barangay role, Sitio assignment, and RBI verification status.';

-- 2. ANNOUNCEMENTS: target_purok -> target_sitio
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'announcements'
      and column_name = 'target_purok'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'announcements'
      and column_name = 'target_sitio'
  ) then
    alter table public.announcements rename column target_purok to target_sitio;
  end if;
end
$$;

alter table public.announcements drop constraint if exists announcements_target_purok_check;
alter table public.announcements drop constraint if exists chk_announcements_target_sitio;

update public.announcements
set target_sitio = replace(target_sitio, 'Purok ', 'Sitio ')
where target_sitio like 'Purok %';

alter table public.announcements
  add constraint chk_announcements_target_sitio
  check (target_sitio is null or char_length(trim(target_sitio)) >= 2);

drop index if exists public.idx_announcements_target_purok;
create index if not exists idx_announcements_target_sitio on public.announcements (target_sitio);

comment on table public.announcements is 'Barangay notices, ayuda distributions, utility advisories, health schedules, SK youth events, and emergency alerts. NULL target_sitio means all Sitios.';

-- 3. BLOTTER_REPORTS: location_purok -> location_sitio, respondent_purok -> respondent_sitio
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'blotter_reports'
      and column_name = 'location_purok'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'blotter_reports'
      and column_name = 'location_sitio'
  ) then
    alter table public.blotter_reports rename column location_purok to location_sitio;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'blotter_reports'
      and column_name = 'respondent_purok'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'blotter_reports'
      and column_name = 'respondent_sitio'
  ) then
    alter table public.blotter_reports rename column respondent_purok to respondent_sitio;
  end if;
end
$$;

alter table public.blotter_reports drop constraint if exists blotter_reports_location_purok_check;
alter table public.blotter_reports drop constraint if exists chk_blotter_respondent_purok;
alter table public.blotter_reports drop constraint if exists chk_blotter_location_sitio;
alter table public.blotter_reports drop constraint if exists chk_blotter_respondent_sitio;

update public.blotter_reports
set location_sitio = replace(location_sitio, 'Purok ', 'Sitio ')
where location_sitio like 'Purok %';

update public.blotter_reports
set respondent_sitio = replace(respondent_sitio, 'Purok ', 'Sitio ')
where respondent_sitio like 'Purok %';

alter table public.blotter_reports
  add constraint chk_blotter_location_sitio
  check (char_length(trim(location_sitio)) >= 2);

alter table public.blotter_reports
  add constraint chk_blotter_respondent_sitio
  check (respondent_sitio is null or char_length(trim(respondent_sitio)) >= 2);

drop index if exists public.idx_blotter_reports_location_purok;
create index if not exists idx_blotter_reports_location_sitio on public.blotter_reports (location_sitio);

-- 4. CERTIFICATE_REQUESTS: Normalize legacy business_details JSONB key
update public.certificate_requests
set business_details = (business_details - 'business_purok') || jsonb_build_object(
  'business_sitio',
  replace(coalesce(business_details ->> 'business_purok', 'Sitio 1'), 'Purok ', 'Sitio ')
)
where business_details is not null
  and business_details ? 'business_purok'
  and not (business_details ? 'business_sitio');

alter table public.certificate_requests drop constraint if exists chk_certificate_business_required;
alter table public.certificate_requests
  add constraint chk_certificate_business_required
  check (
    certificate_type <> 'business_clearance'
    or (
      business_details is not null
      and nullif(trim(coalesce(business_details ->> 'business_name', '')), '') is not null
      and nullif(trim(coalesce(business_details ->> 'business_type', '')), '') is not null
      and nullif(trim(coalesce(business_details ->> 'business_sitio', '')), '') is not null
    )
  );

-- 5. REFRESH SIGNUP TRIGGER & PUBLIC RPCs TO REFERENCE SITIO COLUMNS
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
  if raw_sitio is not null then
    valid_sitio := replace(raw_sitio, 'Purok ', 'Sitio ');
  else
    valid_sitio := 'Sitio 1';
  end if;

  raw_contact := nullif(trim(coalesce(new.raw_user_meta_data ->> 'contact_number', '')), '');
  raw_address := nullif(trim(coalesce(new.raw_user_meta_data ->> 'address', '')), '');
  raw_avatar := nullif(trim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), '');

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

drop function if exists public.verify_certificate_by_token(uuid);
create or replace function public.verify_certificate_by_token(p_qr_token uuid)
returns table (
  reference_code text,
  certificate_type public.certificate_type,
  status public.certificate_status,
  masked_resident_name text,
  sitio text,
  updated_at timestamptz,
  released_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    cr.reference_code,
    cr.certificate_type,
    cr.status,
    public.mask_resident_name(p.full_name) as masked_resident_name,
    p.sitio,
    cr.updated_at,
    cr.released_at
  from public.certificate_requests cr
  join public.profiles p on p.id = cr.resident_id
  where cr.qr_token = p_qr_token
  limit 1;
$$;

revoke all on function public.verify_certificate_by_token(uuid) from public;
grant execute on function public.verify_certificate_by_token(uuid) to anon, authenticated;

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
