-- Helper functions, row-level security and column-level privileges.
-- Rule: the browser can never grant itself a role, approve anything, change a
-- status, or read someone else's private data. Status changes go through the
-- functions in the next migration.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_staff(p_role public.staff_role default null)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.staff_roles s
    where s.user_id = auth.uid()
      and s.revoked_at is null
      and (p_role is null or s.role = p_role or s.role = 'admin')
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.is_staff('admin') $$;

create or replace function public.flag_enabled(p_key text)
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select enabled from public.feature_flags where key = p_key), false) $$;

-- Unknown categories default to REVIEW_REQUIRED, never DIRECT.
create or replace function public.effective_pathway(p_category_id smallint)
returns public.exchange_pathway
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select pathway from public.category_policies where category_id = p_category_id),
    'REVIEW_REQUIRED'::public.exchange_pathway
  )
$$;

create or replace function public.setting_int(p_key text, p_default integer)
returns integer
language sql stable security definer set search_path = ''
as $$ select coalesce((select (value #>> '{}')::integer from public.app_settings where key = p_key), p_default) $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();
create trigger listings_touch before update on public.listings for each row execute function public.touch_updated_at();
create trigger need_requests_touch before update on public.need_requests for each row execute function public.touch_updated_at();
create trigger exchanges_touch before update on public.exchanges for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'localities','categories','category_policies','feature_flags','app_settings',
    'profiles','staff_roles','consents','member_interests','organizations',
    'organization_members','verification_events','items','item_media','listings',
    'need_requests','matches','interests','exchanges','inspections','reports',
    'notifications','partner_inquiries','audit_events','impact_snapshots','admin_time_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    -- Defence in depth: start from nothing for client roles, then grant back.
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Reference data: readable by everyone, editable by admins
-- ---------------------------------------------------------------------------
grant select on public.localities, public.categories, public.category_policies,
  public.feature_flags, public.impact_snapshots to anon, authenticated;
grant insert, update on public.localities, public.categories, public.category_policies,
  public.feature_flags, public.app_settings to authenticated;
grant select on public.app_settings to anon, authenticated;

create policy localities_read on public.localities for select using (active or public.is_staff());
create policy localities_admin_ins on public.localities for insert to authenticated with check (public.is_admin());
create policy localities_admin_upd on public.localities for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy categories_read on public.categories for select using (active or public.is_staff());
create policy categories_admin_ins on public.categories for insert to authenticated with check (public.is_admin());
create policy categories_admin_upd on public.categories for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy category_policies_read on public.category_policies for select using (true);
create policy category_policies_admin_ins on public.category_policies for insert to authenticated with check (public.is_admin());
create policy category_policies_admin_upd on public.category_policies for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy feature_flags_read on public.feature_flags for select using (true);
create policy feature_flags_admin_ins on public.feature_flags for insert to authenticated with check (public.is_admin());
create policy feature_flags_admin_upd on public.feature_flags for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy app_settings_read on public.app_settings for select using (is_public or public.is_staff());
create policy app_settings_admin_ins on public.app_settings for insert to authenticated with check (public.is_admin());
create policy app_settings_admin_upd on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy impact_snapshots_read on public.impact_snapshots for select using (true);

-- ---------------------------------------------------------------------------
-- Profiles: own row only; staff can read. is_test/deleted_at are not client-writable.
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (display_name, preferred_language, locality_id, participation) on public.profiles to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Staff roles: a person can see their own roles; admins see all. Writes only via grant_staff_role().
grant select on public.staff_roles to authenticated;
create policy staff_roles_read on public.staff_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Consents: append-only, own rows.
grant select on public.consents to authenticated;
grant insert (user_id, consent_type, granted, policy_version, channel) on public.consents to authenticated;
create policy consents_read on public.consents for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy consents_insert_own on public.consents for insert to authenticated
  with check (user_id = auth.uid());

grant select, insert, delete on public.member_interests to authenticated;
create policy member_interests_own on public.member_interests for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Organizations: public sees approved names only; created via register_organization().
-- ---------------------------------------------------------------------------
grant select on public.organizations to anon, authenticated;
grant update (name, website, description, locality_id) on public.organizations to authenticated;
create policy organizations_read on public.organizations for select
  using (
    status = 'approved'
    or public.is_staff()
    or exists (select 1 from public.organization_members m
               where m.organization_id = id and m.user_id = auth.uid())
  );
create policy organizations_owner_update on public.organizations for update to authenticated
  using (exists (select 1 from public.organization_members m
                 where m.organization_id = id and m.user_id = auth.uid() and m.role = 'owner'))
  with check (true);

grant select on public.organization_members to authenticated;
create policy organization_members_read on public.organization_members for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

grant select on public.verification_events to authenticated;
create policy verification_events_read on public.verification_events for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

-- ---------------------------------------------------------------------------
-- Items and media: owner and staff only. The public sees approved listings
-- through public_listing_cards, which never includes the owner.
-- ---------------------------------------------------------------------------
grant select, insert on public.items to authenticated;
grant update (category_id, title, description, brand_model, condition, approx_age_years,
  measurements, defects, accessories, maintenance_notes, suits_age_bands, ownership_declared_at)
  on public.items to authenticated;

create or replace function public.item_is_editable(p_item_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (
    select 1 from public.listings l
    where l.item_id = p_item_id and l.status not in ('draft', 'rejected')
  )
$$;

create policy items_read on public.items for select to authenticated
  using (owner_id = auth.uid() or public.is_staff());
create policy items_insert_own on public.items for insert to authenticated
  with check (owner_id = auth.uid());
create policy items_update_own on public.items for update to authenticated
  using (owner_id = auth.uid() and public.item_is_editable(id))
  with check (owner_id = auth.uid());

grant select, delete on public.item_media to authenticated;
grant insert (item_id, uploaded_by, private_path, alt_text, sort_order) on public.item_media to authenticated;
grant update (alt_text, sort_order) on public.item_media to authenticated;
create policy item_media_read on public.item_media for select to authenticated
  using (uploaded_by = auth.uid() or public.is_staff());
create policy item_media_insert_own on public.item_media for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid())
    and public.item_is_editable(item_id)
  );
create policy item_media_update_own on public.item_media for update to authenticated
  using (uploaded_by = auth.uid() and public.item_is_editable(item_id)) with check (uploaded_by = auth.uid());
create policy item_media_delete_own on public.item_media for delete to authenticated
  using (uploaded_by = auth.uid() and public.item_is_editable(item_id));

-- Listings: members create drafts; status changes only via functions.
grant select on public.listings to authenticated;
grant insert (item_id, owner_id, locality_id, pickup_notes, preferred_places) on public.listings to authenticated;
grant update (locality_id, pickup_notes, preferred_places) on public.listings to authenticated;
create policy listings_read on public.listings for select to authenticated
  using (owner_id = auth.uid() or public.is_staff());
create policy listings_insert_own on public.listings for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid())
  );
create policy listings_update_own on public.listings for update to authenticated
  using (owner_id = auth.uid() and status in ('draft', 'rejected'))
  with check (owner_id = auth.uid());

-- Needs: always private to the requester and staff.
grant select on public.need_requests to authenticated;
grant insert (requester_id, category_id, title, details, requested_for, age_band, requirements, locality_id, urgency)
  on public.need_requests to authenticated;
grant update (title, details, requested_for, age_band, requirements, locality_id, urgency)
  on public.need_requests to authenticated;
create policy need_requests_read on public.need_requests for select to authenticated
  using (requester_id = auth.uid() or public.is_staff());
create policy need_requests_insert_own on public.need_requests for insert to authenticated
  with check (requester_id = auth.uid());
create policy need_requests_update_own on public.need_requests for update to authenticated
  using (requester_id = auth.uid() and status in ('open', 'matched'))
  with check (requester_id = auth.uid());

grant select on public.matches to authenticated;
create policy matches_read on public.matches for select to authenticated
  using (
    public.is_staff()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
    or exists (select 1 from public.need_requests r where r.id = request_id and r.requester_id = auth.uid())
  );

grant select on public.interests to authenticated;
create policy interests_read on public.interests for select to authenticated
  using (
    requester_id = auth.uid()
    or public.is_staff()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
  );

grant select on public.exchanges to authenticated;
create policy exchanges_read on public.exchanges for select to authenticated
  using (donor_id = auth.uid() or recipient_id = auth.uid() or public.is_staff());

grant select on public.inspections to authenticated;
create policy inspections_read on public.inspections for select to authenticated
  using (
    public.is_staff()
    or exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid())
  );

grant select on public.reports to authenticated;
grant update (status, assigned_to, resolution_note, resolved_at) on public.reports to authenticated;
create policy reports_read on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_staff());
create policy reports_staff_update on public.reports for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.partner_inquiries to authenticated;
grant update (status) on public.partner_inquiries to authenticated;
create policy partner_inquiries_staff on public.partner_inquiries for select to authenticated using (public.is_staff());
create policy partner_inquiries_staff_upd on public.partner_inquiries for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

grant select on public.audit_events to authenticated;
create policy audit_events_staff on public.audit_events for select to authenticated using (public.is_staff());

grant select, insert on public.admin_time_logs to authenticated;
create policy admin_time_read on public.admin_time_logs for select to authenticated using (public.is_staff());
create policy admin_time_insert on public.admin_time_logs for insert to authenticated
  with check (public.is_staff() and staff_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Public listing cards: the only way anonymous visitors see equipment.
-- No owner id, no exact address, nothing unapproved or REFERRAL_ONLY.
-- ---------------------------------------------------------------------------
create view public.public_listing_cards with (security_barrier = true) as
select
  l.id as listing_id,
  l.slug,
  l.status,
  l.published_at,
  l.preferred_places,
  i.title,
  i.description,
  i.brand_model,
  i.condition,
  i.approx_age_years,
  i.measurements,
  i.defects,
  i.accessories,
  i.suits_age_bands,
  c.id as category_id,
  c.slug as category_slug,
  c.name_en as category_name_en,
  c.name_kn as category_name_kn,
  c.name_hi as category_name_hi,
  public.effective_pathway(c.id) as pathway,
  loc.slug as locality_slug,
  loc.name_en as locality_name_en,
  loc.name_kn as locality_name_kn,
  loc.name_hi as locality_name_hi,
  loc.zone,
  coalesce((
    select jsonb_agg(jsonb_build_object('path', m.public_path, 'alt', m.alt_text) order by m.sort_order)
    from public.item_media m where m.item_id = i.id and m.public_path is not null
  ), '[]'::jsonb) as photos,
  (select count(*) from public.inspections ins
    where ins.item_id = i.id and ins.outcome = 'pass') > 0 as reviewed
from public.listings l
join public.items i on i.id = l.item_id
join public.categories c on c.id = i.category_id
join public.localities loc on loc.id = l.locality_id
join public.profiles p on p.id = l.owner_id
where l.status in ('available', 'reserved')
  and public.effective_pathway(c.id) <> 'REFERRAL_ONLY'
  and c.active
  and p.deleted_at is null;

grant select on public.public_listing_cards to anon, authenticated;
