-- ============================================================================
-- Barangay Digital Portal - Official Named Sitios & Automatic DB Sorting
-- Migration: 010_named_sitios_and_sorting.sql
-- Official Sitios (Canonical Order):
--   1. Balunbon
--   2. Ilaya 1
--   3. Ilaya 2
--   4. Hilltop
--   5. Centro
--   6. Centro-East
--   7. Bonifacio
-- ============================================================================

-- 1. IMMUTABLE SITIO HELPERS (NORMALIZATION & CANONICAL SORT ORDER)
create or replace function public.normalize_sitio_name(raw_value text)
returns text
language plpgsql
immutable
as $$
declare
  cleaned text;
begin
  cleaned := nullif(trim(coalesce(raw_value, '')), '');
  if cleaned is null then
    return null;
  end if;

  return case cleaned
    when 'Sitio 1' then 'Balunbon'
    when 'Purok 1' then 'Balunbon'
    when 'Sitio 2' then 'Ilaya 1'
    when 'Purok 2' then 'Ilaya 1'
    when 'Sitio 3' then 'Ilaya 2'
    when 'Purok 3' then 'Ilaya 2'
    when 'Sitio 4' then 'Hilltop'
    when 'Purok 4' then 'Hilltop'
    when 'Sitio 5' then 'Centro'
    when 'Purok 5' then 'Centro'
    when 'Sitio 6' then 'Centro-East'
    when 'Purok 6' then 'Centro-East'
    when 'Sitio 7' then 'Bonifacio'
    when 'Purok 7' then 'Bonifacio'
    else cleaned
  end;
end;
$$;

create or replace function public.sitio_sort_order(sitio_name text)
returns integer
language sql
immutable
as $$
  select case public.normalize_sitio_name(sitio_name)
    when 'Balunbon' then 1
    when 'Ilaya 1' then 2
    when 'Ilaya 2' then 3
    when 'Hilltop' then 4
    when 'Centro' then 5
    when 'Centro-East' then 6
    when 'Bonifacio' then 7
    else 99
  end;
$$;

-- 2. BACKFILL LEGACY SITIO NAMES ACROSS ALL TABLES
update public.profiles
set
  sitio = coalesce(public.normalize_sitio_name(sitio), 'Balunbon'),
  assigned_sitio = public.normalize_sitio_name(assigned_sitio)
where sitio like 'Sitio %'
   or sitio like 'Purok %'
   or assigned_sitio like 'Sitio %'
   or assigned_sitio like 'Purok %';

update public.announcements
set target_sitio = public.normalize_sitio_name(target_sitio)
where target_sitio is not null
  and (target_sitio like 'Sitio %' or target_sitio like 'Purok %');

update public.blotter_reports
set
  location_sitio = coalesce(public.normalize_sitio_name(location_sitio), 'Balunbon'),
  respondent_sitio = public.normalize_sitio_name(respondent_sitio)
where location_sitio like 'Sitio %'
   or location_sitio like 'Purok %'
   or respondent_sitio like 'Sitio %'
   or respondent_sitio like 'Purok %';

update public.households
set sitio = coalesce(public.normalize_sitio_name(sitio), 'Balunbon')
where sitio like 'Sitio %' or sitio like 'Purok %';

update public.bhs_appointments
set patient_sitio = coalesce(public.normalize_sitio_name(patient_sitio), 'Balunbon')
where patient_sitio like 'Sitio %' or patient_sitio like 'Purok %';

update public.barangay_complaints
set location_sitio = coalesce(public.normalize_sitio_name(location_sitio), 'Balunbon')
where location_sitio like 'Sitio %' or location_sitio like 'Purok %';

update public.cedula_ctc_logs
set sitio = coalesce(public.normalize_sitio_name(sitio), 'Balunbon')
where sitio like 'Sitio %' or sitio like 'Purok %';

-- 3. DEFAULTS & OFFICIAL 7-SITIO CHECK CONSTRAINTS
alter table public.profiles drop constraint if exists chk_profiles_sitio;
alter table public.profiles alter column sitio set default 'Balunbon';
alter table public.profiles
  add constraint chk_profiles_sitio
  check (sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio'));

alter table public.profiles drop constraint if exists chk_profiles_assigned_sitio;
alter table public.profiles
  add constraint chk_profiles_assigned_sitio
  check (
    assigned_sitio is null
    or assigned_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio')
  );

alter table public.announcements drop constraint if exists chk_announcements_target_sitio;
alter table public.announcements
  add constraint chk_announcements_target_sitio
  check (
    target_sitio is null
    or target_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio')
  );

alter table public.blotter_reports drop constraint if exists chk_blotter_location_sitio;
alter table public.blotter_reports
  add constraint chk_blotter_location_sitio
  check (location_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio'));

alter table public.blotter_reports drop constraint if exists chk_blotter_respondent_sitio;
alter table public.blotter_reports
  add constraint chk_blotter_respondent_sitio
  check (
    respondent_sitio is null
    or respondent_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio')
  );

alter table public.households drop constraint if exists chk_households_sitio;
alter table public.households
  add constraint chk_households_sitio
  check (sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio'));

alter table public.bhs_appointments drop constraint if exists chk_bhs_patient_sitio;
alter table public.bhs_appointments
  add constraint chk_bhs_patient_sitio
  check (patient_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio'));

alter table public.barangay_complaints drop constraint if exists chk_complaints_location_sitio;
alter table public.barangay_complaints
  add constraint chk_complaints_location_sitio
  check (location_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio'));

alter table public.cedula_ctc_logs drop constraint if exists chk_cedula_sitio;
alter table public.cedula_ctc_logs alter column sitio set default 'Balunbon';
alter table public.cedula_ctc_logs
  add constraint chk_cedula_sitio
  check (sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio'));

-- 4. GENERATED SORT COLUMN + INDEXES + SORTED VIEWS FOR AUTOMATIC SITIO ORDERING
alter table public.profiles
  add column if not exists sitio_order integer
  generated always as (public.sitio_sort_order(sitio)) stored;

alter table public.households
  add column if not exists sitio_order integer
  generated always as (public.sitio_sort_order(sitio)) stored;

create index if not exists idx_profiles_sitio_order_name
  on public.profiles (sitio_order asc, full_name asc);

create index if not exists idx_households_sitio_order_updated
  on public.households (sitio_order asc, updated_at desc);

create or replace view public.profiles_sorted_by_sitio
with (security_invoker = true) as
select *
from public.profiles
order by sitio_order asc, full_name asc;

create or replace view public.households_sorted_by_sitio
with (security_invoker = true) as
select *
from public.households
order by sitio_order asc, updated_at desc;

comment on column public.profiles.sitio_order is 'Canonical Sitio sort key (1=Balunbon .. 7=Bonifacio) for automatic database sorting.';
comment on column public.households.sitio_order is 'Canonical Sitio sort key (1=Balunbon .. 7=Bonifacio) for automatic RBI sorting.';

-- 5. REFRESH SIGNUP TRIGGER & RBI SUMMARY RPC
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

  raw_sitio := public.normalize_sitio_name(new.raw_user_meta_data ->> 'sitio');
  if raw_sitio in ('Balunbon', 'Ilaya 1', 'Ilaya 2', 'Hilltop', 'Centro', 'Centro-East', 'Bonifacio') then
    valid_sitio := raw_sitio;
  else
    raise exception 'A valid Barangay Sitio (Balunbon, Ilaya 1, Ilaya 2, Hilltop, Centro, Centro-East, or Bonifacio) is required.';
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

create or replace function public.get_rbi_sitio_summary()
returns table (
  sitio text,
  households_count bigint,
  verified_households_count bigint,
  four_ps_count bigint,
  residents_count bigint,
  seniors_count bigint,
  pwd_count bigint,
  solo_parents_count bigint,
  pregnant_lactating_count bigint,
  osy_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']) then
    raise exception 'Insufficient permissions to view Barangay RBI demographic summary.';
  end if;

  return query
  select
    h.sitio,
    count(distinct h.id) as households_count,
    count(distinct h.id) filter (where h.verification_status = 'verified') as verified_households_count,
    count(distinct h.id) filter (where h.is_4ps_beneficiary) as four_ps_count,
    count(hm.id) as residents_count,
    count(hm.id) filter (where hm.is_senior_citizen) as seniors_count,
    count(hm.id) filter (where hm.is_pwd) as pwd_count,
    count(hm.id) filter (where hm.is_solo_parent) as solo_parents_count,
    count(hm.id) filter (where hm.is_pregnant_lactating) as pregnant_lactating_count,
    count(hm.id) filter (where hm.is_out_of_school_youth) as osy_count
  from public.households h
  left join public.household_members hm on hm.household_id = h.id
  where (
    public.has_any_role(array['kapitan', 'secretary', 'staff_sk_bhw'])
    or h.sitio = public.current_user_assigned_sitio()
  )
  group by h.sitio
  order by public.sitio_sort_order(h.sitio) asc, h.sitio asc;
end;
$$;
