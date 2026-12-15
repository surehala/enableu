-- =============================================================================
-- LOCAL DEVELOPMENT FIXTURES ONLY. Never run against a real project.
-- Every person here is fictional and marked is_test, so nothing counts in
-- public numbers. Names start with "Test" so they are obvious on screen.
-- Sign in with the test numbers below and code 123456 (see config.jsonc).
--   +91 90000 00009  Test Coordinator (admin)
--   +91 90000 00004  Test Giver Meena
--   +91 90000 00005  Test Seeker Arjun
-- =============================================================================

do $$
declare
  v_coord uuid := '00000000-0000-4000-a000-000000000009';
  v_giver uuid := '00000000-0000-4000-a000-000000000004';
  v_seeker uuid := '00000000-0000-4000-a000-000000000005';
  v_held_giver uuid; v_held_seeker uuid;
  v_item uuid; v_listing uuid; v_req uuid;
  loc_jaya smallint := (select id from public.localities where slug = 'jayanagar');
  loc_bsk smallint := (select id from public.localities where slug = 'basavanagudi');
  loc_hsr smallint := (select id from public.localities where slug = 'hsr-layout');
  cat smallint;
begin
  if loc_hsr is null then loc_hsr := (select id from public.localities order by id limit 1 offset 5); end if;

  -- Auth's own columns must be empty strings, not null, or sign-in fails.
  insert into auth.users (id, instance_id, aud, role, phone, phone_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change_token_new,
    email_change, phone_change, phone_change_token, email_change_token_current, reauthentication_token)
  select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', phone, now(), now(), now(),
    '{"provider":"phone","providers":["phone"]}', '{}', '', '', '', '', '', '', '', ''
  from (values (v_coord, '919000000009'), (v_giver, '919000000004'), (v_seeker, '919000000005')) u(id, phone);
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select id::text, id, jsonb_build_object('sub', id::text, 'phone', phone), 'phone', now(), now(), now()
  from (values (v_coord, '919000000009'), (v_giver, '919000000004'), (v_seeker, '919000000005')) u(id, phone);

  insert into public.profiles (id, display_name, preferred_language, locality_id, participation, is_test) values
    (v_coord, 'Test Coordinator', 'en', loc_jaya, '{volunteer}', true),
    (v_giver, 'Test Giver Meena', 'kn', loc_jaya, '{giver}', true),
    (v_seeker, 'Test Seeker Arjun', 'en', loc_bsk, '{caregiver}', true);
  insert into public.consents (user_id, consent_type, granted, policy_version)
  select u, t::public.consent_type, t <> 'community_updates', '2026-12-draft-2'
  from unnest(array[v_coord, v_giver, v_seeker]) u, unnest(array['terms','privacy','transactional_notices','community_updates']) t;
  insert into public.staff_roles (user_id, role) values (v_coord, 'admin');

  -- Held records taken by the coordinator.
  insert into public.assisted_contacts (display_name, phone_e164, locality_id, preferred_language, consent_method,
    policy_version, consent_recorded_by, is_test)
  values ('Test Held Giver Lakshmi', '+919000000101', loc_jaya, 'kn', 'phone_call', '2026-12-draft-2', v_coord, true)
  returning id into v_held_giver;
  insert into public.assisted_contacts (display_name, alt_contact_note, locality_id, preferred_language, consent_method,
    policy_version, consent_recorded_by, is_test)
  values ('Test Held Seeker Ravi', 'Call via daughter, weekdays after 6 pm', loc_bsk, 'en', 'in_person', '2026-12-draft-2', v_coord, true)
  returning id into v_held_seeker;

  -- Listings waiting for review: one of each pathway, of different ages.
  cat := (select id from public.categories where slug = 'walking-aids');
  insert into public.items (owner_id, category_id, title, description, condition, suits_age_bands, ownership_declared_at)
  values (v_giver, cat, 'Folding walking frame', 'Adjustable height, rubber tips replaced last year.', 'good', '{60_plus}', now()) returning id into v_item;
  insert into public.listings (item_id, owner_id, locality_id, status, submitted_at) values (v_item, v_giver, loc_jaya, 'submitted', now() - interval '20 hours');

  cat := (select id from public.categories where slug = 'wheelchairs');
  insert into public.items (owner_id, category_id, title, description, condition, defects, suits_age_bands, ownership_declared_at)
  values (v_giver, cat, 'Child wheelchair, 14 inch seat', 'Outgrown. Folds flat.', 'fair', 'Left brake is stiff.', '{6_12}', now()) returning id into v_item;
  insert into public.listings (item_id, owner_id, locality_id, status, submitted_at) values (v_item, v_giver, loc_jaya, 'submitted', now() - interval '60 hours');

  cat := (select id from public.categories where slug = 'hearing-aids');
  insert into public.items (owner_id, category_id, title, condition, ownership_declared_at)
  values (v_coord, cat, 'Behind-the-ear hearing aid', 'good', now()) returning id into v_item;
  insert into public.listings (item_id, owner_id, locality_id, status, submitted_at, assisted_contact_id)
  values (v_item, v_coord, loc_jaya, 'submitted', now() - interval '80 hours', v_held_giver);

  -- An approved item from a held giver, and requests that match it.
  cat := (select id from public.categories where slug = 'daily-living');
  insert into public.items (owner_id, category_id, title, description, condition, suits_age_bands, ownership_declared_at)
  values (v_coord, cat, 'Shower chair with backrest', 'Height adjustable. Cleaned.', 'like_new', '{60_plus,18_59}', now()) returning id into v_item;
  insert into public.listings (item_id, owner_id, locality_id, status, submitted_at, reviewed_by, reviewed_at, published_at, slug, assisted_contact_id)
  values (v_item, v_coord, loc_jaya, 'available', now() - interval '3 days', v_coord, now() - interval '2 days', now() - interval '2 days',
          'shower-chair-with-backrest-test0001', v_held_giver)
  returning id into v_listing;

  insert into public.need_requests (requester_id, category_id, title, details, requested_for, age_band, locality_id, urgency, assisted_contact_id)
  values (v_coord, cat, 'Shower chair for my father', 'Bathroom is narrow, needs to fit 45 cm.', 'parent', '60_plus', loc_bsk, 'within_a_month', v_held_seeker);
  insert into public.need_requests (requester_id, category_id, title, details, requested_for, age_band, locality_id, urgency)
  values (v_seeker, (select id from public.categories where slug = 'wheelchairs'), 'Wheelchair for my son', 'Light enough to lift into an auto.', 'child', '6_12', loc_bsk, 'urgent');
  insert into public.need_requests (requester_id, category_id, title, requested_for, age_band, locality_id)
  values (v_seeker, (select id from public.categories where slug = 'communication-aac'), 'Picture communication board', 'child', '6_12', loc_bsk);

  insert into public.admin_time_logs (staff_id, minutes, context_type, note, logged_at) values
    (v_coord, 45, 'listing_review', 'Weekly review', now() - interval '2 days'),
    (v_coord, 30, 'coordination', 'Calls with held givers', now() - interval '1 day'),
    (v_coord, 20, 'other', 'Partner clinic intro call', now() - interval '6 days');
end $$;
