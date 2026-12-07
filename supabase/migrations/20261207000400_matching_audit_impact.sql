-- Deterministic matching, audit trail, impact counters, and function privileges.

-- ---------------------------------------------------------------------------
-- Matching: same category, open request, listing available, never REFERRAL_ONLY.
-- Score: same locality 3, same zone 2, elsewhere in Bengaluru 1, +1 if age band fits.
-- ---------------------------------------------------------------------------
create or replace function public._match_score(p_listing_id uuid, p_request_id uuid)
returns table (score smallint, reasons jsonb)
language sql stable security definer set search_path = ''
as $$
  select
    (case when l.locality_id = r.locality_id then 3
          when ll.zone = rl.zone then 2 else 1 end
     + case when r.age_band is not null and r.age_band = any(i.suits_age_bands) then 1 else 0 end)::smallint,
    jsonb_build_object(
      'same_category', true,
      'distance', case when l.locality_id = r.locality_id then 'same_locality'
                       when ll.zone = rl.zone then 'same_zone' else 'bengaluru' end,
      'age_band_fits', r.age_band is not null and r.age_band = any(i.suits_age_bands)
    )
  from public.listings l
  join public.items i on i.id = l.item_id
  join public.localities ll on ll.id = l.locality_id
  join public.need_requests r on r.id = p_request_id
  join public.localities rl on rl.id = r.locality_id
  where l.id = p_listing_id
$$;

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
      and nr.status in ('open', 'matched') and nr.requester_id <> l.owner_id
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
      and l.status = 'available' and l.owner_id <> nr.requester_id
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

create or replace function public._on_request_created()
returns trigger language plpgsql security definer set search_path = ''
as $$ begin perform public.refresh_matches_for_request(new.id); return null; end $$;

create trigger need_requests_match after insert on public.need_requests
  for each row execute function public._on_request_created();

-- ---------------------------------------------------------------------------
-- Audit trail: status and permission changes, never personal contact data.
-- ---------------------------------------------------------------------------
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
    select jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value))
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

do $$
declare t text;
begin
  foreach t in array array[
    'listings','exchanges','interests','organizations','category_policies',
    'staff_roles','reports','feature_flags','app_settings','inspections','need_requests'
  ] loop
    execute format('create trigger %I after insert or update or delete on public.%I
                    for each row execute function public._audit()', t || '_audit', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Impact: derived only from real, two-sided confirmed handovers.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_impact()
returns table (community_members integer, items_shared integer, people_helped integer)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::integer from public.profiles p join auth.users u on u.id = p.id
      where not p.is_test and p.deleted_at is null
        and (u.phone_confirmed_at is not null or u.email_confirmed_at is not null)),
    (select count(distinct e.listing_id)::integer from public.exchanges e
      join public.profiles d on d.id = e.donor_id join public.profiles r on r.id = e.recipient_id
      where e.status = 'completed' and e.donor_confirmed_at is not null and e.recipient_confirmed_at is not null
        and not d.is_test and not r.is_test),
    (select count(distinct e.recipient_id)::integer from public.exchanges e
      join public.profiles d on d.id = e.donor_id join public.profiles r on r.id = e.recipient_id
      where e.status = 'completed' and e.donor_confirmed_at is not null and e.recipient_confirmed_at is not null
        and not d.is_test and not r.is_test)
$$;

create or replace function public.snapshot_impact()
returns void language sql security definer set search_path = ''
as $$
  insert into public.impact_snapshots (snapshot_date, community_members, items_shared, people_helped)
  select current_date, community_members, items_shared, people_helped from public.get_public_impact()
  on conflict (snapshot_date) do update set
    community_members = excluded.community_members,
    items_shared = excluded.items_shared,
    people_helped = excluded.people_helped,
    computed_at = now()
$$;

-- Public demand signal without exposing anyone: counts per category and zone,
-- shown only when at least 3 people are looking (small groups are hidden).
create or replace function public.get_public_request_counts()
returns table (category_slug text, zone public.zone, open_requests integer)
language sql stable security definer set search_path = ''
as $$
  select c.slug, loc.zone, count(*)::integer
  from public.need_requests r
  join public.categories c on c.id = r.category_id
  join public.localities loc on loc.id = r.locality_id
  join public.profiles p on p.id = r.requester_id
  where r.status in ('open', 'matched') and not p.is_test and p.deleted_at is null
  group by c.slug, loc.zone
  having count(*) >= 3
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: nothing is callable anonymously unless listed here.
-- ---------------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;

-- Internal helpers are not callable from the client at all.
revoke execute on function public._require_user() from authenticated;
revoke execute on function public._notify(uuid, text, jsonb) from authenticated;
revoke execute on function public._match_score(uuid, uuid) from authenticated;
revoke execute on function public._on_request_created() from authenticated;
revoke execute on function public._audit() from authenticated;
revoke execute on function public.snapshot_impact() from authenticated;
revoke execute on function public.refresh_matches_for_listing(uuid) from authenticated;
revoke execute on function public.refresh_matches_for_request(uuid) from authenticated;

-- Public, read-only or rate-limited entry points.
grant execute on function public.get_public_impact() to anon;
grant execute on function public.get_public_request_counts() to anon;
grant execute on function public.submit_partner_inquiry(public.inquiry_kind, text, text, text, text, text) to anon;
-- Used inside the public view and RLS policies.
grant execute on function public.effective_pathway(smallint) to anon;
grant execute on function public.is_staff(public.staff_role) to anon;
grant execute on function public.flag_enabled(text) to anon;
