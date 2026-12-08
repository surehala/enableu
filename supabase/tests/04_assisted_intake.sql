-- Coordinator-held records, coordinated handovers, impact split and console guards.
begin;
\ir helpers/setup.psql
select plan(31);

select tests.new_user('Coordinator', '+919000000041') as coord \gset
select tests.new_user('Member', '+919000000042') as member \gset
select tests.make_admin(:'coord');

-- Members and visitors can never read or create held records.
select tests.as_user(:'member');
select throws_ok($$ select public.create_assisted_contact('Lakshmi', '+919845000001', null, tests.loc('jayanagar'), 'kn', 'phone_call', true) $$,
  'P0001', 'forbidden', 'members cannot create held records');
select tests.as_owner();

select tests.as_user(:'coord');
select throws_ok($$ select public.create_assisted_contact('Lakshmi', '+919845000001', null, tests.loc('jayanagar'), 'kn', 'phone_call', false) $$,
  'P0001', 'consent_required', 'consent must be confirmed');
select public.create_assisted_contact('Lakshmi', '+919845000001', null, tests.loc('jayanagar'), 'kn', 'phone_call', true) as giver \gset
select public.create_assisted_contact('Ravi', null, 'Call via daughter on weekdays', tests.loc('jayanagar'), 'en', 'in_person', true) as seeker \gset
select throws_ok($$ select public.create_assisted_contact('Dup', '+919845000001', null, tests.loc('jayanagar'), 'en', 'phone_call', true) $$,
  'P0001', null, 'the same phone cannot be added twice');
select is((select consent_recorded_by from public.assisted_contacts where id = :'giver'), :'coord'::uuid,
  'records who took the consent');
select is((select policy_version from public.assisted_contacts where id = :'giver'), '2026-12-draft-2',
  'records the policy version agreed to');
select tests.as_owner();

select tests.as_user(:'member');
select is((select count(*)::integer from public.assisted_contacts), 0, 'members cannot see held records');
select tests.as_anon();
select throws_ok($$ select count(*) from public.assisted_contacts $$, '42501', null, 'visitors cannot query held records');
select tests.as_owner();

-- Listing for a held giver goes into the normal review queue.
select tests.as_user(:'coord');
select throws_ok($$ select public.create_assisted_listing('$$ || :'giver' || $$', tests.cat('walking-aids'), 'Walking frame', null, 'good') $$,
  'P0001', null, 'ownership declaration required');
select public.create_assisted_listing(:'giver', tests.cat('walking-aids'), 'Folding walking frame', 'Adjustable height', 'good',
  null, '{60_plus}', true) as listing \gset
select is((select status::text from public.listings where id = :'listing'), 'submitted', 'held listing waits for review');
select is(public.review_listing(:'listing', 'approve')::text, 'available', 'held listing can be approved');
select public.create_assisted_request(:'seeker', tests.cat('walking-aids'), 'Walker for my father', 'Needs to fold for an auto',
  'parent', '60_plus', 'within_a_month') as request \gset
select ok(exists (select 1 from public.matches where listing_id = :'listing' and request_id = :'request'),
  'held request is matched to the held listing');

-- The public card never shows the held person.
select tests.as_anon();
select is((select count(*)::integer from public.public_listing_cards where listing_id = :'listing'), 1, 'approved held listing is public');
select tests.as_owner();
select tests.as_user(:'coord');

-- Coordinated handover: plan, block double booking, confirm both sides.
select public.plan_coordinated_handover(:'listing', :'request', 'partner_centre', current_date + 2) as handover \gset
select is((select status::text from public.listings where id = :'listing'), 'reserved', 'listing reserved');
select throws_ok($$ select public.plan_coordinated_handover('$$ || :'listing' || $$', '$$ || :'request' || $$', 'public_place', current_date) $$,
  'P0001', null, 'cannot plan two handovers for one item');
select throws_ok($$ select public.confirm_coordinated_handover('$$ || :'handover' || $$', 'donor', 'phone_call', false) $$,
  'P0001', null, 'safety checklist required');
select is(public.confirm_coordinated_handover(:'handover', 'donor', 'phone_call', true)::text, 'planned', 'one side is not enough');
select is((select items_shared from public.get_public_impact()), 0, 'not counted until both sides confirm');
select is(public.confirm_coordinated_handover(:'handover', 'recipient', 'in_person')::text, 'completed', 'both sides complete it');
select is((select items_shared from public.get_public_impact()), 1, 'counted once both sides confirm');
select is((select via_coordinator from public.get_admin_impact_split()), 1, 'shown as confirmed through the coordinator');
select tests.as_owner();

-- Withdrawing consent stops everything still open.
select tests.as_user(:'coord');
select public.create_assisted_listing(:'giver', tests.cat('daily-living'), 'Grab bar set', null, 'like_new', null, '{}', true) as second \gset
select public.withdraw_assisted_contact(:'giver');
select is((select status::text from public.listings where id = :'second'), 'withdrawn', 'open listing withdrawn with consent');
select throws_ok($$ select public.create_assisted_listing('$$ || :'giver' || $$', tests.cat('daily-living'), 'Another item', null, 'good', null, '{}', true) $$,
  'P0001', 'consent_withdrawn', 'no new records after withdrawal');

-- Erasure after the retention period (decided 8 Dec 2026).
select is(public.erase_withdrawn_contacts(), 0, 'nothing erased before 90 days');
select tests.as_owner();
update public.assisted_contacts set consent_withdrawn_at = now() - interval '91 days' where id = :'giver';
select tests.as_user(:'coord');
select is(public.erase_withdrawn_contacts(), 1, 'erased after 90 days');
select is((select display_name || '|' || coalesce(phone_e164, 'none') from public.assisted_contacts where id = :'giver'),
  'Erased|none', 'name and phone are gone');

-- Dashboard read model works for staff and is refused for members.
select is((select planned_coordinated from public.get_admin_dashboard()), 0, 'dashboard loads for staff');
select tests.as_owner();
select tests.as_user(:'member');
select throws_ok($$ select * from public.get_admin_dashboard() $$, 'P0001', 'forbidden', 'members cannot read the dashboard');
select tests.as_owner();
select tests.as_user(:'coord');

-- Console guards: locked switches and loosening a pathway.
select throws_ok($$ update public.feature_flags set enabled = true where key = 'payments' $$,
  'P0001', null, 'payments cannot be switched on from the console');
select lives_ok($$ update public.feature_flags set enabled = true where key = 'review_pathway_transfers' $$,
  'ordinary switches can be changed by an admin');
select throws_ok($$ update public.category_policies set pathway = 'DIRECT' where category_id = tests.cat('wheelchairs') $$,
  'P0001', null, 'making a category DIRECT needs a named advisor');
select lives_ok($$ update public.category_policies set pathway = 'REFERRAL_ONLY' where category_id = tests.cat('walking-aids') $$,
  'making a category stricter needs no sign-off');
select tests.as_owner();

select * from finish();
rollback;
