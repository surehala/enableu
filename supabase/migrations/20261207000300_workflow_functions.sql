-- Workflow functions. Every status change happens here, server-side, with
-- explicit checks on who is acting. All are SECURITY DEFINER with an empty
-- search_path, and raise errors with stable codes the app can translate.
--
-- Error codes (in the message): not_signed_in, forbidden, not_found,
-- invalid_state, pathway_blocked, review_pathway_disabled, review_required,
-- rate_limited, weekly_cap_reached, invalid_input.

create or replace function public._require_user()
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  return v;
end $$;

create or replace function public._notify(p_user uuid, p_kind text, p_payload jsonb)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, kind, payload, is_transactional)
  values (p_user, p_kind, p_payload, true)
$$;

-- ---------------------------------------------------------------------------
-- Onboarding and consent
-- ---------------------------------------------------------------------------
create or replace function public.complete_profile(
  p_display_name text,
  p_language public.app_language,
  p_locality_id smallint,
  p_participation public.participation_role[],
  p_policy_version text,
  p_community_updates boolean default false
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user();
begin
  if char_length(coalesce(trim(p_display_name), '')) = 0 then
    raise exception 'invalid_input';
  end if;
  insert into public.profiles (id, display_name, preferred_language, locality_id, participation)
  values (v_user, trim(p_display_name), p_language, p_locality_id, coalesce(p_participation, '{}'))
  on conflict (id) do update set
    display_name = excluded.display_name,
    preferred_language = excluded.preferred_language,
    locality_id = excluded.locality_id,
    participation = excluded.participation;

  insert into public.consents (user_id, consent_type, granted, policy_version) values
    (v_user, 'terms', true, p_policy_version),
    (v_user, 'privacy', true, p_policy_version),
    (v_user, 'transactional_notices', true, p_policy_version),
    -- Optional updates are a separate, explicit choice and default to off.
    (v_user, 'community_updates', coalesce(p_community_updates, false), p_policy_version);
end $$;

create or replace function public.current_consents(p_user uuid default null)
returns table (consent_type public.consent_type, granted boolean, policy_version text, decided_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select distinct on (c.consent_type) c.consent_type, c.granted, c.policy_version, c.created_at
  from public.consents c
  where c.user_id = coalesce(p_user, auth.uid())
    and (coalesce(p_user, auth.uid()) = auth.uid() or public.is_staff())
  order by c.consent_type, c.created_at desc
$$;

create or replace function public.request_account_deletion()
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user();
begin
  if exists (
    select 1 from public.exchanges e
    where (e.donor_id = v_user or e.recipient_id = v_user)
      and e.status in ('accepted','contact_shared','handover_planned','awaiting_confirmation','incident_reported')
  ) then
    raise exception 'invalid_state: finish or cancel open exchanges first';
  end if;
  update public.profiles set deletion_requested_at = now() where id = v_user;
  update public.listings set status = 'withdrawn' where owner_id = v_user and status in ('draft','submitted','available');
  update public.need_requests set status = 'withdrawn' where requester_id = v_user and status in ('open','matched');
end $$;

-- ---------------------------------------------------------------------------
-- Staff administration
-- ---------------------------------------------------------------------------
create or replace function public.grant_staff_role(p_user uuid, p_role public.staff_role)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.staff_roles (user_id, role, granted_by)
  values (p_user, p_role, auth.uid())
  on conflict (user_id, role) do update set revoked_at = null, granted_by = auth.uid(), granted_at = now();
end $$;

create or replace function public.revoke_staff_role(p_user uuid, p_role public.staff_role)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() and p_role = 'admin' then
    raise exception 'invalid_state: an admin cannot remove their own admin role';
  end if;
  update public.staff_roles set revoked_at = now() where user_id = p_user and role = p_role;
end $$;

-- ---------------------------------------------------------------------------
-- Listings
-- ---------------------------------------------------------------------------
create or replace function public.submit_listing(p_listing_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_listing public.listings%rowtype;
  v_item public.items%rowtype;
  v_week_count integer;
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found or v_listing.owner_id <> v_user then raise exception 'not_found'; end if;
  if v_listing.status not in ('draft', 'rejected') then raise exception 'invalid_state'; end if;

  select * into v_item from public.items where id = v_listing.item_id;
  if v_item.ownership_declared_at is null then
    raise exception 'invalid_input: ownership declaration is required';
  end if;

  -- Protects a one-person admin team: cap new submissions per week.
  select count(*) into v_week_count from public.listings
  where submitted_at > now() - interval '7 days';
  if v_week_count >= public.setting_int('weekly_listing_cap', 15) then
    raise exception 'weekly_cap_reached';
  end if;

  update public.listings set status = 'submitted', submitted_at = now(), review_note = null
  where id = p_listing_id;
end $$;

-- Decision: 'approve' | 'reject' | 'refer'. REFERRAL_ONLY items can never be approved here.
create or replace function public.review_listing(p_listing_id uuid, p_decision text, p_note text default null)
returns public.listing_status
language plpgsql security definer set search_path = ''
as $$
declare
  v_listing public.listings%rowtype;
  v_pathway public.exchange_pathway;
  v_new public.listing_status;
begin
  if not public.is_staff('reviewer') then raise exception 'forbidden'; end if;
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_listing.status <> 'submitted' then raise exception 'invalid_state'; end if;

  select public.effective_pathway(i.category_id) into v_pathway
  from public.items i where i.id = v_listing.item_id;

  if p_decision = 'approve' then
    if v_pathway = 'REFERRAL_ONLY' then raise exception 'pathway_blocked'; end if;
    v_new := 'available';
  elsif p_decision in ('reject', 'refer') then
    if coalesce(trim(p_note), '') = '' then raise exception 'invalid_input: a reason is required'; end if;
    v_new := 'rejected';
  else
    raise exception 'invalid_input';
  end if;

  update public.listings set
    status = v_new,
    reviewed_by = auth.uid(),
    reviewed_at = now(),
    review_note = p_note,
    published_at = case when v_new = 'available' then now() else published_at end,
    slug = case when v_new = 'available' and slug is null
                then left(regexp_replace(lower((select title from public.items where id = v_listing.item_id)), '[^a-z0-9]+', '-', 'g'), 60)
                     || '-' || left(replace(p_listing_id::text, '-', ''), 8)
                else slug end
  where id = p_listing_id;

  insert into public.verification_events (user_id, verification_type, outcome, method_note, performed_by)
  values (v_listing.owner_id, 'item_review', case when v_new = 'available' then 'passed' else 'failed' end,
          'Listing information reviewed (not a professional inspection)', auth.uid());

  perform public._notify(v_listing.owner_id, 'listing_reviewed',
    jsonb_build_object('listing_id', p_listing_id, 'outcome', p_decision));

  if v_new = 'available' then
    perform public.refresh_matches_for_listing(p_listing_id);
  end if;
  return v_new;
end $$;

create or replace function public.withdraw_listing(p_listing_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_listing public.listings%rowtype;
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found or v_listing.owner_id <> v_user then raise exception 'not_found'; end if;
  if v_listing.status not in ('draft', 'submitted', 'available', 'rejected') then raise exception 'invalid_state'; end if;
  update public.listings set status = 'withdrawn' where id = p_listing_id;
  update public.interests set status = 'expired', responded_at = now()
  where listing_id = p_listing_id and status = 'pending';
end $$;

create or replace function public.suspend_listing(p_listing_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff() then raise exception 'forbidden'; end if;
  update public.listings set status = 'suspended', review_note = p_reason where id = p_listing_id;
  if not found then raise exception 'not_found'; end if;
end $$;

create or replace function public.record_inspection(
  p_item_id uuid, p_kind public.inspection_kind, p_outcome public.inspection_outcome, p_notes text
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_staff('reviewer') then raise exception 'forbidden'; end if;
  insert into public.inspections (item_id, kind, outcome, inspector_id, notes)
  values (p_item_id, p_kind, p_outcome, auth.uid(), p_notes) returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Needs
-- ---------------------------------------------------------------------------
create or replace function public.withdraw_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user();
begin
  update public.need_requests set status = 'withdrawn'
  where id = p_request_id and requester_id = v_user and status in ('open', 'matched');
  if not found then raise exception 'not_found'; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Interest, reservation and handover
-- ---------------------------------------------------------------------------
create or replace function public.express_interest(p_listing_id uuid, p_request_id uuid default null, p_message text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_listing public.listings%rowtype;
  v_pending integer;
  v_id uuid;
begin
  select * into v_listing from public.listings where id = p_listing_id;
  if not found or v_listing.status not in ('available', 'reserved') then raise exception 'not_found'; end if;
  if v_listing.owner_id = v_user then raise exception 'invalid_state: this is your own listing'; end if;
  if public.effective_pathway((select category_id from public.items where id = v_listing.item_id)) = 'REFERRAL_ONLY' then
    raise exception 'pathway_blocked';
  end if;

  select count(*) into v_pending from public.interests where requester_id = v_user and status = 'pending';
  if v_pending >= public.setting_int('max_pending_interests', 5) then raise exception 'rate_limited'; end if;

  if p_request_id is not null and not exists (
    select 1 from public.need_requests where id = p_request_id and requester_id = v_user
  ) then raise exception 'not_found'; end if;

  insert into public.interests (listing_id, requester_id, request_id, message)
  values (p_listing_id, v_user, p_request_id, nullif(trim(p_message), ''))
  returning id into v_id;

  perform public._notify(v_listing.owner_id, 'interest_received', jsonb_build_object('listing_id', p_listing_id));
  return v_id;
exception when unique_violation then
  raise exception 'invalid_state: you have already expressed interest';
end $$;

-- The donor accepts one person. Locks the listing row so two acceptances
-- can never both succeed; the partial unique index is the second guard.
create or replace function public.respond_to_interest(p_interest_id uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_interest public.interests%rowtype;
  v_listing public.listings%rowtype;
  v_pathway public.exchange_pathway;
  v_exchange uuid;
begin
  select * into v_interest from public.interests where id = p_interest_id;
  if not found then raise exception 'not_found'; end if;

  select * into v_listing from public.listings where id = v_interest.listing_id for update;
  if v_listing.owner_id <> v_user then raise exception 'not_found'; end if;
  if v_interest.status <> 'pending' then raise exception 'invalid_state'; end if;

  if not p_accept then
    update public.interests set status = 'declined', responded_at = now() where id = p_interest_id;
    perform public._notify(v_interest.requester_id, 'interest_declined', jsonb_build_object('listing_id', v_listing.id));
    return null;
  end if;

  if v_listing.status <> 'available' then raise exception 'invalid_state: already reserved'; end if;

  select public.effective_pathway(i.category_id) into v_pathway from public.items i where i.id = v_listing.item_id;
  if v_pathway = 'REFERRAL_ONLY' then raise exception 'pathway_blocked'; end if;
  if v_pathway = 'REVIEW_REQUIRED' and not public.flag_enabled('review_pathway_transfers') then
    raise exception 'review_pathway_disabled';
  end if;

  update public.interests set status = 'accepted', responded_at = now() where id = p_interest_id;
  update public.listings set status = 'reserved' where id = v_listing.id;
  insert into public.exchanges (listing_id, interest_id, donor_id, recipient_id)
  values (v_listing.id, p_interest_id, v_listing.owner_id, v_interest.requester_id)
  returning id into v_exchange;

  perform public._notify(v_interest.requester_id, 'interest_accepted',
    jsonb_build_object('listing_id', v_listing.id, 'exchange_id', v_exchange));
  return v_exchange;
end $$;

-- Each side agrees to share contact details, or asks a coordinator instead.
create or replace function public.agree_to_contact(p_exchange_id uuid, p_via_coordinator boolean default false)
returns public.exchange_status language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_ex public.exchanges%rowtype;
begin
  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found or v_user not in (v_ex.donor_id, v_ex.recipient_id) then raise exception 'not_found'; end if;
  if v_ex.status not in ('accepted', 'contact_shared') then raise exception 'invalid_state'; end if;

  if p_via_coordinator then
    update public.exchanges set coordinator_requested = true where id = p_exchange_id;
    return v_ex.status;
  end if;

  if v_user = v_ex.donor_id then
    update public.exchanges set donor_contact_consent = true where id = p_exchange_id returning * into v_ex;
  else
    update public.exchanges set recipient_contact_consent = true where id = p_exchange_id returning * into v_ex;
  end if;

  if v_ex.donor_contact_consent and v_ex.recipient_contact_consent and v_ex.status = 'accepted' then
    update public.exchanges set status = 'contact_shared' where id = p_exchange_id returning * into v_ex;
  end if;
  return v_ex.status;
end $$;

-- Returns the other person's name and phone only after BOTH have agreed.
create or replace function public.get_exchange_contact(p_exchange_id uuid)
returns table (display_name text, phone text)
language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_ex public.exchanges%rowtype; v_other uuid;
begin
  select * into v_ex from public.exchanges where id = p_exchange_id;
  if not found or v_user not in (v_ex.donor_id, v_ex.recipient_id) then raise exception 'not_found'; end if;
  if not (v_ex.donor_contact_consent and v_ex.recipient_contact_consent)
     or v_ex.status not in ('contact_shared', 'handover_planned', 'awaiting_confirmation') then
    raise exception 'forbidden';
  end if;
  v_other := case when v_user = v_ex.donor_id then v_ex.recipient_id else v_ex.donor_id end;
  return query
    select p.display_name, u.phone
    from public.profiles p join auth.users u on u.id = p.id
    where p.id = v_other;
end $$;

create or replace function public.plan_handover(p_exchange_id uuid, p_place public.handover_place, p_date date)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_ex public.exchanges%rowtype;
begin
  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found or v_user not in (v_ex.donor_id, v_ex.recipient_id) then raise exception 'not_found'; end if;
  if v_ex.status not in ('contact_shared', 'handover_planned') and not (v_ex.status = 'accepted' and v_ex.coordinator_requested) then
    raise exception 'invalid_state';
  end if;
  if p_date < current_date then raise exception 'invalid_input: date is in the past'; end if;
  update public.exchanges set status = 'handover_planned', handover_place = p_place, handover_planned_for = p_date
  where id = p_exchange_id;
end $$;

-- Each side confirms separately, after ticking the safety checklist.
-- Completes only when both have confirmed, and only if any required review passed.
create or replace function public.confirm_handover(p_exchange_id uuid, p_checklist_done boolean)
returns public.exchange_status language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_ex public.exchanges%rowtype;
  v_item_id uuid;
  v_pathway public.exchange_pathway;
begin
  if not coalesce(p_checklist_done, false) then raise exception 'invalid_input: checklist must be completed'; end if;
  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found or v_user not in (v_ex.donor_id, v_ex.recipient_id) then raise exception 'not_found'; end if;
  if v_ex.status not in ('handover_planned', 'awaiting_confirmation') then raise exception 'invalid_state'; end if;

  select l.item_id, public.effective_pathway(i.category_id) into v_item_id, v_pathway
  from public.listings l join public.items i on i.id = l.item_id where l.id = v_ex.listing_id;
  if v_pathway = 'REVIEW_REQUIRED' and not exists (
    select 1 from public.inspections where item_id = v_item_id and outcome = 'pass'
  ) then
    raise exception 'review_required';
  end if;

  if v_user = v_ex.donor_id then
    update public.exchanges set donor_confirmed_at = coalesce(donor_confirmed_at, now()), donor_checklist_done = true,
      status = 'awaiting_confirmation' where id = p_exchange_id returning * into v_ex;
  else
    update public.exchanges set recipient_confirmed_at = coalesce(recipient_confirmed_at, now()), recipient_checklist_done = true,
      status = 'awaiting_confirmation' where id = p_exchange_id returning * into v_ex;
  end if;

  if v_ex.donor_confirmed_at is not null and v_ex.recipient_confirmed_at is not null then
    update public.exchanges set status = 'completed', completed_at = now() where id = p_exchange_id returning * into v_ex;
    update public.listings set status = 'handed_over' where id = v_ex.listing_id;
    update public.need_requests r set status = 'fulfilled'
      from public.interests i where i.id = v_ex.interest_id and r.id = i.request_id;
    update public.interests set status = 'expired', responded_at = now()
      where listing_id = v_ex.listing_id and status = 'pending';
    perform public._notify(v_ex.donor_id, 'handover_completed', jsonb_build_object('exchange_id', p_exchange_id));
    perform public._notify(v_ex.recipient_id, 'handover_completed', jsonb_build_object('exchange_id', p_exchange_id));
  end if;
  return v_ex.status;
end $$;

-- p_outcome: 'cancelled' or 'no_show'. The item becomes available again.
create or replace function public.cancel_exchange(p_exchange_id uuid, p_outcome public.exchange_status, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_ex public.exchanges%rowtype;
begin
  if p_outcome not in ('cancelled', 'no_show') then raise exception 'invalid_input'; end if;
  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found or (v_user not in (v_ex.donor_id, v_ex.recipient_id) and not public.is_staff()) then
    raise exception 'not_found';
  end if;
  if v_ex.status in ('completed', 'cancelled', 'no_show') then raise exception 'invalid_state'; end if;

  update public.exchanges set status = p_outcome, closed_reason = p_reason where id = p_exchange_id;
  update public.interests set status = 'withdrawn' where id = v_ex.interest_id;
  update public.listings set status = 'available' where id = v_ex.listing_id and status = 'reserved';
  perform public._notify(case when v_user = v_ex.donor_id then v_ex.recipient_id else v_ex.donor_id end,
    'exchange_cancelled', jsonb_build_object('exchange_id', p_exchange_id));
end $$;

-- ---------------------------------------------------------------------------
-- Reports and incidents
-- ---------------------------------------------------------------------------
create or replace function public.submit_report(
  p_target_type public.report_target, p_target_id uuid, p_reason public.report_reason, p_details text
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_id uuid; v_recent integer;
begin
  select count(*) into v_recent from public.reports where reporter_id = v_user and created_at > now() - interval '1 day';
  if v_recent >= 10 then raise exception 'rate_limited'; end if;

  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values (v_user, p_target_type, p_target_id, p_reason, p_details) returning id into v_id;

  -- A report on an exchange the reporter is part of pauses it.
  if p_target_type = 'exchange' then
    update public.exchanges set status = 'incident_reported'
    where id = p_target_id and v_user in (donor_id, recipient_id)
      and status in ('accepted','contact_shared','handover_planned','awaiting_confirmation');
  end if;
  -- Safety reports hide a listing until an admin reviews it.
  if p_target_type = 'listing' and p_reason in ('unsafe_item', 'asked_for_payment') then
    update public.listings set status = 'suspended' where id = p_target_id and status in ('available', 'reserved');
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Organizations and partner inquiries
-- ---------------------------------------------------------------------------
create or replace function public.register_organization(
  p_name text, p_type public.org_type, p_website text, p_description text, p_locality_id smallint
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_id uuid;
begin
  insert into public.organizations (name, org_type, website, description, locality_id, created_by)
  values (trim(p_name), p_type, p_website, p_description, p_locality_id, v_user) returning id into v_id;
  insert into public.organization_members (organization_id, user_id, role) values (v_id, v_user, 'owner');
  return v_id;
end $$;

create or replace function public.review_organization(p_org_id uuid, p_status public.org_status, p_note text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status = 'pending' then raise exception 'invalid_input'; end if;
  update public.organizations set status = p_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
  where id = p_org_id;
  if not found then raise exception 'not_found'; end if;
  insert into public.verification_events (organization_id, verification_type, outcome, method_note, performed_by)
  values (p_org_id, 'organization_review', case when p_status = 'approved' then 'passed' else 'failed' end, p_note, auth.uid());
end $$;

-- Callable without an account (CSR teams may not sign up). Basic abuse limits.
create or replace function public.submit_partner_inquiry(
  p_kind public.inquiry_kind, p_org_name text, p_contact_name text, p_email text, p_phone text, p_message text
) returns void language plpgsql security definer set search_path = ''
as $$
declare v_recent integer;
begin
  select count(*) into v_recent from public.partner_inquiries
  where lower(contact_email) = lower(trim(p_email)) and created_at > now() - interval '1 day';
  if v_recent >= 3 then raise exception 'rate_limited'; end if;
  insert into public.partner_inquiries (kind, organization_name, contact_name, contact_email, contact_phone, message, submitted_by)
  values (p_kind, trim(p_org_name), trim(p_contact_name), trim(p_email), nullif(trim(p_phone), ''), trim(p_message), auth.uid());
end $$;
