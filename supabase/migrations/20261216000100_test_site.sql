-- Test site (M2): what the closed test needs on top of the pilot tools.
--  1. Travel or courier costs a giver may ask for (policy draft-3): 0 to 500 rupees,
--     shown on the listing before anyone asks. Never a price for the item.
--  2. Private storage for listing photos. Members upload into their own folder;
--     photos become visible to everyone only once the listing is approved.
--  3. Approved listings publish their photos.
--  4. Contact sharing also returns an email, for test accounts that have no phone.
--  5. Uenable name in reference text, and the policy version for draft-3.

-- 1. Declared costs ------------------------------------------------------------
alter table public.listings
  add column cost_amount smallint not null default 0 check (cost_amount between 0 and 500),
  add column cost_note text check (char_length(cost_note) <= 200);

grant insert (cost_amount, cost_note) on public.listings to authenticated;
grant update (cost_amount, cost_note) on public.listings to authenticated;

-- The public card shows the declared cost. Recreate the view with the new columns
-- at the end (a view's existing columns can't be reordered in place).
create or replace view public.public_listing_cards with (security_barrier = true) as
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
    where ins.item_id = i.id and ins.outcome = 'pass') > 0 as reviewed,
  l.cost_amount,
  l.cost_note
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

-- 2. Photo storage ---------------------------------------------------------------
-- Private bucket. Photos are shrunk and stripped of location data on the phone
-- before upload; the server checks type and size again. 1 MB is a hard ceiling.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', false, 1048576, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 1048576,
  allowed_mime_types = array['image/jpeg', 'image/webp'];

-- Paths are <user id>/<item id>/<file>. A member may add files only to their
-- own folder, for an item they own that is still editable.
create policy item_photos_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.items i
      where i.id::text = (storage.foldername(name))[2]
        and i.owner_id = auth.uid()
        and public.item_is_editable(i.id)
    )
  );

-- Readable by the uploader, by staff, and by anyone once the photo is published.
-- The check runs as the definer, because visitors can't read item_media themselves.
create or replace function public.photo_is_public(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.item_media m where m.public_path = p_name) $$;
grant execute on function public.photo_is_public(text) to anon, authenticated;

create policy item_photos_read on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'item-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_staff()
      or public.photo_is_public(name)
    )
  );

create policy item_photos_delete_own on storage.objects for delete to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.items i
      where i.id::text = (storage.foldername(name))[2] and public.item_is_editable(i.id)
    )
  );

-- At most 5 photos per item.
create or replace function public._limit_item_photos()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.item_media where item_id = new.item_id) >= 5 then
    raise exception 'invalid_input: up to 5 photos per item';
  end if;
  return new;
end $$;
create trigger item_media_limit before insert on public.item_media
  for each row execute function public._limit_item_photos();

-- 3. Publish photos when a listing is approved, hide them if it is suspended
--    or withdrawn before handover.
create or replace function public._publish_listing_photos()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'available' and old.status is distinct from 'available' then
    update public.item_media set public_path = private_path
    where item_id = new.item_id and public_path is null;
  elsif new.status in ('suspended', 'withdrawn', 'rejected') then
    update public.item_media set public_path = null where item_id = new.item_id;
  end if;
  return new;
end $$;
create trigger listings_publish_photos after update of status on public.listings
  for each row execute function public._publish_listing_photos();

-- 4. Contact details after both people agree: phone, and email when there is one.
drop function if exists public.get_exchange_contact(uuid);
create function public.get_exchange_contact(p_exchange_id uuid)
returns table (display_name text, phone text, email text)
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
    select p.display_name, u.phone, u.email::text
    from public.profiles p join auth.users u on u.id = p.id
    where p.id = v_other;
end $$;
revoke all on function public.get_exchange_contact(uuid) from public, anon;
grant execute on function public.get_exchange_contact(uuid) to authenticated;

-- A member can see the first name of the other person in their own exchange
-- (never the phone or email; those come only from get_exchange_contact).
create or replace function public.exchange_party_name(p_exchange_id uuid)
returns text language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid := public._require_user(); v_ex public.exchanges%rowtype;
begin
  select * into v_ex from public.exchanges where id = p_exchange_id;
  if not found or (v_user not in (v_ex.donor_id, v_ex.recipient_id) and not public.is_staff()) then
    raise exception 'not_found';
  end if;
  return (select display_name from public.profiles
          where id = case when v_user = v_ex.donor_id then v_ex.recipient_id else v_ex.donor_id end);
end $$;
revoke all on function public.exchange_party_name(uuid) from public, anon;
grant execute on function public.exchange_party_name(uuid) to authenticated;

-- The giver sees who asked (first name and message), never their contact details.
create or replace function public.listing_interests(p_listing_id uuid)
returns table (interest_id uuid, display_name text, message text, status public.interest_status, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid := public._require_user();
begin
  if not exists (select 1 from public.listings where id = p_listing_id and (owner_id = v_user or public.is_staff())) then
    raise exception 'not_found';
  end if;
  return query
    select i.id, p.display_name, i.message, i.status, i.created_at
    from public.interests i join public.profiles p on p.id = i.requester_id
    where i.listing_id = p_listing_id
    order by i.created_at;
end $$;
revoke all on function public.listing_interests(uuid) from public, anon;
grant execute on function public.listing_interests(uuid) to authenticated;

-- 5. Name and policy version -----------------------------------------------------
update public.category_policies set safety_notes_en = replace(safety_notes_en, 'EnableU', 'Uenable')
where safety_notes_en like '%EnableU%';
update public.app_settings set description = replace(description, 'EnableU', 'Uenable')
where description like '%EnableU%';
update public.app_settings set value = '"2026-12-draft-3"' where key = 'policy_version';

-- 6. Coordinator: close a report -------------------------------------------------
-- 'restore'  : nothing wrong found. A listing hidden by the report goes back
--              on Find; a paused handover carries on from where it was.
-- 'remove'   : the report is upheld. The listing stays hidden (suspended) and a
--              paused handover is cancelled.
-- 'note'     : close the report without changing anything else.
create or replace function public.resolve_report(p_report_id uuid, p_action text, p_note text)
returns public.report_status language plpgsql security definer set search_path = ''
as $$
declare
  v_report public.reports%rowtype;
  v_ex public.exchanges%rowtype;
  v_status public.report_status;
begin
  if not public.is_staff() then raise exception 'forbidden'; end if;
  if p_action not in ('restore', 'remove', 'note') then raise exception 'invalid_input: unknown action'; end if;
  if p_action <> 'note' and coalesce(trim(p_note), '') = '' then raise exception 'invalid_input: a note is required'; end if;
  select * into v_report from public.reports where id = p_report_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_report.status in ('resolved', 'dismissed') then raise exception 'invalid_state'; end if;

  if v_report.target_type = 'listing' then
    if p_action = 'restore' then
      update public.listings set status = 'available'
      where id = v_report.target_id and status = 'suspended'
        and not exists (select 1 from public.reports r where r.target_id = v_report.target_id
                        and r.id <> p_report_id and r.status in ('open', 'investigating'));
    elsif p_action = 'remove' then
      update public.listings set status = 'suspended', review_note = p_note
      where id = v_report.target_id and status in ('available', 'reserved', 'suspended');
    end if;
  elsif v_report.target_type = 'exchange' then
    select * into v_ex from public.exchanges where id = v_report.target_id for update;
    if found and v_ex.status = 'incident_reported' then
      if p_action = 'restore' then
        update public.exchanges set status = case
            when v_ex.donor_confirmed_at is not null or v_ex.recipient_confirmed_at is not null then 'awaiting_confirmation'
            when v_ex.handover_planned_for is not null then 'handover_planned'
            when v_ex.donor_contact_consent and v_ex.recipient_contact_consent then 'contact_shared'
            else 'accepted' end::public.exchange_status
        where id = v_ex.id;
      elsif p_action = 'remove' then
        update public.exchanges set status = 'cancelled', closed_reason = p_note where id = v_ex.id;
        update public.interests set status = 'withdrawn' where id = v_ex.interest_id;
        update public.listings set status = 'suspended', review_note = p_note
        where id = v_ex.listing_id and status in ('available', 'reserved');
      end if;
    end if;
  end if;

  v_status := case when p_action = 'restore' then 'dismissed' else 'resolved' end;
  update public.reports set status = v_status, resolution_note = nullif(trim(p_note), ''),
    resolved_at = now(), assigned_to = auth.uid()
  where id = p_report_id;
  return v_status;
end $$;
revoke all on function public.resolve_report(uuid, text, text) from public, anon;
grant execute on function public.resolve_report(uuid, text, text) to authenticated;
