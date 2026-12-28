-- ============================================================================
-- Barangay Digital Portal - Remove Sangguniang Kabataan (SK) Module
-- Migration: 009_remove_sk_module.sql
-- Purpose: Drops SK tables, helper functions, and enums so SK lives in its own app
-- ============================================================================

-- 1. Drop SK tables & functions if present from earlier migrations
drop table if exists public.sk_registrations cascade;
drop table if exists public.sk_events cascade;
drop function if exists public.get_sk_event_counts();

drop type if exists public.sk_registration_status;
drop type if exists public.sk_event_status;
drop type if exists public.sk_event_type;

-- 2. Reclassify any existing 'sk_youth' announcements to 'general'
update public.announcements
set category = 'general'::public.announcement_category
where category::text = 'sk_youth';

-- 3. Remove legacy SK youth outreach from announcement RLS policies (keep health/emergency/utility)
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
        and category::text in ('general', 'health', 'emergency', 'utility_advisory')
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
  )
  with check (
    public.has_any_role(array['kapitan', 'secretary'])
    or (
      public.has_any_role(array['konsehal'])
      and author_id = (select auth.uid())
      and target_sitio = public.current_user_assigned_sitio()
      and category::text in ('general', 'health', 'emergency', 'utility_advisory')
    )
  );
