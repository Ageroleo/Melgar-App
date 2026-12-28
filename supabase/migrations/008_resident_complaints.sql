-- ============================================================================
-- Barangay Digital Portal - Resident Complaints & Service Feedback Module
-- Migration: 008_resident_complaints.sql
-- Depends on: 001..007 migrations
-- Security: Resident owner, Kapitan, Secretary, and assigned-Sitio Konsehal
-- ============================================================================

create sequence if not exists public.complaint_ticket_seq start with 1 increment by 1;

create table if not exists public.barangay_complaints (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  resident_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (
    category in (
      'infrastructure_roads',
      'streetlights_power',
      'waste_sanitation',
      'drainage_flooding',
      'noise_disturbance',
      'peace_order_tanod',
      'public_facility',
      'service_feedback',
      'other'
    )
  ),
  subject text not null check (char_length(trim(subject)) between 3 and 180),
  description text not null check (char_length(trim(description)) between 15 and 2500),
  location_sitio text not null check (char_length(trim(location_sitio)) >= 2),
  specific_location text,
  urgency text not null default 'normal' check (
    urgency in ('low', 'normal', 'high', 'urgent')
  ),
  photo_urls text[] not null default '{}',
  status text not null default 'submitted' check (
    status in ('submitted', 'acknowledged', 'in_progress', 'resolved', 'dismissed')
  ),
  official_response text,
  handled_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_complaint_photos_max_three check (
    coalesce(array_length(photo_urls, 1), 0) <= 3
  )
);

comment on table public.barangay_complaints is 'Resident community complaints, infrastructure reports, and service feedback tracked with Barangay Hall responses.';

create index if not exists idx_barangay_complaints_resident_id
  on public.barangay_complaints (resident_id, created_at desc);

create index if not exists idx_barangay_complaints_sitio_status
  on public.barangay_complaints (location_sitio, status, created_at desc);

create index if not exists idx_barangay_complaints_handled_by
  on public.barangay_complaints (handled_by)
  where handled_by is not null;

-- Auto-generate readable ticket number: CMP-2026-0001
create or replace function public.generate_complaint_ticket_number()
returns trigger
language plpgsql
as $$
declare
  seq_val bigint;
  yr text;
begin
  if new.ticket_number is null or trim(new.ticket_number) = '' then
    seq_val := nextval('public.complaint_ticket_seq');
    yr := to_char(now() at time zone 'Asia/Manila', 'YYYY');
    new.ticket_number := 'CMP-' || yr || '-' || lpad(seq_val::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_barangay_complaints_ticket on public.barangay_complaints;
create trigger trg_barangay_complaints_ticket
  before insert on public.barangay_complaints
  for each row execute function public.generate_complaint_ticket_number();

drop trigger if exists trg_barangay_complaints_updated_at on public.barangay_complaints;
create trigger trg_barangay_complaints_updated_at
  before update on public.barangay_complaints
  for each row execute function public.set_updated_at();

-- Protect official-only columns & auto-stamp resolved_at
create or replace function public.protect_complaint_official_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  if auth.uid() is null then
    if new.status = 'resolved' and old.status is distinct from 'resolved' then
      new.resolved_at := coalesce(new.resolved_at, now());
    elsif new.status <> 'resolved' then
      new.resolved_at := null;
    end if;
    return new;
  end if;

  actor_role := public.current_user_role_text();

  if actor_role in ('kapitan', 'secretary') then
    if new.status = 'resolved' and old.status is distinct from 'resolved' then
      new.resolved_at := coalesce(new.resolved_at, now());
    elsif new.status <> 'resolved' then
      new.resolved_at := null;
    end if;
    return new;
  end if;

  if actor_role = 'konsehal' then
    if old.location_sitio is distinct from public.current_user_assigned_sitio() then
      raise exception 'Konsehals may only handle complaints within their assigned Sitio.';
    end if;
    if new.resident_id is distinct from old.resident_id
      or new.ticket_number is distinct from old.ticket_number
      or new.description is distinct from old.description
      or new.subject is distinct from old.subject then
      raise exception 'Officials cannot alter the resident''s original complaint narrative.';
    end if;
    if new.status = 'resolved' and old.status is distinct from 'resolved' then
      new.resolved_at := coalesce(new.resolved_at, now());
    elsif new.status <> 'resolved' then
      new.resolved_at := null;
    end if;
    return new;
  end if;

  -- Resident owner restrictions
  if old.status <> 'submitted' then
    raise exception 'Complaint can no longer be edited once Barangay Hall review has started.';
  end if;
  if new.status is distinct from old.status
    or new.official_response is distinct from old.official_response
    or new.handled_by is distinct from old.handled_by
    or new.resolved_at is distinct from old.resolved_at
    or new.ticket_number is distinct from old.ticket_number
    or new.resident_id is distinct from old.resident_id then
    raise exception 'Only Barangay Officials may update complaint status or official responses.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_barangay_complaints_protect on public.barangay_complaints;
create trigger trg_barangay_complaints_protect
  before update on public.barangay_complaints
  for each row execute function public.protect_complaint_official_columns();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.barangay_complaints enable row level security;

drop policy if exists "barangay_complaints_select_authorized" on public.barangay_complaints;
create policy "barangay_complaints_select_authorized"
  on public.barangay_complaints
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and location_sitio = public.current_user_assigned_sitio()
    )
  );

drop policy if exists "barangay_complaints_insert_resident" on public.barangay_complaints;
create policy "barangay_complaints_insert_resident"
  on public.barangay_complaints
  for insert
  to authenticated
  with check (
    (select auth.uid()) = resident_id
    and status = 'submitted'
    and official_response is null
    and handled_by is null
    and resolved_at is null
  );

drop policy if exists "barangay_complaints_update_authorized" on public.barangay_complaints;
create policy "barangay_complaints_update_authorized"
  on public.barangay_complaints
  for update
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and location_sitio = public.current_user_assigned_sitio()
    )
  )
  with check (
    (select auth.uid()) = resident_id
    or public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and location_sitio = public.current_user_assigned_sitio()
    )
  );

drop policy if exists "barangay_complaints_delete_own_or_kapitan" on public.barangay_complaints;
create policy "barangay_complaints_delete_own_or_kapitan"
  on public.barangay_complaints
  for delete
  to authenticated
  using (
    ((select auth.uid()) = resident_id and status = 'submitted')
    or public.has_any_role(array['kapitan'])
  );

-- ============================================================================
-- PRIVATE STORAGE BUCKET: complaint-attachments (MAX 5MB, IMAGES ONLY)
-- Path convention: {user_id}/{ticket_folder}/{timestamp}-{filename}
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'complaint-attachments',
  'complaint-attachments',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "complaint_attachments_private_read" on storage.objects;
create policy "complaint_attachments_private_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'complaint-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_any_role(array['kapitan', 'secretary', 'konsehal'])
    )
  );

drop policy if exists "complaint_attachments_owner_insert" on storage.objects;
create policy "complaint_attachments_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'complaint-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "complaint_attachments_owner_or_kapitan_delete" on storage.objects;
create policy "complaint_attachments_owner_or_kapitan_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'complaint-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_any_role(array['kapitan'])
    )
  );
