-- =============================================================================
-- Coordinator-held records (decided 7 Dec 2026).
-- People who phone or WhatsApp the coordinator, and can't or don't want to use
-- the app, are recorded in a staff-only list with their recorded consent.
-- The coordinator owns their listings and requests and runs their handovers.
-- No accounts are created for them and no secret server key is needed.
-- =============================================================================

create type public.consent_method as enum ('phone_call', 'in_person', 'whatsapp_message', 'written_form');
create type public.coordinated_status as enum ('planned', 'completed', 'cancelled');
create type public.confirmation_method as enum ('in_app', 'phone_call', 'in_person', 'whatsapp_message');

create table public.assisted_contacts (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 1 and 60),
  phone_e164 text check (phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
  alt_contact_note text check (char_length(alt_contact_note) <= 200),  -- e.g. "call via daughter"
  locality_id smallint not null references public.localities(id),
  preferred_language public.app_language not null default 'en',
  -- What they agreed to, how, when and who recorded it.
  consent_method public.consent_method not null,
  policy_version text not null,
  consent_recorded_by uuid not null references auth.users(id),
  consent_recorded_at timestamptz not null default now(),
  consent_withdrawn_at timestamptz,
  linked_user_id uuid references auth.users(id),   -- set if they later join themselves
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (phone_e164 is not null or alt_contact_note is not null)
);
create trigger assisted_contacts_touch before update on public.assisted_contacts
  for each row execute function public.touch_updated_at();

alter table public.listings add column assisted_contact_id uuid references public.assisted_contacts(id);
alter table public.need_requests add column assisted_contact_id uuid references public.assisted_contacts(id);

-- A handover the coordinator arranges for at least one coordinator-held side.
-- Each side's confirmation records how it was given, so impact numbers can
-- always be split into "confirmed in the app" and "confirmed to a coordinator".
create table public.coordinated_handovers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  request_id uuid references public.need_requests(id),
  status public.coordinated_status not null default 'planned',
  handover_place public.handover_place,
  handover_planned_for date,
  donor_confirmed_at timestamptz,
  donor_confirmation public.confirmation_method,
  recipient_confirmed_at timestamptz,
  recipient_confirmation public.confirmation_method,
  checklist_done boolean not null default false,
  recorded_by uuid not null references auth.users(id),
  completed_at timestamptz,
  closed_reason text check (char_length(closed_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index coordinated_one_active_per_listing on public.coordinated_handovers (listing_id)
  where status = 'planned';
create trigger coordinated_handovers_touch before update on public.coordinated_handovers
  for each row execute function public.touch_updated_at();

-- Staff only. All writes go through the functions below.
alter table public.assisted_contacts enable row level security;
alter table public.coordinated_handovers enable row level security;
revoke all on public.assisted_contacts, public.coordinated_handovers from anon, authenticated;
grant select on public.assisted_contacts, public.coordinated_handovers to authenticated;
create policy assisted_contacts_staff on public.assisted_contacts for select to authenticated
  using (public.is_staff('coordinator'));
create policy coordinated_handovers_staff on public.coordinated_handovers for select to authenticated
  using (public.is_staff('coordinator'));

-- Personal details never go into the audit log, only the fact that they changed.
create or replace function public._audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  v_record text := coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'key', v_old ->> 'key',
                            v_new ->> 'category_id', v_old ->> 'category_id',
                            (v_new ->> 'user_id') || ':' || (v_new ->> 'role'));
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key,
             case when n.key in ('display_name', 'phone_e164', 'alt_contact_note')
                  then '"changed"'::jsonb
                  else jsonb_build_object('from', o.value, 'to', n.value) end)
    into v_changes
    from jsonb_each(v_new) n join jsonb_each(v_old) o using (key)
    where n.value is distinct from o.value
      and n.key not in ('updated_at', 'description', 'details', 'message', 'defects',
                        'pickup_notes', 'maintenance_notes', 'accessories');
    if v_changes is null then return null; end if;
  end if;

  insert into public.audit_events (actor_id, table_name, record_id, action, old_status, new_status, changes)
  values (auth.uid(), tg_table_name, v_record, lower(tg_op),
          v_old ->> 'status', v_new ->> 'status', v_changes);
  return null;
end $$;

create trigger assisted_contacts_audit after insert or update or delete on public.assisted_contacts
  for each row execute function public._audit();
create trigger coordinated_handovers_audit after insert or update or delete on public.coordinated_handovers
  for each row execute function public._audit();

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

create or replace function public.create_assisted_contact(
  p_display_name text,
  p_phone_e164 text,
  p_alt_contact_note text,
  p_locality_id smallint,
  p_language public.app_language,
  p_consent_method public.consent_method,
  p_consent_confirmed boolean,
  p_is_test boolean default false
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  -- The coordinator must confirm they read the consent statement to the person.
  if not coalesce(p_consent_confirmed, false) then raise exception 'consent_required'; end if;
  if p_phone_e164 is not null and exists (
    select 1 from public.assisted_contacts where phone_e164 = p_phone_e164 and consent_withdrawn_at is null
  ) then raise exception 'duplicate: this phone number is already on the list'; end if;

  insert into public.assisted_contacts (display_name, phone_e164, alt_contact_note, locality_id,
    preferred_language, consent_method, policy_version, consent_recorded_by, is_test)
  values (trim(p_display_name), nullif(p_phone_e164, ''), nullif(trim(p_alt_contact_note), ''), p_locality_id,
    coalesce(p_language, 'en'), p_consent_method,
    coalesce((select value #>> '{}' from public.app_settings where key = 'policy_version'), 'unknown'),
    auth.uid(), coalesce(p_is_test, false))
  returning id into v_id;
  return v_id;
end $$;

-- Withdrawal of consent: stop everything that is still open for them.
create or replace function public.withdraw_assisted_contact(p_contact_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  update public.assisted_contacts set consent_withdrawn_at = now()
  where id = p_contact_id and consent_withdrawn_at is null;
  if not found then raise exception 'not_found'; end if;
  update public.listings set status = 'withdrawn'
  where assisted_contact_id = p_contact_id and status in ('draft', 'submitted', 'rejected', 'available');
  update public.need_requests set status = 'withdrawn'
  where assisted_contact_id = p_contact_id and status in ('open', 'matched');
  update public.coordinated_handovers h set status = 'cancelled', closed_reason = 'consent withdrawn'
  where h.status = 'planned' and (
    exists (select 1 from public.listings l where l.id = h.listing_id and l.assisted_contact_id = p_contact_id)
    or exists (select 1 from public.need_requests r where r.id = h.request_id and r.assisted_contact_id = p_contact_id));
end $$;

create or replace function public._active_contact(p_contact_id uuid)
returns public.assisted_contacts language plpgsql stable security definer set search_path = ''
as $$
declare v public.assisted_contacts%rowtype;
begin
  select * into v from public.assisted_contacts where id = p_contact_id;
  if not found then raise exception 'not_found'; end if;
  if v.consent_withdrawn_at is not null then raise exception 'consent_withdrawn'; end if;
  return v;
end $$;

-- Equipment offered by a coordinator-held giver. It goes into the normal
-- review queue, so the same safety pathway rules apply.
create or replace function public.create_assisted_listing(
  p_contact_id uuid,
  p_category_id smallint,
  p_title text,
  p_description text,
  p_condition public.item_condition,
  p_defects text default null,
  p_suits_age_bands public.age_band[] default '{}',
  p_ownership_confirmed boolean default false
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_contact public.assisted_contacts;
  v_item uuid;
  v_listing uuid;
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  v_contact := public._active_contact(p_contact_id);
  if not coalesce(p_ownership_confirmed, false) then
    raise exception 'invalid_input: ownership declaration is required';
  end if;

  insert into public.items (owner_id, category_id, title, description, condition, defects,
    suits_age_bands, ownership_declared_at)
  values (auth.uid(), p_category_id, trim(p_title), nullif(trim(p_description), ''), p_condition,
    nullif(trim(p_defects), ''), coalesce(p_suits_age_bands, '{}'), now())
  returning id into v_item;

  insert into public.listings (item_id, owner_id, locality_id, preferred_places, assisted_contact_id,
    status, submitted_at)
  values (v_item, auth.uid(), v_contact.locality_id, '{partner_centre,public_place}', p_contact_id,
    'submitted', now())
  returning id into v_listing;
  return v_listing;
end $$;

create or replace function public.create_assisted_request(
  p_contact_id uuid,
  p_category_id smallint,
  p_title text,
  p_details text,
  p_requested_for public.request_for,
  p_age_band public.age_band,
  p_urgency public.request_urgency
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_contact public.assisted_contacts;
  v_id uuid;
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  v_contact := public._active_contact(p_contact_id);
  insert into public.need_requests (requester_id, category_id, title, details, requested_for, age_band,
    locality_id, urgency, assisted_contact_id)
  values (auth.uid(), p_category_id, trim(p_title), nullif(trim(p_details), ''),
    coalesce(p_requested_for, 'self'), p_age_band, v_contact.locality_id,
    coalesce(p_urgency, 'when_possible'), p_contact_id)
  returning id into v_id;
  return v_id;
end $$;

-- Plan a coordinator-run handover. Same safety rules as member exchanges:
-- REFERRAL_ONLY never, REVIEW_REQUIRED only when the review pathway is on.
create or replace function public.plan_coordinated_handover(
  p_listing_id uuid,
  p_request_id uuid,
  p_place public.handover_place,
  p_date date
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_listing public.listings%rowtype;
  v_request public.need_requests%rowtype;
  v_pathway public.exchange_pathway;
  v_id uuid;
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'available' then raise exception 'invalid_state: listing is not available'; end if;
  select * into v_request from public.need_requests where id = p_request_id for update;
  if not found or v_request.status not in ('open', 'matched') then raise exception 'invalid_state: request is not open'; end if;
  if v_listing.assisted_contact_id is null and v_request.assisted_contact_id is null then
    raise exception 'invalid_input: use the member exchange flow when both sides are members';
  end if;

  v_pathway := public.effective_pathway((select category_id from public.items where id = v_listing.item_id));
  if v_pathway = 'REFERRAL_ONLY' then raise exception 'pathway_blocked'; end if;
  if v_pathway = 'REVIEW_REQUIRED' and not public.flag_enabled('review_pathway_transfers') then
    raise exception 'review_pathway_disabled';
  end if;
  if exists (select 1 from public.exchanges where listing_id = p_listing_id
             and status in ('accepted', 'contact_shared', 'handover_planned', 'awaiting_confirmation', 'incident_reported')) then
    raise exception 'invalid_state: listing already has an active exchange';
  end if;

  insert into public.coordinated_handovers (listing_id, request_id, handover_place, handover_planned_for, recorded_by)
  values (p_listing_id, p_request_id, p_place, p_date, auth.uid())
  returning id into v_id;
  update public.listings set status = 'reserved' where id = p_listing_id;
  update public.need_requests set status = 'matched' where id = p_request_id;
  return v_id;
exception when unique_violation then
  raise exception 'invalid_state: listing already has a planned handover';
end $$;

-- Record one side's confirmation. Completes when both sides have confirmed.
create or replace function public.confirm_coordinated_handover(
  p_handover_id uuid,
  p_side text,                       -- 'donor' | 'recipient'
  p_method public.confirmation_method,
  p_checklist_done boolean default false
) returns public.coordinated_status
language plpgsql security definer set search_path = ''
as $$
declare
  v public.coordinated_handovers%rowtype;
  v_pathway public.exchange_pathway;
  v_item uuid;
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  select * into v from public.coordinated_handovers where id = p_handover_id for update;
  if not found then raise exception 'not_found'; end if;
  if v.status <> 'planned' then raise exception 'invalid_state'; end if;
  if p_side not in ('donor', 'recipient') then raise exception 'invalid_input'; end if;

  select item_id into v_item from public.listings where id = v.listing_id;
  v_pathway := public.effective_pathway((select category_id from public.items where id = v_item));
  if v_pathway = 'REVIEW_REQUIRED' and not exists (
    select 1 from public.inspections where item_id = v_item and outcome = 'pass'
  ) then raise exception 'review_required'; end if;
  if not (coalesce(p_checklist_done, false) or v.checklist_done) then
    raise exception 'invalid_input: safety checklist must be completed';
  end if;

  if p_side = 'donor' then
    update public.coordinated_handovers set donor_confirmed_at = now(), donor_confirmation = p_method,
      checklist_done = true where id = p_handover_id returning * into v;
  else
    update public.coordinated_handovers set recipient_confirmed_at = now(), recipient_confirmation = p_method,
      checklist_done = true where id = p_handover_id returning * into v;
  end if;

  if v.donor_confirmed_at is not null and v.recipient_confirmed_at is not null then
    update public.coordinated_handovers set status = 'completed', completed_at = now() where id = p_handover_id;
    update public.listings set status = 'handed_over' where id = v.listing_id;
    update public.need_requests set status = 'fulfilled' where id = v.request_id;
    return 'completed';
  end if;
  return 'planned';
end $$;

create or replace function public.cancel_coordinated_handover(p_handover_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.coordinated_handovers%rowtype;
begin
  if not public.is_staff('coordinator') then raise exception 'forbidden'; end if;
  if char_length(coalesce(trim(p_reason), '')) = 0 then raise exception 'invalid_input: reason required'; end if;
  update public.coordinated_handovers set status = 'cancelled', closed_reason = trim(p_reason)
  where id = p_handover_id and status = 'planned' returning * into v;
  if not found then raise exception 'invalid_state'; end if;
  update public.listings set status = 'available' where id = v.listing_id and status = 'reserved';
  update public.need_requests set status = 'open' where id = v.request_id and status = 'matched';
end $$;

-- ---------------------------------------------------------------------------
-- Matching: a coordinator owns both sides of held records, so "same person"
-- means same owner AND same held contact.
-- ---------------------------------------------------------------------------
create or replace function public.refresh_matches_for_listing(p_listing_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_count integer := 0; r record;
begin
  for r in
    select nr.id as request_id
    from public.listings l
    join public.items i on i.id = l.item_id
    join public.need_requests nr on nr.category_id = i.category_id
    where l.id = p_listing_id and l.status = 'available'
      and nr.status in ('open', 'matched') and not (nr.requester_id = l.owner_id and nr.assisted_contact_id is not distinct from l.assisted_contact_id)
      and public.effective_pathway(i.category_id) <> 'REFERRAL_ONLY'
  loop
    insert into public.matches (listing_id, request_id, score, reasons)
    select p_listing_id, r.request_id, s.score, s.reasons from public._match_score(p_listing_id, r.request_id) s
    on conflict (listing_id, request_id) do nothing;
    if found then
      v_count := v_count + 1;
      update public.need_requests set status = 'matched' where id = r.request_id and status = 'open';
    end if;
  end loop;
  return v_count;
end $$;

create or replace function public.refresh_matches_for_request(p_request_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_count integer := 0; r record;
begin
  for r in
    select l.id as listing_id
    from public.need_requests nr
    join public.items i on i.category_id = nr.category_id
    join public.listings l on l.item_id = i.id
    where nr.id = p_request_id and nr.status in ('open', 'matched')
      and l.status = 'available' and not (l.owner_id = nr.requester_id and l.assisted_contact_id is not distinct from nr.assisted_contact_id)
      and public.effective_pathway(i.category_id) <> 'REFERRAL_ONLY'
  loop
    insert into public.matches (listing_id, request_id, score, reasons)
    select r.listing_id, p_request_id, s.score, s.reasons from public._match_score(r.listing_id, p_request_id) s
    on conflict (listing_id, request_id) do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;
  if v_count > 0 then
    update public.need_requests set status = 'matched' where id = p_request_id and status = 'open';
  end if;
  return v_count;
end $$;

-- ---------------------------------------------------------------------------
-- Impact: count both kinds of two-sided confirmed handovers, without double
-- counting. Test records never count. Staff can see the split.
-- ---------------------------------------------------------------------------
create or replace function public._completed_handovers()
returns table (listing_id uuid, recipient_key text, via_coordinator boolean)
language sql stable security definer set search_path = ''
as $$
  select e.listing_id, 'member:' || e.recipient_id, false
  from public.exchanges e
  join public.profiles d on d.id = e.donor_id join public.profiles r on r.id = e.recipient_id
  where e.status = 'completed' and e.donor_confirmed_at is not null and e.recipient_confirmed_at is not null
    and not d.is_test and not r.is_test
  union all
  select h.listing_id,
         coalesce('contact:' || rq.assisted_contact_id, 'member:' || rq.requester_id),
         true
  from public.coordinated_handovers h
  join public.listings l on l.id = h.listing_id
  join public.need_requests rq on rq.id = h.request_id
  left join public.assisted_contacts lc on lc.id = l.assisted_contact_id
  left join public.assisted_contacts rc on rc.id = rq.assisted_contact_id
  left join public.profiles lp on lp.id = l.owner_id and l.assisted_contact_id is null
  left join public.profiles rp on rp.id = rq.requester_id and rq.assisted_contact_id is null
  where h.status = 'completed' and h.donor_confirmed_at is not null and h.recipient_confirmed_at is not null
    and not coalesce(lc.is_test, lp.is_test, false) and not coalesce(rc.is_test, rp.is_test, false)
$$;

create or replace function public.get_public_impact()
returns table (community_members integer, items_shared integer, people_helped integer)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::integer from public.profiles p join auth.users u on u.id = p.id
      where not p.is_test and p.deleted_at is null
        and (u.phone_confirmed_at is not null or u.email_confirmed_at is not null)),
    (select count(distinct listing_id)::integer from public._completed_handovers()),
    (select count(distinct recipient_key)::integer from public._completed_handovers())
$$;

create or replace function public.get_admin_impact_split()
returns table (via_app integer, via_coordinator integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff() then raise exception 'forbidden'; end if;
  return query
    select count(*) filter (where not h.via_coordinator)::integer,
           count(*) filter (where h.via_coordinator)::integer
    from public._completed_handovers() h;
end $$;

revoke execute on function public._active_contact(uuid) from public, anon, authenticated;
revoke execute on function public._completed_handovers() from public, anon, authenticated;
revoke execute on function public.create_assisted_contact(text, text, text, smallint, public.app_language, public.consent_method, boolean, boolean) from public, anon;
revoke execute on function public.withdraw_assisted_contact(uuid) from public, anon;
revoke execute on function public.create_assisted_listing(uuid, smallint, text, text, public.item_condition, text, public.age_band[], boolean) from public, anon;
revoke execute on function public.create_assisted_request(uuid, smallint, text, text, public.request_for, public.age_band, public.request_urgency) from public, anon;
revoke execute on function public.plan_coordinated_handover(uuid, uuid, public.handover_place, date) from public, anon;
revoke execute on function public.confirm_coordinated_handover(uuid, text, public.confirmation_method, boolean) from public, anon;
revoke execute on function public.cancel_coordinated_handover(uuid, text) from public, anon;
revoke execute on function public.get_admin_impact_split() from public, anon;
grant execute on function public.get_public_impact() to anon, authenticated;
