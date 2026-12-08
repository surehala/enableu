-- =============================================================================
-- Decided 8 Dec 2026: when a held person withdraws consent, their name and
-- contact details are erased after 90 days. The rest of the record stays,
-- without anything that identifies them, so counts and the audit trail hold.
-- =============================================================================

alter table public.assisted_contacts add column details_erased_at timestamptz;

insert into public.app_settings (key, value, is_public, description) values
  ('withdrawn_record_retention_days', '90', true,
   'Days after a held person withdraws consent before their name and contact details are erased.')
on conflict (key) do nothing;

create or replace function public.erase_withdrawn_contacts()
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  -- Staff can trigger it; the scheduled job runs it as the database owner.
  if auth.uid() is not null and not public.is_staff() then raise exception 'forbidden'; end if;
  update public.assisted_contacts set
    display_name = 'Erased',
    phone_e164 = null,
    alt_contact_note = 'Details erased after consent was withdrawn',
    details_erased_at = now()
  where consent_withdrawn_at is not null
    and details_erased_at is null
    and consent_withdrawn_at < now() - make_interval(days => public.setting_int('withdrawn_record_retention_days', 90));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke execute on function public.erase_withdrawn_contacts() from public, anon;

-- Run daily where pg_cron is available (hosted Supabase: enable it under
-- Database > Extensions). The console overview also runs it as a fallback.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('erase-withdrawn-contacts', '30 20 * * *', 'select public.erase_withdrawn_contacts()');
  end if;
exception when others then
  raise notice 'pg_cron not scheduled (%). The console overview runs the erasure instead.', sqlerrm;
end $$;
