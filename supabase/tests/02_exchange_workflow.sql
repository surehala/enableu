-- The core journey: donate -> review -> request -> match -> interest -> reserve
-- -> contact consent -> handover -> two-sided confirmation -> counted impact.
begin;
\ir helpers/setup.psql
select plan(25);

select tests.new_user('Asha (donor)', '+919000000011') as donor \gset
select tests.new_user('Meena (recipient)', '+919000000012') as recipient \gset
select tests.new_user('Kiran (second recipient)', '+919000000013') as second \gset
select tests.new_user('Admin', '+919000000014') as admin \gset
select tests.make_admin(:'admin');

-- 1. Donor creates and submits a DIRECT-pathway listing.
select tests.as_user(:'donor');
select tests.draft_listing(:'donor', 'walking-aids', 'Adjustable walking frame') as listing \gset
select lives_ok($$ select public.submit_listing('$$ || :'listing' || $$') $$, 'donor submits listing');
select tests.as_owner();

-- 2. Recipient posts a need before approval; nothing matches yet.
select tests.as_user(:'recipient');
insert into public.need_requests (requester_id, category_id, title, locality_id, requested_for, age_band)
values (:'recipient', tests.cat('walking-aids'), 'Walker for my father', tests.loc('jp-nagar'), 'parent', '60_plus')
returning id as request \gset
select is((select status::text from public.need_requests where id = :'request'), 'open', 'request stays open without inventory');
select tests.as_owner();

-- 3. Admin approves; listing becomes public and matches the request.
select tests.as_user(:'admin');
select is(public.review_listing(:'listing', 'approve')::text, 'available', 'admin approves listing');
select tests.as_owner();
select tests.as_anon();
select is((select count(*)::int from public.public_listing_cards where listing_id = :'listing'), 1, 'approved listing is public');
select tests.as_owner();
select is((select (reasons->>'distance') from public.matches where listing_id = :'listing' and request_id = :'request'),
  'same_zone', 'deterministic match with a readable reason');
select is((select status::text from public.need_requests where id = :'request'), 'matched', 'request marked matched');

-- 4. Two people express interest; the donor accepts one.
select tests.as_user(:'recipient');
select public.express_interest(:'listing', :'request', 'Hello, this would help my father') as interest1 \gset
select throws_ok($$ select public.express_interest('$$ || :'listing' || $$') $$, 'P0001', null,
  'cannot express interest twice');
select tests.as_owner();
select tests.as_user(:'second');
select public.express_interest(:'listing') as interest2 \gset
select tests.as_owner();
select tests.as_user(:'donor');
select throws_ok($$ select public.express_interest('$$ || :'listing' || $$') $$, 'P0001', null,
  'donor cannot request their own item');
select public.respond_to_interest(:'interest1', true) as exchange \gset
select is((select status::text from public.listings where id = :'listing'), 'reserved', 'listing reserved');
select throws_ok($$ select public.respond_to_interest('$$ || :'interest2' || $$', true) $$, 'P0001', 'invalid_state: already reserved',
  'a second acceptance is refused');
select tests.as_owner();

-- Second guard: the database refuses a second live exchange for one listing.
select throws_ok(format($$ insert into public.exchanges (listing_id, interest_id, donor_id, recipient_id)
  values (%L, %L, %L, %L) $$, :'listing', :'interest2', :'donor', :'second'), '23505', null,
  'unique index blocks double reservation');

-- 5. Contact is hidden until both agree.
select tests.as_user(:'recipient');
select is(public.agree_to_contact(:'exchange')::text, 'accepted', 'one side agreeing is not enough');
select throws_ok($$ select * from public.get_exchange_contact('$$ || :'exchange' || $$') $$, 'P0001', 'forbidden',
  'contact hidden until both agree');
select tests.as_owner();
select tests.as_user(:'second');
select throws_ok($$ select * from public.get_exchange_contact('$$ || :'exchange' || $$') $$, 'P0001', 'not_found',
  'outsiders can never fetch contact');
select tests.as_owner();
select tests.as_user(:'donor');
select is(public.agree_to_contact(:'exchange')::text, 'contact_shared', 'both agreed: contact shared');
select is((select phone from public.get_exchange_contact(:'exchange')), '+919000000012', 'donor sees recipient phone');
select lives_ok($$ select public.plan_handover('$$ || :'exchange' || $$', 'public_place', current_date + 1) $$, 'handover planned');

-- 6. Two-sided confirmation.
select throws_ok($$ select public.confirm_handover('$$ || :'exchange' || $$', false) $$, 'P0001', null,
  'checklist is required before confirming');
select is(public.confirm_handover(:'exchange', true)::text, 'awaiting_confirmation', 'donor confirms');
select tests.as_owner();
select is((select items_shared from public.get_public_impact()), 0, 'one-sided confirmation is not counted');
select tests.as_user(:'recipient');
select is(public.confirm_handover(:'exchange', true)::text, 'completed', 'recipient confirms: completed');
select tests.as_owner();

-- 7. Outcomes.
select is((select status::text from public.listings where id = :'listing'), 'handed_over', 'listing handed over');
select is((select status::text from public.need_requests where id = :'request'), 'fulfilled', 'request fulfilled');
select results_eq($$ select items_shared, people_helped from public.get_public_impact() $$,
  $$ values (1, 1) $$, 'impact counts the real, confirmed handover');
select ok((select count(*) from public.audit_events where table_name = 'exchanges' and record_id = :'exchange') >= 4,
  'every exchange step is in the audit log');

select * from finish();
rollback;
