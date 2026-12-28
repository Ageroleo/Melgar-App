-- ============================================================================
-- Barangay Digital Portal - Phase 5: Digital RBI Household Profiling,
-- Barangay Health Station (BHS) Scheduler, and SK Youth & Sports Portal
-- Migration: 005_rbi_health_sk.sql
-- Depends on: 001_initial_schema.sql .. 004_announcements_bookings_hotlines.sql
-- Location Standard: Sitio (BARANGAY_SITIOS)
-- ============================================================================

-- 1. CUSTOM ENUM TYPES (IDEMPOTENT)
do $$
begin
  if not exists (select 1 from pg_type where typname = 'housing_type') then
    create type public.housing_type as enum (
      'owned',
      'rented',
      'living_with_relatives'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'rbi_verification_status') then
    create type public.rbi_verification_status as enum (
      'unverified',
      'verified'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'household_relationship') then
    create type public.household_relationship as enum (
      'head',
      'spouse',
      'child',
      'parent',
      'sibling',
      'other'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'person_sex') then
    create type public.person_sex as enum (
      'male',
      'female'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'bhs_service_type') then
    create type public.bhs_service_type as enum (
      'prenatal_checkup',
      'child_immunization',
      'bp_blood_sugar_monitoring',
      'general_consultation',
      'free_medicine_distribution'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'bhs_appointment_status') then
    create type public.bhs_appointment_status as enum (
      'booked',
      'completed',
      'cancelled',
      'no_show'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'sk_event_type') then
    create type public.sk_event_type as enum (
      'sports_league',
      'katipunan_ng_kabataan_assembly',
      'educational_assistance',
      'youth_training'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'sk_event_status') then
    create type public.sk_event_status as enum (
      'open',
      'closed',
      'completed'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'sk_registration_status') then
    create type public.sk_registration_status as enum (
      'registered',
      'approved',
      'waitlisted'
    );
  end if;
end
$$;

-- ============================================================================
-- 2. DIGITAL RBI: HOUSEHOLDS & HOUSEHOLD MEMBERS
-- ============================================================================

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  household_head_id uuid not null unique references public.profiles(id) on delete cascade,
  house_number_street text not null check (char_length(trim(house_number_street)) >= 2),
  sitio text not null default 'Sitio 1' check (char_length(trim(sitio)) >= 2),
  housing_type public.housing_type not null default 'owned',
  is_4ps_beneficiary boolean not null default false,
  verification_status public.rbi_verification_status not null default 'unverified',
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.households is 'Digital Registry of Barangay Inhabitants (RBI) household records indexed by Sitio.';

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  relationship_to_head public.household_relationship not null default 'child',
  birthdate date not null,
  sex public.person_sex not null,
  civil_status text not null default 'Single' check (char_length(trim(civil_status)) >= 2),
  occupation text,
  is_senior_citizen boolean not null default false,
  is_pwd boolean not null default false,
  is_solo_parent boolean not null default false,
  is_pregnant_lactating boolean not null default false,
  is_out_of_school_youth boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.household_members is 'Individual household census members and vulnerability flags for calamity/ayuda prioritization.';

drop trigger if exists trg_households_updated_at on public.households;
create trigger trg_households_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

-- Prevent residents from self-verifying their RBI household record
create or replace function public.protect_household_verification_columns()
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
    if new.verification_status is distinct from old.verification_status
      or new.verified_by is distinct from old.verified_by
      or new.household_head_id is distinct from old.household_head_id then
      raise exception 'Only the Barangay Secretary or Punong Barangay may modify RBI verification status.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_households_protect_verification on public.households;
create trigger trg_households_protect_verification
  before update on public.households
  for each row execute function public.protect_household_verification_columns();

-- Indexes for RBI queries
create index if not exists idx_households_sitio on public.households (sitio);
create index if not exists idx_households_verification_status on public.households (verification_status);
create index if not exists idx_households_4ps on public.households (sitio) where is_4ps_beneficiary = true;
create index if not exists idx_household_members_household_id on public.household_members (household_id);
create index if not exists idx_household_members_outreach on public.household_members (household_id)
  where is_senior_citizen or is_pwd or is_solo_parent or is_pregnant_lactating or is_out_of_school_youth;

-- Strict RBI RLS
alter table public.households enable row level security;
alter table public.household_members enable row level security;

-- Helper function (SECURITY DEFINER) to check whether a household has health/youth outreach members
-- without causing RLS recursion between households and household_members
create or replace function public.household_has_outreach_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and (
        hm.is_senior_citizen
        or hm.is_pwd
        or hm.is_pregnant_lactating
        or hm.is_out_of_school_youth
      )
  );
$$;

revoke all on function public.household_has_outreach_member(uuid) from public;
grant execute on function public.household_has_outreach_member(uuid) to authenticated;

drop policy if exists "households_select_rbi" on public.households;
create policy "households_select_rbi"
  on public.households
  for select
  to authenticated
  using (
    (select auth.uid()) = household_head_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
    or (
      public.has_role(array['staff_sk_bhw']::public.user_role[])
      and public.household_has_outreach_member(id)
    )
  );

drop policy if exists "households_insert_head" on public.households;
create policy "households_insert_head"
  on public.households
  for insert
  to authenticated
  with check (
    (select auth.uid()) = household_head_id
    and verification_status = 'unverified'
    and verified_by is null
  );

drop policy if exists "households_update_head_or_executive" on public.households;
create policy "households_update_head_or_executive"
  on public.households
  for update
  to authenticated
  using (
    (select auth.uid()) = household_head_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  )
  with check (
    (select auth.uid()) = household_head_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "households_delete_captain_only" on public.households;
create policy "households_delete_captain_only"
  on public.households
  for delete
  to authenticated
  using (
    public.has_role(array['captain']::public.user_role[])
  );

drop policy if exists "household_members_select_rbi" on public.household_members;
create policy "household_members_select_rbi"
  on public.household_members
  for select
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
    or (
      public.has_role(array['staff_sk_bhw']::public.user_role[])
      and (
        is_senior_citizen
        or is_pwd
        or is_pregnant_lactating
        or is_out_of_school_youth
      )
    )
  );

drop policy if exists "household_members_insert_head_or_executive" on public.household_members;
create policy "household_members_insert_head_or_executive"
  on public.household_members
  for insert
  to authenticated
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
  );

drop policy if exists "household_members_update_head_or_executive" on public.household_members;
create policy "household_members_update_head_or_executive"
  on public.household_members
  for update
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
  )
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
  );

drop policy if exists "household_members_delete_head_or_executive" on public.household_members;
create policy "household_members_delete_head_or_executive"
  on public.household_members
  for delete
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
  );

-- Aggregate Sitio Census & Vulnerability Summary RPC (authorized staff only)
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
  if not public.has_role(array['secretary', 'captain', 'staff_sk_bhw']::public.user_role[]) then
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
  group by h.sitio
  order by h.sitio asc;
end;
$$;

revoke all on function public.get_rbi_sitio_summary() from public;
grant execute on function public.get_rbi_sitio_summary() to authenticated;

-- ============================================================================
-- 3. BARANGAY HEALTH STATION (BHS) SCHEDULER & APPOINTMENTS
-- ============================================================================

create table if not exists public.bhs_schedules (
  id uuid primary key default gen_random_uuid(),
  service_type public.bhs_service_type not null,
  title text not null check (char_length(trim(title)) >= 3),
  schedule_date date not null,
  start_time time not null,
  end_time time not null,
  max_slots integer not null check (max_slots > 0 and max_slots <= 500),
  medicine_notes text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chk_bhs_schedule_time_range check (end_time > start_time)
);

comment on table public.bhs_schedules is 'Barangay Health Station clinic sessions with slot capacities and available medicines/vaccines.';

create table if not exists public.bhs_appointments (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.bhs_schedules(id) on delete cascade,
  resident_id uuid not null references public.profiles(id) on delete cascade,
  patient_name text not null check (char_length(trim(patient_name)) >= 2),
  patient_sitio text not null check (char_length(trim(patient_sitio)) >= 2),
  notes text,
  status public.bhs_appointment_status not null default 'booked',
  created_at timestamptz not null default now()
);

comment on table public.bhs_appointments is 'Resident and household member BHS clinic appointment bookings.';

-- Prevent duplicate active bookings for the same resident + patient_name on the same schedule
create unique index if not exists uq_bhs_appointments_active_patient
  on public.bhs_appointments (schedule_id, resident_id, lower(trim(patient_name)))
  where status = 'booked';

create index if not exists idx_bhs_schedules_active_date
  on public.bhs_schedules (is_active, schedule_date asc, start_time asc);
create index if not exists idx_bhs_appointments_schedule
  on public.bhs_appointments (schedule_id, status);
create index if not exists idx_bhs_appointments_resident
  on public.bhs_appointments (resident_id, created_at desc);
create index if not exists idx_bhs_appointments_sitio
  on public.bhs_appointments (patient_sitio);

-- Atomic slot capacity enforcement on BHS bookings
create or replace function public.enforce_bhs_slot_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_slots integer;
  v_active boolean;
  v_booked_count integer;
begin
  if new.status <> 'booked' then
    return new;
  end if;

  select max_slots, is_active
  into v_max_slots, v_active
  from public.bhs_schedules
  where id = new.schedule_id
  for update;

  if v_max_slots is null or not v_active then
    raise exception 'This Barangay Health Station schedule is closed or unavailable.';
  end if;

  select count(*)
  into v_booked_count
  from public.bhs_appointments
  where schedule_id = new.schedule_id
    and id is distinct from new.id
    and status in ('booked', 'completed');

  if v_booked_count >= v_max_slots then
    raise exception 'All % appointment slots for this clinic session are already full.', v_max_slots;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bhs_appointments_capacity on public.bhs_appointments;
create trigger trg_bhs_appointments_capacity
  before insert on public.bhs_appointments
  for each row execute function public.enforce_bhs_slot_capacity();

-- Protect BHS appointment fields from resident tampering (residents may only cancel booked slots)
create or replace function public.protect_bhs_appointment_updates()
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
  if actor_role not in ('staff_sk_bhw', 'secretary', 'captain') then
    if old.status <> 'booked' or new.status <> 'cancelled' then
      raise exception 'Residents may only cancel their own booked appointments.';
    end if;
    if new.schedule_id is distinct from old.schedule_id
      or new.resident_id is distinct from old.resident_id then
      raise exception 'Cannot reassign appointment schedule or owner.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bhs_appointments_protect_update on public.bhs_appointments;
create trigger trg_bhs_appointments_protect_update
  before update on public.bhs_appointments
  for each row execute function public.protect_bhs_appointment_updates();

-- RLS for BHS tables
alter table public.bhs_schedules enable row level security;
alter table public.bhs_appointments enable row level security;

drop policy if exists "bhs_schedules_select_public" on public.bhs_schedules;
create policy "bhs_schedules_select_public"
  on public.bhs_schedules
  for select
  to anon, authenticated
  using (
    is_active = true
    or public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[])
  );

drop policy if exists "bhs_schedules_manage_staff" on public.bhs_schedules;
create policy "bhs_schedules_manage_staff"
  on public.bhs_schedules
  for all
  to authenticated
  using (public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[]))
  with check (public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[]));

drop policy if exists "bhs_appointments_select_own_or_staff" on public.bhs_appointments;
create policy "bhs_appointments_select_own_or_staff"
  on public.bhs_appointments
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[])
  );

drop policy if exists "bhs_appointments_insert_resident" on public.bhs_appointments;
create policy "bhs_appointments_insert_resident"
  on public.bhs_appointments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = resident_id
    and status = 'booked'
  );

drop policy if exists "bhs_appointments_update_own_or_staff" on public.bhs_appointments;
create policy "bhs_appointments_update_own_or_staff"
  on public.bhs_appointments
  for update
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[])
  )
  with check (
    (select auth.uid()) = resident_id
    or public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[])
  );

-- Privacy-preserving BHS slot count RPC (no patient names exposed)
create or replace function public.get_bhs_schedule_counts()
returns table (
  schedule_id uuid,
  booked_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    ba.schedule_id,
    count(*) as booked_count
  from public.bhs_appointments ba
  where ba.status in ('booked', 'completed')
  group by ba.schedule_id;
$$;

revoke all on function public.get_bhs_schedule_counts() from public;
grant execute on function public.get_bhs_schedule_counts() to anon, authenticated;

-- ============================================================================
-- 4. SANGGUNIANG KABATAAN (SK) YOUTH & SPORTS PORTAL
-- ============================================================================

create table if not exists public.sk_events (
  id uuid primary key default gen_random_uuid(),
  event_type public.sk_event_type not null,
  title text not null check (char_length(trim(title)) >= 3),
  description text not null check (char_length(trim(description)) >= 5),
  target_sitio text check (target_sitio is null or char_length(trim(target_sitio)) >= 2),
  event_date timestamptz not null,
  venue text not null check (char_length(trim(venue)) >= 2),
  registration_deadline timestamptz not null,
  max_participants integer check (max_participants is null or max_participants > 0),
  status public.sk_event_status not null default 'open',
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

comment on table public.sk_events is 'Sangguniang Kabataan Inter-Sitio sports leagues, KK assemblies, educational assistance, and youth trainings.';

create table if not exists public.sk_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.sk_events(id) on delete cascade,
  resident_id uuid not null references public.profiles(id) on delete cascade,
  participant_name text not null check (char_length(trim(participant_name)) >= 2),
  age integer not null check (age >= 10 and age <= 35),
  sitio text not null check (char_length(trim(sitio)) >= 2),
  team_or_category text,
  status public.sk_registration_status not null default 'registered',
  created_at timestamptz not null default now()
);

comment on table public.sk_registrations is 'Registered youth participants for SK events, sports teams, and educational assistance.';

create unique index if not exists uq_sk_registrations_event_participant
  on public.sk_registrations (event_id, resident_id, lower(trim(participant_name)));

create index if not exists idx_sk_events_status_date
  on public.sk_events (status, event_date asc);
create index if not exists idx_sk_registrations_event
  on public.sk_registrations (event_id, sitio);
create index if not exists idx_sk_registrations_resident
  on public.sk_registrations (resident_id, created_at desc);

-- Enforce open status, deadline, and automatic waitlisting when full
create or replace function public.enforce_sk_registration_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status public.sk_event_status;
  v_deadline timestamptz;
  v_max integer;
  v_current_count integer;
begin
  select status, registration_deadline, max_participants
  into v_status, v_deadline, v_max
  from public.sk_events
  where id = new.event_id
  for update;

  if v_status is null or v_status <> 'open' then
    raise exception 'Registration for this SK event is closed.';
  end if;

  if now() > v_deadline then
    raise exception 'The registration deadline for this SK event has already passed.';
  end if;

  if v_max is not null then
    select count(*)
    into v_current_count
    from public.sk_registrations
    where event_id = new.event_id
      and status in ('registered', 'approved');

    if v_current_count >= v_max then
      new.status := 'waitlisted';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sk_registrations_rules on public.sk_registrations;
create trigger trg_sk_registrations_rules
  before insert on public.sk_registrations
  for each row execute function public.enforce_sk_registration_rules();

-- RLS for SK tables
alter table public.sk_events enable row level security;
alter table public.sk_registrations enable row level security;

drop policy if exists "sk_events_select_public" on public.sk_events;
create policy "sk_events_select_public"
  on public.sk_events
  for select
  to anon, authenticated
  using (true);

drop policy if exists "sk_events_manage_staff" on public.sk_events;
create policy "sk_events_manage_staff"
  on public.sk_events
  for all
  to authenticated
  using (public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[]))
  with check (public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[]));

drop policy if exists "sk_registrations_select_own_or_staff" on public.sk_registrations;
create policy "sk_registrations_select_own_or_staff"
  on public.sk_registrations
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[])
  );

drop policy if exists "sk_registrations_insert_resident" on public.sk_registrations;
create policy "sk_registrations_insert_resident"
  on public.sk_registrations
  for insert
  to authenticated
  with check (
    (select auth.uid()) = resident_id
    and status in ('registered', 'waitlisted')
  );

drop policy if exists "sk_registrations_update_staff" on public.sk_registrations;
create policy "sk_registrations_update_staff"
  on public.sk_registrations
  for update
  to authenticated
  using (public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[]))
  with check (public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[]));

drop policy if exists "sk_registrations_delete_own_or_staff" on public.sk_registrations;
create policy "sk_registrations_delete_own_or_staff"
  on public.sk_registrations
  for delete
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_role(array['staff_sk_bhw', 'secretary', 'captain']::public.user_role[])
  );

-- Privacy-preserving SK event participant count RPC
create or replace function public.get_sk_event_counts()
returns table (
  event_id uuid,
  registered_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    sr.event_id,
    count(*) as registered_count
  from public.sk_registrations sr
  group by sr.event_id;
$$;

revoke all on function public.get_sk_event_counts() from public;
grant execute on function public.get_sk_event_counts() to anon, authenticated;
