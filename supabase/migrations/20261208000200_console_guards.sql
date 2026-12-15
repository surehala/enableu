-- =============================================================================
-- Guards and read models for the coordinator console.
-- =============================================================================

-- Some switches must never be turned on from the console. Payments, resale, AI
-- and WhatsApp are outside the donation-only MVP, and public launch needs the
-- legal, safety, privacy and accessibility gates signed off first. Turning any
-- of them on requires a reviewed database migration, not a click.
-- Runs as the caller (not security definer) so current_user tells client roles apart from migrations.
create or replace function public._guard_locked_flags()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.enabled and new.key in ('payments', 'resale', 'ai_listing_assist', 'whatsapp_messaging', 'public_launch')
     and current_user in ('authenticated', 'anon') then
    raise exception 'locked_flag: % can only be enabled by a reviewed migration', new.key;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  return new;
end $$;
create trigger feature_flags_guard before insert or update on public.feature_flags
  for each row execute function public._guard_locked_flags();

-- The same idea for pathways: REVIEW_REQUIRED and REFERRAL_ONLY can be made
-- stricter at any time, but loosening a category to DIRECT needs a named
-- advisor's sign-off recorded on the policy.
-- Runs as the caller (not security definer) so current_user tells client roles apart from migrations.
create or replace function public._guard_pathway_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.pathway = 'DIRECT' and (tg_op = 'INSERT' or old.pathway <> 'DIRECT')
     and current_user in ('authenticated', 'anon')
     and coalesce(trim(new.signed_off_by), '') = '' then
    raise exception 'signoff_required: name the advisor who approved making this category DIRECT';
  end if;
  if tg_op = 'UPDATE' and new.pathway is distinct from old.pathway and new.pathway = 'DIRECT' then
    new.signed_off_at := now();
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  return new;
end $$;
create trigger category_policies_guard before insert or update on public.category_policies
  for each row execute function public._guard_pathway_change();

-- One call for the dashboard, so a one-person team sees everything at a glance.
create or replace function public.get_admin_dashboard()
returns table (
  listings_waiting integer,
  listings_overdue integer,
  oldest_waiting_hours integer,
  open_requests integer,
  open_requests_no_match integer,
  active_exchanges integer,
  coordinator_requested integer,
  planned_coordinated integer,
  open_reports integer,
  submissions_this_week integer,
  weekly_cap integer,
  minutes_this_week integer
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare v_promise integer := public.setting_int('review_promise_hours', 72);
begin
  if not public.is_staff() then raise exception 'forbidden'; end if;
  return query select
    (select count(*)::integer from public.listings where status = 'submitted'),
    (select count(*)::integer from public.listings where status = 'submitted'
       and submitted_at < now() - make_interval(hours => v_promise)),
    (select coalesce(extract(epoch from now() - min(submitted_at))::integer / 3600, 0)
       from public.listings where status = 'submitted'),
    (select count(*)::integer from public.need_requests where status = 'open'),
    (select count(*)::integer from public.need_requests r where r.status = 'open'
       and not exists (select 1 from public.matches m where m.request_id = r.id and m.status = 'suggested')),
    (select count(*)::integer from public.exchanges
       where status in ('accepted', 'contact_shared', 'handover_planned', 'awaiting_confirmation')),
    (select count(*)::integer from public.exchanges where coordinator_requested
       and status in ('accepted', 'contact_shared', 'handover_planned', 'awaiting_confirmation')),
    (select count(*)::integer from public.coordinated_handovers where status = 'planned'),
    (select count(*)::integer from public.reports where status in ('open', 'investigating')),
    (select count(*)::integer from public.listings where submitted_at > now() - interval '7 days'),
    public.setting_int('weekly_listing_cap', 15),
    (select coalesce(sum(minutes), 0)::integer from public.admin_time_logs
       where logged_at > date_trunc('week', now()));
end $$;

revoke execute on function public._guard_locked_flags() from public, anon, authenticated;
revoke execute on function public._guard_pathway_change() from public, anon, authenticated;
revoke execute on function public.get_admin_dashboard() from public, anon;
