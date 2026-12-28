-- ============================================================================
-- Barangay Digital Portal - Phase 6: Granular Official Roles & RBAC Upgrade
-- Migration: 007_official_roles_rbac.sql
-- Roles: resident | kapitan (Super Admin) | secretary | treasurer | konsehal
-- Depends on: 001..006 migrations
-- ============================================================================

-- 1. EVOLVE public.user_role ENUM (TRANSACTION-SAFE)
-- Rename legacy 'captain' label to 'kapitan' if present, and add 'treasurer' & 'konsehal'
do $$
begin
  if exists (
    select 1
    from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'user_role'
      and e.enumlabel = 'captain'
  ) and not exists (
    select 1
    from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'user_role'
      and e.enumlabel = 'kapitan'
  ) then
    alter type public.user_role rename value 'captain' to 'kapitan';
  end if;
end
$$;

alter type public.user_role add value if not exists 'kapitan';
alter type public.user_role add value if not exists 'treasurer';
alter type public.user_role add value if not exists 'konsehal';

-- ============================================================================
-- 2. PROFILES ENHANCEMENTS (SITIO ASSIGNMENT, COMMITTEE & ACTIVE FLAG)
-- ============================================================================

alter table public.profiles
  add column if not exists assigned_sitio text,
  add column if not exists committee_name text,
  add column if not exists is_active boolean not null default true;

comment on column public.profiles.assigned_sitio is 'Required Sitio assignment (Sitio 1–7 / BARANGAY_SITIOS) for konsehal accounts.';
comment on column public.profiles.committee_name is 'Optional Barangay Council committee title (e.g., Peace & Order, Health, Infrastructure).';
comment on column public.profiles.is_active is 'Allows Kapitan to deactivate or reactivate Barangay official accounts.';

alter table public.profiles drop constraint if exists chk_profiles_assigned_sitio;
alter table public.profiles
  add constraint chk_profiles_assigned_sitio
  check (
    assigned_sitio is null
    or char_length(trim(assigned_sitio)) >= 2
  );

alter table public.profiles drop constraint if exists chk_profiles_konsehal_requires_sitio;
alter table public.profiles
  add constraint chk_profiles_konsehal_requires_sitio
  check (
    role::text <> 'konsehal'
    or (assigned_sitio is not null and char_length(trim(assigned_sitio)) >= 2)
  );

create index if not exists idx_profiles_assigned_sitio
  on public.profiles (assigned_sitio)
  where assigned_sitio is not null;

-- ============================================================================
-- 3. TREASURY & PAYMENT COLUMNS + CEDULA/CTC LEDGER + KONSEHAL BLOTTER NOTES
-- ============================================================================

-- 3.1 Certificate Requests payment tracking
alter table public.certificate_requests
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists or_number text,
  add column if not exists amount_paid numeric(10, 2) not null default 0,
  add column if not exists collected_by uuid references public.profiles(id) on delete set null,
  add column if not exists paid_at timestamptz;

alter table public.certificate_requests drop constraint if exists chk_cert_payment_status;
alter table public.certificate_requests
  add constraint chk_cert_payment_status
  check (payment_status in ('unpaid', 'paid', 'exempt_free'));

alter table public.certificate_requests drop constraint if exists chk_cert_amount_paid_non_negative;
alter table public.certificate_requests
  add constraint chk_cert_amount_paid_non_negative
  check (amount_paid >= 0);

create unique index if not exists uq_certificate_requests_or_number
  on public.certificate_requests (or_number)
  where or_number is not null;

create index if not exists idx_certificate_requests_payment_status
  on public.certificate_requests (payment_status, created_at desc);

-- Backfill fee-exempt certificates (Indigency & RA 11261 First-Time Jobseeker)
update public.certificate_requests
set payment_status = 'exempt_free', amount_paid = 0
where certificate_type in ('indigency', 'first_time_jobseeker')
  and payment_status = 'unpaid';

-- Update canonical certificate fee trigger to auto-mark exempt_free on insert
create or replace function public.enforce_certificate_request_integrity()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    case new.certificate_type
      when 'indigency' then
        new.fee_amount := 0.00;
        new.payment_status := 'exempt_free';
        new.amount_paid := 0.00;
      when 'first_time_jobseeker' then
        new.fee_amount := 0.00;
        new.payment_status := 'exempt_free';
        new.amount_paid := 0.00;
      when 'barangay_clearance' then
        new.fee_amount := 50.00;
        new.payment_status := coalesce(nullif(new.payment_status, ''), 'unpaid');
      when 'residency' then
        new.fee_amount := 50.00;
        new.payment_status := coalesce(nullif(new.payment_status, ''), 'unpaid');
      when 'business_clearance' then
        new.fee_amount := 250.00;
        new.payment_status := coalesce(nullif(new.payment_status, ''), 'unpaid');
    end case;

    if new.certificate_type <> 'business_clearance' then
      new.business_details := null;
    end if;

    if new.status <> 'released' then
      new.released_at := null;
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.status = 'released' and old.status is distinct from 'released' then
      new.released_at := coalesce(new.released_at, now());
    elsif new.status <> 'released' then
      new.released_at := null;
    end if;

    if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
      new.paid_at := coalesce(new.paid_at, now());
    end if;
  end if;

  return new;
end;
$$;

-- 3.2 Facility Bookings payment tracking
alter table public.facility_bookings
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists or_number text,
  add column if not exists amount_paid numeric(10, 2) not null default 0,
  add column if not exists collected_by uuid references public.profiles(id) on delete set null,
  add column if not exists paid_at timestamptz;

alter table public.facility_bookings drop constraint if exists chk_booking_payment_status;
alter table public.facility_bookings
  add constraint chk_booking_payment_status
  check (payment_status in ('unpaid', 'paid', 'exempt_free'));

alter table public.facility_bookings drop constraint if exists chk_booking_amount_paid_non_negative;
alter table public.facility_bookings
  add constraint chk_booking_amount_paid_non_negative
  check (amount_paid >= 0);

create unique index if not exists uq_facility_bookings_or_number
  on public.facility_bookings (or_number)
  where or_number is not null;

create index if not exists idx_facility_bookings_payment_status
  on public.facility_bookings (payment_status, created_at desc);

-- 3.3 Cedula / Community Tax Certificate (CTC) Batch Logs (Kapitan & Treasurer ONLY)
create table if not exists public.cedula_ctc_logs (
  id uuid primary key default gen_random_uuid(),
  resident_name text not null check (char_length(trim(resident_name)) >= 2),
  sitio text not null default 'Sitio 1' check (char_length(trim(sitio)) >= 2),
  ctc_type text not null default 'individual' check (ctc_type in ('individual', 'business')),
  or_number text not null unique check (char_length(trim(or_number)) >= 2),
  amount_paid numeric(10, 2) not null check (amount_paid > 0),
  remarks text,
  collected_by uuid not null references public.profiles(id) on delete restrict,
  issued_at timestamptz not null default now()
);

comment on table public.cedula_ctc_logs is 'Barangay Treasurer Community Tax Certificate (Cedula) collection ledger. Strictly restricted to Kapitan and Treasurer.';

create index if not exists idx_cedula_ctc_logs_issued_at
  on public.cedula_ctc_logs (issued_at desc);

-- 3.4 Konsehal field inspection notes & escalation flag on blotter_reports
alter table public.blotter_reports
  add column if not exists konsehal_notes text,
  add column if not exists endorsed_to_kapitan boolean not null default false;

comment on column public.blotter_reports.konsehal_notes is 'Field inspection notes logged by the Konsehal assigned to location_sitio.';
comment on column public.blotter_reports.endorsed_to_kapitan is 'Indicates the Sitio Konsehal has endorsed an urgent incident to the Kapitan / Lupon.';

-- ============================================================================
-- 4. SECURITY DEFINER RBAC HELPER FUNCTIONS (TEXT-BASED, ZERO 55P04 HAZARDS)
-- ============================================================================

create or replace function public.current_user_role_text()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text
  from public.profiles
  where id = auth.uid()
    and is_active = true
  limit 1;
$$;

create or replace function public.current_user_assigned_sitio()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select assigned_sitio
  from public.profiles
  where id = auth.uid()
    and is_active = true
  limit 1;
$$;

create or replace function public.has_any_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role_text() = any(allowed_roles), false);
$$;

revoke all on function public.current_user_role_text() from public;
grant execute on function public.current_user_role_text() to authenticated;

revoke all on function public.current_user_assigned_sitio() from public;
grant execute on function public.current_user_assigned_sitio() to authenticated;

revoke all on function public.has_any_role(text[]) from public;
grant execute on function public.has_any_role(text[]) to authenticated;

-- ============================================================================
-- 5. COLUMN-PROTECTION TRIGGERS FOR ROLE SEPARATION OF DUTIES
-- ============================================================================

-- 5.1 Profiles: Only Kapitan can change role, assigned_sitio, committee_name, or is_active.
--     Secretary may update is_verified on residents only.
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role_text();

  -- Kapitan (Super Admin) has unrestricted control over official assignments & roles
  if actor_role = 'kapitan' then
    return new;
  end if;

  -- Nobody except Kapitan may alter role, assigned_sitio, committee_name, or is_active
  if new.role is distinct from old.role
    or new.assigned_sitio is distinct from old.assigned_sitio
    or new.committee_name is distinct from old.committee_name
    or new.is_active is distinct from old.is_active then
    raise exception 'Only the Punong Barangay (Kapitan) may modify official roles, Sitio assignments, or account status.';
  end if;

  -- Only Kapitan or Secretary may modify resident verification status
  if actor_role <> 'secretary' and new.is_verified is distinct from old.is_verified then
    raise exception 'Insufficient permissions to modify resident verification status.';
  end if;

  return new;
end;
$$;

-- 5.2 Blotter Reports: Protect official status/schedule/resolution from residents & Konsehals
create or replace function public.protect_blotter_official_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    if new.status = 'settled' and old.status is distinct from 'settled' then
      new.settled_at := coalesce(new.settled_at, now());
    end if;
    return new;
  end if;

  actor_role := public.current_user_role_text();

  if actor_role in ('kapitan', 'secretary') then
    if new.status = 'settled' and old.status is distinct from 'settled' then
      new.settled_at := coalesce(new.settled_at, now());
    elsif new.status <> 'settled' then
      new.settled_at := null;
    end if;
    return new;
  end if;

  if actor_role = 'konsehal' then
    -- Konsehal may ONLY update field notes and Kapitan endorsement within their assigned Sitio
    if old.location_sitio is distinct from public.current_user_assigned_sitio() then
      raise exception 'Konsehals may only inspect and endorse blotter cases in their assigned Sitio.';
    end if;
    if new.status is distinct from old.status
      or new.mediation_schedule is distinct from old.mediation_schedule
      or new.resolution_summary is distinct from old.resolution_summary
      or new.settled_at is distinct from old.settled_at
      or new.case_number is distinct from old.case_number
      or new.complainant_id is distinct from old.complainant_id
      or new.narrative is distinct from old.narrative then
      raise exception 'Konsehals may only add field notes or endorse cases to the Kapitan/Lupon.';
    end if;
    return new;
  end if;

  -- Resident complainant restrictions
  if old.status <> 'filed' then
    raise exception 'Blotter record can no longer be edited once mediation or resolution has started.';
  end if;
  if new.status is distinct from old.status
    or new.mediation_schedule is distinct from old.mediation_schedule
    or new.resolution_summary is distinct from old.resolution_summary
    or new.settled_at is distinct from old.settled_at
    or new.case_number is distinct from old.case_number
    or new.complainant_id is distinct from old.complainant_id
    or new.konsehal_notes is distinct from old.konsehal_notes
    or new.endorsed_to_kapitan is distinct from old.endorsed_to_kapitan then
    raise exception 'Only Barangay Officials may modify blotter case status, notes, or resolution.';
  end if;

  return new;
end;
$$;

-- 5.3 Certificate Requests: Enforce Treasurer vs Secretary column separation of duties
create or replace function public.protect_certificate_role_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role_text();

  if actor_role = 'kapitan' then
    return new;
  end if;

  if actor_role = 'treasurer' then
    if new.status is distinct from old.status
      or new.purpose is distinct from old.purpose
      or new.certificate_type is distinct from old.certificate_type
      or new.resident_id is distinct from old.resident_id
      or new.released_at is distinct from old.released_at then
      raise exception 'Treasurer may only update payment status, OR number, and amount paid.';
    end if;
  elsif actor_role = 'secretary' then
    if new.payment_status is distinct from old.payment_status
      or new.or_number is distinct from old.or_number
      or new.amount_paid is distinct from old.amount_paid
      or new.collected_by is distinct from old.collected_by
      or new.paid_at is distinct from old.paid_at then
      raise exception 'Only the Barangay Treasurer or Kapitan may record OR numbers and fee collections.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_certificate_requests_role_columns on public.certificate_requests;
create trigger trg_certificate_requests_role_columns
  before update on public.certificate_requests
  for each row execute function public.protect_certificate_role_columns();

-- 5.4 Households: Keep verification restricted strictly to Kapitan & Secretary
create or replace function public.protect_household_verification_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role_text();

  if actor_role not in ('kapitan', 'secretary') then
    if new.verification_status is distinct from old.verification_status
      or new.verified_by is distinct from old.verified_by
      or new.household_head_id is distinct from old.household_head_id then
      raise exception 'Only the Barangay Secretary or Kapitan may modify RBI verification status.';
    end if;
  end if;

  return new;
end;
$$;

-- 5.5 Update BHS protection trigger for new roles
create or replace function public.protect_bhs_appointment_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    return new;
  end if;

  actor_role := public.current_user_role_text();
  if actor_role not in ('kapitan', 'secretary', 'konsehal', 'staff_sk_bhw') then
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

-- ============================================================================
-- 6. REWRITE ROW LEVEL SECURITY (RLS) POLICIES FOR GRANULAR OFFICIAL RBAC
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 6.1 PROFILES
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff"
  on public.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or public.has_any_role(array['kapitan', 'secretary', 'treasurer'])
    or (
      public.has_any_role(array['konsehal'])
      and (
        sitio = public.current_user_assigned_sitio()
        or role::text <> 'resident'
      )
    )
  );

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles
  for update
  to authenticated
  using (
    (select auth.uid()) = id
    or public.has_any_role(array['kapitan', 'secretary'])
  )
  with check (
    (select auth.uid()) = id
    or public.has_any_role(array['kapitan', 'secretary'])
  );

-- ----------------------------------------------------------------------------
-- 6.2 BLOTTER REPORTS & BLOTTER HEARINGS
--     - Kapitan: Full access all Sitios
--     - Secretary: Read/write all Sitios
--     - Konsehal: Strictly scoped to location_sitio = assigned_sitio
--     - Treasurer: ZERO ACCESS
--     - Resident: Own complainant_id only
-- ----------------------------------------------------------------------------
drop policy if exists "blotter_reports_select_private" on public.blotter_reports;
create policy "blotter_reports_select_private"
  on public.blotter_reports
  for select
  to authenticated
  using (
    (select auth.uid()) = complainant_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and location_sitio = public.current_user_assigned_sitio()
    )
  );

drop policy if exists "blotter_reports_insert_private" on public.blotter_reports;
create policy "blotter_reports_insert_private"
  on public.blotter_reports
  for insert
  to authenticated
  with check (
    (
      (select auth.uid()) = complainant_id
      and status = 'filed'
      and mediation_schedule is null
      and resolution_summary is null
      and settled_at is null
    )
    or public.has_any_role(array['kapitan', 'secretary'])
  );

drop policy if exists "blotter_reports_update_private" on public.blotter_reports;
create policy "blotter_reports_update_private"
  on public.blotter_reports
  for update
  to authenticated
  using (
    (select auth.uid()) = complainant_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and location_sitio = public.current_user_assigned_sitio()
    )
  )
  with check (
    (select auth.uid()) = complainant_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and location_sitio = public.current_user_assigned_sitio()
    )
  );

drop policy if exists "blotter_reports_delete_captain_only" on public.blotter_reports;
create policy "blotter_reports_delete_captain_only"
  on public.blotter_reports
  for delete
  to authenticated
  using (public.has_any_role(array['kapitan']));

drop policy if exists "blotter_hearings_select_private" on public.blotter_hearings;
create policy "blotter_hearings_select_private"
  on public.blotter_hearings
  for select
  to authenticated
  using (
    public.has_any_role(array['kapitan', 'secretary'])
    or exists (
      select 1
      from public.blotter_reports br
      where br.id = blotter_hearings.blotter_id
        and (
          br.complainant_id = (select auth.uid())
          or (
            public.has_any_role(array['konsehal'])
            and br.location_sitio = public.current_user_assigned_sitio()
          )
        )
    )
  );

drop policy if exists "blotter_hearings_insert_executive" on public.blotter_hearings;
create policy "blotter_hearings_insert_executive"
  on public.blotter_hearings
  for insert
  to authenticated
  with check (
    public.has_any_role(array['kapitan', 'secretary'])
    and created_by = (select auth.uid())
  );

drop policy if exists "blotter_hearings_update_executive" on public.blotter_hearings;
create policy "blotter_hearings_update_executive"
  on public.blotter_hearings
  for update
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary']))
  with check (public.has_any_role(array['kapitan', 'secretary']));

drop policy if exists "blotter_hearings_delete_captain_only" on public.blotter_hearings;
create policy "blotter_hearings_delete_captain_only"
  on public.blotter_hearings
  for delete
  to authenticated
  using (public.has_any_role(array['kapitan']));

-- Private blotter-evidence storage: zero access for Treasurer
drop policy if exists "blotter_evidence_private_read" on storage.objects;
create policy "blotter_evidence_private_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'blotter-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_any_role(array['kapitan', 'secretary'])
    )
  );

drop policy if exists "blotter_evidence_owner_or_captain_delete" on storage.objects;
create policy "blotter_evidence_owner_or_captain_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'blotter-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_any_role(array['kapitan'])
    )
  );

-- ----------------------------------------------------------------------------
-- 6.3 CERTIFICATE REQUESTS (Kapitan, Secretary, Treasurer + Resident owner)
-- ----------------------------------------------------------------------------
drop policy if exists "certificate_requests_select_own_or_admin" on public.certificate_requests;
create policy "certificate_requests_select_own_or_admin"
  on public.certificate_requests
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'treasurer'])
  );

drop policy if exists "certificate_requests_update_admin" on public.certificate_requests;
create policy "certificate_requests_update_admin"
  on public.certificate_requests
  for update
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary', 'treasurer']))
  with check (public.has_any_role(array['kapitan', 'secretary', 'treasurer']));

drop policy if exists "certificate_requests_delete_pending_or_captain" on public.certificate_requests;
create policy "certificate_requests_delete_pending_or_captain"
  on public.certificate_requests
  for delete
  to authenticated
  using (
    ((select auth.uid()) = resident_id and status = 'pending')
    or public.has_any_role(array['kapitan'])
  );

drop policy if exists "cert_attachments_select_owner_or_admin" on storage.objects;
create policy "cert_attachments_select_owner_or_admin"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'certificate-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_any_role(array['kapitan', 'secretary', 'treasurer'])
    )
  );

drop policy if exists "cert_attachments_delete_owner_or_captain" on storage.objects;
create policy "cert_attachments_delete_owner_or_captain"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'certificate-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_any_role(array['kapitan'])
    )
  );

-- ----------------------------------------------------------------------------
-- 6.4 ANNOUNCEMENTS & BANNER STORAGE
--     - Public SELECT for all citizens & guests
--     - Kapitan & Secretary: full CRUD across all Sitios
--     - Konsehal: create/update/delete strictly for target_sitio = assigned_sitio
-- ----------------------------------------------------------------------------
drop policy if exists "announcements_insert_officials" on public.announcements;
create policy "announcements_insert_officials"
  on public.announcements
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and (
      public.has_any_role(array['kapitan', 'secretary'])
      or (
        public.has_any_role(array['konsehal'])
        and target_sitio = public.current_user_assigned_sitio()
      )
      or (
        public.has_any_role(array['staff_sk_bhw'])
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
    public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and author_id = (select auth.uid())
      and target_sitio = public.current_user_assigned_sitio()
    )
    or (
      public.has_any_role(array['staff_sk_bhw'])
      and author_id = (select auth.uid())
      and category::text in ('sk_youth', 'health', 'emergency', 'utility_advisory')
    )
  )
  with check (
    public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and author_id = (select auth.uid())
      and target_sitio = public.current_user_assigned_sitio()
    )
    or (
      public.has_any_role(array['staff_sk_bhw'])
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
    public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and author_id = (select auth.uid())
      and target_sitio = public.current_user_assigned_sitio()
    )
    or (
      public.has_any_role(array['staff_sk_bhw'])
      and author_id = (select auth.uid())
      and category::text in ('sk_youth', 'health', 'emergency', 'utility_advisory')
    )
  );

drop policy if exists "announcement_banners_staff_insert" on storage.objects;
create policy "announcement_banners_staff_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'announcement-banners'
    and public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "announcement_banners_staff_update" on storage.objects;
create policy "announcement_banners_staff_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'announcement-banners'
    and public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "announcement_banners_staff_delete" on storage.objects;
create policy "announcement_banners_staff_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'announcement-banners'
    and public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

-- ----------------------------------------------------------------------------
-- 6.5 FACILITY INVENTORY, BOOKINGS & CEDULA LEDGER
-- ----------------------------------------------------------------------------
drop policy if exists "facility_inventory_manage_executive" on public.facility_inventory;
create policy "facility_inventory_manage_executive"
  on public.facility_inventory
  for all
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary']))
  with check (public.has_any_role(array['kapitan', 'secretary']));

drop policy if exists "facility_bookings_select_own_or_staff" on public.facility_bookings;
create policy "facility_bookings_select_own_or_staff"
  on public.facility_bookings
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'treasurer', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "facility_bookings_update_staff" on public.facility_bookings;
create policy "facility_bookings_update_staff"
  on public.facility_bookings
  for update
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary', 'treasurer', 'staff_sk_bhw']))
  with check (public.has_any_role(array['kapitan', 'secretary', 'treasurer', 'staff_sk_bhw']));

drop policy if exists "facility_bookings_delete_pending_or_admin" on public.facility_bookings;
create policy "facility_bookings_delete_pending_or_admin"
  on public.facility_bookings
  for delete
  to authenticated
  using (
    ((select auth.uid()) = resident_id and status::text = 'pending')
    or public.has_any_role(array['kapitan', 'secretary'])
  );

-- Cedula / CTC Ledger: Strictly Kapitan & Treasurer ONLY (NO Secretary, Konsehal, Resident)
alter table public.cedula_ctc_logs enable row level security;

drop policy if exists "cedula_ctc_logs_treasury_only" on public.cedula_ctc_logs;
create policy "cedula_ctc_logs_treasury_only"
  on public.cedula_ctc_logs
  for all
  to authenticated
  using (public.has_any_role(array['kapitan', 'treasurer']))
  with check (public.has_any_role(array['kapitan', 'treasurer']));

-- ----------------------------------------------------------------------------
-- 6.6 RBI HOUSEHOLDS & MEMBERS
--     - Kapitan & Secretary: Full census read & verify across all Sitios
--     - Konsehal: Read vulnerable households strictly within assigned_sitio
--     - Treasurer: Zero census access
-- ----------------------------------------------------------------------------
drop policy if exists "households_select_rbi" on public.households;
create policy "households_select_rbi"
  on public.households
  for select
  to authenticated
  using (
    (select auth.uid()) = household_head_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and sitio = public.current_user_assigned_sitio()
      and public.household_has_outreach_member(id)
    )
    or (
      public.has_any_role(array['staff_sk_bhw'])
      and public.household_has_outreach_member(id)
    )
  );

drop policy if exists "households_update_head_or_executive" on public.households;
create policy "households_update_head_or_executive"
  on public.households
  for update
  to authenticated
  using (
    (select auth.uid()) = household_head_id
    or public.has_any_role(array['kapitan', 'secretary'])
  )
  with check (
    (select auth.uid()) = household_head_id
    or public.has_any_role(array['kapitan', 'secretary'])
  );

drop policy if exists "households_delete_captain_only" on public.households;
create policy "households_delete_captain_only"
  on public.households
  for delete
  to authenticated
  using (public.has_any_role(array['kapitan']));

drop policy if exists "household_members_select_rbi" on public.household_members;
create policy "household_members_select_rbi"
  on public.household_members
  for select
  to authenticated
  using (
    public.has_any_role(array['kapitan', 'secretary'])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and (
          h.household_head_id = (select auth.uid())
          or (
            public.has_any_role(array['konsehal'])
            and h.sitio = public.current_user_assigned_sitio()
            and (
              household_members.is_senior_citizen
              or household_members.is_pwd
              or household_members.is_pregnant_lactating
              or household_members.is_solo_parent
            )
          )
        )
    )
    or (
      public.has_any_role(array['staff_sk_bhw'])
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
    public.has_any_role(array['kapitan', 'secretary'])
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
    public.has_any_role(array['kapitan', 'secretary'])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
  )
  with check (
    public.has_any_role(array['kapitan', 'secretary'])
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
    public.has_any_role(array['kapitan', 'secretary'])
    or exists (
      select 1
      from public.households h
      where h.id = household_members.household_id
        and h.household_head_id = (select auth.uid())
    )
  );

-- Refresh RBI Sitio Summary RPC for Kapitan, Secretary & Konsehal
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
  order by h.sitio asc;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6.7 HOTLINES, BHS & SK POLICIES ALIGNED TO NEW ROLES
-- ----------------------------------------------------------------------------
drop policy if exists "emergency_hotlines_select_public" on public.emergency_hotlines;
create policy "emergency_hotlines_select_public"
  on public.emergency_hotlines
  for select
  to anon, authenticated
  using (
    is_active = true
    or public.has_any_role(array['kapitan', 'secretary'])
  );

drop policy if exists "emergency_hotlines_manage_executive" on public.emergency_hotlines;
create policy "emergency_hotlines_manage_executive"
  on public.emergency_hotlines
  for all
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary']))
  with check (public.has_any_role(array['kapitan', 'secretary']));

drop policy if exists "bhs_schedules_select_public" on public.bhs_schedules;
create policy "bhs_schedules_select_public"
  on public.bhs_schedules
  for select
  to anon, authenticated
  using (
    is_active = true
    or public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "bhs_schedules_manage_staff" on public.bhs_schedules;
create policy "bhs_schedules_manage_staff"
  on public.bhs_schedules
  for all
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']))
  with check (public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']));

drop policy if exists "bhs_appointments_select_own_or_staff" on public.bhs_appointments;
create policy "bhs_appointments_select_own_or_staff"
  on public.bhs_appointments
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "bhs_appointments_update_own_or_staff" on public.bhs_appointments;
create policy "bhs_appointments_update_own_or_staff"
  on public.bhs_appointments
  for update
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  )
  with check (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "sk_events_manage_staff" on public.sk_events;
create policy "sk_events_manage_staff"
  on public.sk_events
  for all
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']))
  with check (public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']));

drop policy if exists "sk_registrations_select_own_or_staff" on public.sk_registrations;
create policy "sk_registrations_select_own_or_staff"
  on public.sk_registrations
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );

drop policy if exists "sk_registrations_update_staff" on public.sk_registrations;
create policy "sk_registrations_update_staff"
  on public.sk_registrations
  for update
  to authenticated
  using (public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']))
  with check (public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw']));

drop policy if exists "sk_registrations_delete_own_or_staff" on public.sk_registrations;
create policy "sk_registrations_delete_own_or_staff"
  on public.sk_registrations
  for delete
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary', 'konsehal', 'staff_sk_bhw'])
  );
