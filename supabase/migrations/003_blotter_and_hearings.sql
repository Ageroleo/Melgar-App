-- ============================================================================
-- Barangay Digital Portal - Phase 3: Katarungang Pambarangay Blotter & Lupon
-- Migration: 003_blotter_and_hearings.sql
-- Depends on: 001_initial_schema.sql
-- Security: Strictly private to complainant_id, secretary, and captain ONLY.
-- ============================================================================

-- 1. ENHANCE blotter_reports TABLE
alter table public.blotter_reports
  add column if not exists respondent_sitio text,
  add column if not exists incident_time text,
  add column if not exists location_landmark text,
  add column if not exists resolution_summary text,
  add column if not exists settled_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

comment on column public.blotter_reports.respondent_sitio is 'Optional Sitio of the respondent if known by the complainant.';
comment on column public.blotter_reports.incident_time is 'Approximate local time of incident (e.g., 14:30 or 2:30 PM).';
comment on column public.blotter_reports.location_landmark is 'Specific nearby landmark or street within location_sitio.';
comment on column public.blotter_reports.resolution_summary is 'Official amicable settlement agreement summary or Certificate to File Action (CFA) remarks.';
comment on column public.blotter_reports.settled_at is 'Timestamp when an amicable settlement was officially recorded.';

-- 2. DATA INTEGRITY CONSTRAINTS ON blotter_reports (IDEMPOTENT)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_blotter_respondent_sitio'
  ) then
    alter table public.blotter_reports
      add constraint chk_blotter_respondent_sitio
      check (
        respondent_sitio is null
        or char_length(trim(respondent_sitio)) >= 2
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_blotter_evidence_max_three'
  ) then
    alter table public.blotter_reports
      add constraint chk_blotter_evidence_max_three
      check (coalesce(array_length(evidence_urls, 1), 0) <= 3);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_blotter_resolution_required'
  ) then
    alter table public.blotter_reports
      add constraint chk_blotter_resolution_required
      check (
        status not in ('settled', 'cfa_issued')
        or nullif(trim(coalesce(resolution_summary, '')), '') is not null
      );
  end if;
end
$$;

-- Updated_at trigger for blotter_reports
drop trigger if exists trg_blotter_reports_updated_at on public.blotter_reports;
create trigger trg_blotter_reports_updated_at
  before update on public.blotter_reports
  for each row execute function public.set_updated_at();

-- Enhance official-column protection & automatic settled_at stamping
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
    if new.status = 'settled' and old.status is distinct from 'settled' then
      new.settled_at := coalesce(new.settled_at, now());
    end if;
    return new;
  end if;

  actor_role := public.current_user_role();

  if actor_role not in ('secretary', 'captain') then
    if old.status <> 'filed' then
      raise exception 'Blotter record can no longer be edited once mediation or resolution has started.';
    end if;

    if new.status is distinct from old.status
      or new.mediation_schedule is distinct from old.mediation_schedule
      or new.resolution_summary is distinct from old.resolution_summary
      or new.settled_at is distinct from old.settled_at
      or new.case_number is distinct from old.case_number
      or new.complainant_id is distinct from old.complainant_id then
      raise exception 'Only Barangay Secretary or Punong Barangay may modify blotter case status, mediation schedule, or resolution.';
    end if;
  else
    -- Auto-stamp settled_at when official records amicable settlement
    if new.status = 'settled' and old.status is distinct from 'settled' then
      new.settled_at := coalesce(new.settled_at, now());
    elsif new.status <> 'settled' then
      new.settled_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_blotter_protect_official on public.blotter_reports;
create trigger trg_blotter_protect_official
  before update on public.blotter_reports
  for each row execute function public.protect_blotter_official_columns();

-- 3. CREATE blotter_hearings TABLE (LUPON MEDIATION SESSIONS)
create table if not exists public.blotter_hearings (
  id uuid primary key default gen_random_uuid(),
  blotter_id uuid not null references public.blotter_reports(id) on delete cascade,
  hearing_number smallint not null check (hearing_number in (1, 2, 3)),
  scheduled_at timestamptz not null,
  venue text not null default 'Barangay Hall Session Room' check (char_length(trim(venue)) >= 2),
  lupon_members text not null check (char_length(trim(lupon_members)) >= 2),
  summons_notes text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint uq_blotter_hearings_case_number unique (blotter_id, hearing_number)
);

comment on table public.blotter_hearings is 'Scheduled Katarungang Pambarangay Lupon mediation hearings (1st, 2nd, 3rd summons). Strictly private to complainant, secretary, and captain.';

-- 4. SYNC PARENT blotter_reports STATUS & MEDIATION SCHEDULE ON HEARING INSERT/UPDATE
create or replace function public.sync_blotter_on_hearing_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.blotter_reports
  set
    status = case
      when status = 'filed' then 'mediation_scheduled'::public.blotter_status
      else status
    end,
    mediation_schedule = new.scheduled_at,
    updated_at = now()
  where id = new.blotter_id;

  return new;
end;
$$;

drop trigger if exists trg_blotter_hearings_sync_parent on public.blotter_hearings;
create trigger trg_blotter_hearings_sync_parent
  after insert or update on public.blotter_hearings
  for each row execute function public.sync_blotter_on_hearing_change();

-- 5. INDEXES
create index if not exists idx_blotter_reports_settled_at
  on public.blotter_reports (settled_at desc)
  where settled_at is not null;

create index if not exists idx_blotter_hearings_blotter_id
  on public.blotter_hearings (blotter_id, hearing_number asc);

create index if not exists idx_blotter_hearings_scheduled_at
  on public.blotter_hearings (scheduled_at asc);

create index if not exists idx_blotter_hearings_created_by
  on public.blotter_hearings (created_by);

-- 6. STRICT ROW LEVEL SECURITY (ZERO ACCESS FOR staff_sk_bhw & OTHER RESIDENTS)

-- 6.1 Refresh blotter_reports RLS with (select auth.uid()) optimization
drop policy if exists "blotter_reports_select_private" on public.blotter_reports;
create policy "blotter_reports_select_private"
  on public.blotter_reports
  for select
  to authenticated
  using (
    (select auth.uid()) = complainant_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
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
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "blotter_reports_update_private" on public.blotter_reports;
create policy "blotter_reports_update_private"
  on public.blotter_reports
  for update
  to authenticated
  using (
    (select auth.uid()) = complainant_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  )
  with check (
    (select auth.uid()) = complainant_id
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

-- 6.2 Enable & configure strict RLS on blotter_hearings
alter table public.blotter_hearings enable row level security;

drop policy if exists "blotter_hearings_select_private" on public.blotter_hearings;
create policy "blotter_hearings_select_private"
  on public.blotter_hearings
  for select
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    or exists (
      select 1
      from public.blotter_reports br
      where br.id = blotter_hearings.blotter_id
        and br.complainant_id = (select auth.uid())
    )
  );

drop policy if exists "blotter_hearings_insert_executive" on public.blotter_hearings;
create policy "blotter_hearings_insert_executive"
  on public.blotter_hearings
  for insert
  to authenticated
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
    and created_by = (select auth.uid())
  );

drop policy if exists "blotter_hearings_update_executive" on public.blotter_hearings;
create policy "blotter_hearings_update_executive"
  on public.blotter_hearings
  for update
  to authenticated
  using (
    public.has_role(array['secretary', 'captain']::public.user_role[])
  )
  with check (
    public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "blotter_hearings_delete_captain_only" on public.blotter_hearings;
create policy "blotter_hearings_delete_captain_only"
  on public.blotter_hearings
  for delete
  to authenticated
  using (
    public.has_role(array['captain']::public.user_role[])
  );

-- 7. STRICTLY PRIVATE STORAGE BUCKET: blotter-evidence (MAX 5MB, IMAGES ONLY)
-- Path convention: {user_id}/{case_number}/{timestamp}-{filename}
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blotter-evidence',
  'blotter-evidence',
  false,
  5242880, -- 5 MB max per file
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "blotter_evidence_private_read" on storage.objects;
create policy "blotter_evidence_private_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'blotter-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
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
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "blotter_evidence_owner_update" on storage.objects;
create policy "blotter_evidence_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'blotter-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'blotter-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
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
      or public.has_role(array['captain']::public.user_role[])
    )
  );
