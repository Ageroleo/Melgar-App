-- ============================================================================
-- Barangay Digital Portal - Phase 2: Certificate Requests & QR Verification
-- Migration: 002_certificates_and_storage.sql
-- Depends on: 001_initial_schema.sql
-- ============================================================================

-- 1. EXTEND certificate_requests TABLE
alter table public.certificate_requests
  add column if not exists business_details jsonb,
  add column if not exists fee_amount numeric(10, 2) not null default 0,
  add column if not exists attachment_url text,
  add column if not exists released_at timestamptz,
  add column if not exists pickup_preference text not null default 'walk_in_cash',
  add column if not exists is_first_time_jobseeker_confirmed boolean not null default false;

comment on column public.certificate_requests.business_details is 'Structured JSONB payload for business_clearance ({ business_name, business_type, business_sitio }).';
comment on column public.certificate_requests.fee_amount is 'Authoritative certificate fee in PHP (auto-zeroed for indigency and RA 11261 first_time_jobseeker).';
comment on column public.certificate_requests.attachment_url is 'Private storage object path inside the certificate-attachments bucket.';
comment on column public.certificate_requests.released_at is 'Timestamp recorded when the physical certificate is claimed and released to the resident.';
comment on column public.certificate_requests.pickup_preference is 'Preferred payment/pickup mode: walk_in_cash or gcash_upload.';
comment on column public.certificate_requests.is_first_time_jobseeker_confirmed is 'Resident attestation checkbox confirming eligibility under RA 11261.';

-- 2. DATA INTEGRITY CONSTRAINTS (IDEMPOTENT)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_certificate_fee_non_negative'
  ) then
    alter table public.certificate_requests
      add constraint chk_certificate_fee_non_negative
      check (fee_amount >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_certificate_pickup_preference'
  ) then
    alter table public.certificate_requests
      add constraint chk_certificate_pickup_preference
      check (pickup_preference in ('walk_in_cash', 'gcash_upload'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_certificate_business_details_object'
  ) then
    alter table public.certificate_requests
      add constraint chk_certificate_business_details_object
      check (
        business_details is null
        or jsonb_typeof(business_details) = 'object'
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_certificate_business_required'
  ) then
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
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_certificate_ftjs_confirmed'
  ) then
    alter table public.certificate_requests
      add constraint chk_certificate_ftjs_confirmed
      check (
        certificate_type <> 'first_time_jobseeker'
        or is_first_time_jobseeker_confirmed = true
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_certificate_rejected_has_remarks'
  ) then
    alter table public.certificate_requests
      add constraint chk_certificate_rejected_has_remarks
      check (
        status <> 'rejected'
        or nullif(trim(coalesce(remarks, '')), '') is not null
      );
  end if;
end
$$;

-- 3. INDEXES FOR PHASE 2 WORKFLOWS
create index if not exists idx_certificate_requests_released_at
  on public.certificate_requests (released_at desc)
  where released_at is not null;

create index if not exists idx_certificate_requests_business_clearance
  on public.certificate_requests (created_at desc)
  where certificate_type = 'business_clearance';

-- 4. CANONICAL FEE & RELEASE TIMESTAMP TRIGGER
create or replace function public.enforce_certificate_request_integrity()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    -- Compute authoritative fee server-side to prevent client tampering
    case new.certificate_type
      when 'indigency' then
        new.fee_amount := 0.00;
      when 'first_time_jobseeker' then
        new.fee_amount := 0.00;
      when 'barangay_clearance' then
        new.fee_amount := 50.00;
      when 'residency' then
        new.fee_amount := 50.00;
      when 'business_clearance' then
        new.fee_amount := 250.00;
    end case;

    -- Clear non-business payload for non-business certificate types
    if new.certificate_type <> 'business_clearance' then
      new.business_details := null;
    end if;

    -- New requests cannot start pre-released
    if new.status <> 'released' then
      new.released_at := null;
    end if;
  end if;

  if tg_op = 'UPDATE' then
    -- Automatically record release timestamp when status transitions to released
    if new.status = 'released' and old.status is distinct from 'released' then
      new.released_at := coalesce(new.released_at, now());
    elsif new.status <> 'released' then
      new.released_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_certificate_requests_integrity on public.certificate_requests;
create trigger trg_certificate_requests_integrity
  before insert or update on public.certificate_requests
  for each row execute function public.enforce_certificate_request_integrity();

-- 5. OPTIMIZE certificate_requests RLS POLICIES WITH (select auth.uid())
drop policy if exists "certificate_requests_select_own_or_admin" on public.certificate_requests;
create policy "certificate_requests_select_own_or_admin"
  on public.certificate_requests
  for select
  to authenticated
  using (
    (select auth.uid()) = resident_id
    or public.has_role(array['secretary', 'captain']::public.user_role[])
  );

drop policy if exists "certificate_requests_insert_resident" on public.certificate_requests;
create policy "certificate_requests_insert_resident"
  on public.certificate_requests
  for insert
  to authenticated
  with check (
    (select auth.uid()) = resident_id
    and status = 'pending'
    and remarks is null
    and released_at is null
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
    ((select auth.uid()) = resident_id and status = 'pending')
    or public.has_role(array['captain']::public.user_role[])
  );

-- 6. PRIVATE STORAGE BUCKET: certificate-attachments
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'certificate-attachments',
  'certificate-attachments',
  false,
  5242880, -- 5 MB max
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: Private ID / Supporting Document Attachments
-- Path convention: <resident_uuid>/<timestamp>-<sanitized-filename>
drop policy if exists "cert_attachments_select_owner_or_admin" on storage.objects;
create policy "cert_attachments_select_owner_or_admin"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'certificate-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_role(array['secretary', 'captain']::public.user_role[])
    )
  );

drop policy if exists "cert_attachments_insert_owner" on storage.objects;
create policy "cert_attachments_insert_owner"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'certificate-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "cert_attachments_update_owner" on storage.objects;
create policy "cert_attachments_update_owner"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'certificate-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'certificate-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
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
      or public.has_role(array['captain']::public.user_role[])
    )
  );

-- 7. PUBLIC QR VERIFICATION RPC (EXPOSES ONLY NON-SENSITIVE MASKED FIELDS)
create or replace function public.mask_resident_name(raw_name text)
returns text
language sql
immutable
as $$
  select coalesce(
    (
      select string_agg(
        case
          when char_length(token) <= 1 then token || '***'
          else left(token, 1) || '***'
        end,
        ' '
      )
      from unnest(regexp_split_to_array(trim(coalesce(raw_name, '')), '\s+')) as token
      where token <> ''
    ),
    'R***'
  );
$$;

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

revoke all on function public.mask_resident_name(text) from public;
revoke all on function public.verify_certificate_by_token(uuid) from public;
grant execute on function public.verify_certificate_by_token(uuid) to anon, authenticated;
