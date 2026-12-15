-- Privacy and authorization: who can see and change what.
begin;
\ir helpers/setup.psql
select plan(24);

-- Fixtures (development-only, rolled back).
select tests.new_user('Asha', '+919000000001') as donor \gset
select tests.new_user('Ravi', '+919000000002') as other \gset
select tests.new_user('Admin', '+919000000003') as admin \gset
select tests.make_admin(:'admin');

select tests.as_user(:'donor');
select tests.draft_listing(:'donor', 'walking-aids', 'Folding walker') as draft \gset
insert into public.need_requests (requester_id, category_id, title, locality_id)
values (:'donor', tests.cat('wheelchairs'), 'Need a child wheelchair', tests.loc('jayanagar'));
select tests.as_owner();

-- Anonymous visitors
select tests.as_anon();
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select * from public.items $$, '42501', null, 'anon cannot read items directly');
select throws_ok($$ select * from public.listings $$, '42501', null, 'anon cannot read listings directly');
select throws_ok($$ select * from public.need_requests $$, '42501', null, 'anon cannot read requests');
select throws_ok($$ select * from public.exchanges $$, '42501', null, 'anon cannot read exchanges');
select throws_ok($$ select * from public.consents $$, '42501', null, 'anon cannot read consents');
select throws_ok($$ select * from public.audit_events $$, '42501', null, 'anon cannot read the audit log');
select is((select count(*)::int from public.public_listing_cards where listing_id = :'draft'), 0, 'drafts are not public');
select lives_ok($$ select * from public.get_public_impact() $$, 'anon can read impact counters');
select throws_ok($$ select public.submit_listing(gen_random_uuid()) $$, '42501', null, 'anon cannot call member functions');
select hasnt_column('public', 'public_listing_cards', 'owner_id', 'public cards never include the owner');
select tests.as_owner();

-- Another member
select tests.as_user(:'other');
select is((select count(*)::int from public.profiles where id = :'donor'), 0, 'members cannot read other profiles');
select is((select count(*)::int from public.listings where id = :'draft'), 0, 'members cannot see others'' drafts');
select is((select count(*)::int from public.need_requests), 0, 'members cannot see others'' requests');
select is((select count(*)::int from public.items), 0, 'members cannot see others'' items');
select throws_ok($$ select public.submit_listing('$$ || :'draft' || $$'::uuid) $$, 'P0001', 'not_found',
  'members cannot submit someone else''s listing');
select tests.as_owner();

-- The owner themselves
select tests.as_user(:'donor');
select throws_ok($$ update public.profiles set is_test = true where id = auth.uid() $$, '42501', null,
  'members cannot mark themselves as test accounts');
select throws_ok($$ update public.listings set status = 'available' $$, '42501', null,
  'members cannot change listing status directly');
select throws_ok($$ insert into public.staff_roles (user_id, role) values (auth.uid(), 'admin') $$, '42501', null,
  'members cannot grant themselves staff roles');
select throws_ok($$ select public.grant_staff_role(auth.uid(), 'admin') $$, 'P0001', 'forbidden',
  'members cannot call grant_staff_role');
select throws_ok($$ select public.review_listing('$$ || :'draft' || $$'::uuid, 'approve') $$, 'P0001', 'forbidden',
  'members cannot approve listings');
update public.feature_flags set enabled = true where key = 'review_pathway_transfers';
select is((select enabled from public.feature_flags where key = 'review_pathway_transfers'), false,
  'members cannot switch feature flags (update silently affects no rows)');
select tests.as_owner();

-- Admin
select tests.as_user(:'admin');
select is((select count(*)::int from public.need_requests where requester_id = :'donor'), 1, 'admins can see requests for matching');
select lives_ok($$ update public.feature_flags set enabled = false where key = 'resale' $$, 'admins can manage flags');
select tests.as_owner();

select * from finish();
rollback;
