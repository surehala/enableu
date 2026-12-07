-- Category safety pathways, test-account exclusion, caps and incident handling.
begin;
\ir helpers/setup.psql
select plan(12);

select tests.new_user('Donor', '+919000000021') as donor \gset
select tests.new_user('Recipient', '+919000000022') as recipient \gset
select tests.new_user('Admin', '+919000000023') as admin \gset
select tests.make_admin(:'admin');

select is(public.effective_pathway(tests.cat('other'))::text, 'REVIEW_REQUIRED', 'unknown category defaults to REVIEW_REQUIRED');
select is(public.effective_pathway(tests.cat('hearing-aids'))::text, 'REFERRAL_ONLY', 'hearing aids are referral only');

select tests.as_user(:'donor');
select tests.draft_listing(:'donor', 'hearing-aids', 'Behind-the-ear hearing aid') as referral \gset
select tests.draft_listing(:'donor', 'wheelchairs', 'Child wheelchair 14 inch') as review \gset
select public.submit_listing(:'referral');
select public.submit_listing(:'review');
select tests.as_owner();

-- REFERRAL_ONLY can never be approved for direct exchange.
select tests.as_user(:'admin');
select throws_ok($$ select public.review_listing('$$ || :'referral' || $$', 'approve') $$, 'P0001', 'pathway_blocked',
  'referral-only items cannot be approved');
select throws_ok($$ select public.review_listing('$$ || :'referral' || $$', 'refer') $$, 'P0001', null,
  'referring requires a reason');
select is(public.review_listing(:'referral', 'refer', 'Please contact a hearing clinic partner')::text, 'rejected',
  'referral recorded with a reason');
select is(public.review_listing(:'review', 'approve')::text, 'available', 'review-required items can be listed');
select tests.as_owner();

-- With the review pathway switched off, REVIEW_REQUIRED items cannot be reserved.
select tests.as_user(:'recipient');
select public.express_interest(:'review') as interest \gset
select tests.as_owner();
select tests.as_user(:'donor');
select throws_ok($$ select public.respond_to_interest('$$ || :'interest' || $$', true) $$, 'P0001', 'review_pathway_disabled',
  'review pathway is off by default');
select tests.as_owner();

-- Switched on, but no passed inspection: handover cannot be confirmed.
update public.feature_flags set enabled = true where key = 'review_pathway_transfers';
select tests.as_user(:'donor');
select public.respond_to_interest(:'interest', true) as exchange \gset
select public.agree_to_contact(:'exchange');
select tests.as_owner();
select tests.as_user(:'recipient');
select public.agree_to_contact(:'exchange');
select public.plan_handover(:'exchange', 'partner_centre', current_date + 2);
select throws_ok($$ select public.confirm_handover('$$ || :'exchange' || $$', true) $$, 'P0001', 'review_required',
  'no confirmation without a passed review');
select tests.as_owner();

-- An incident report pauses the exchange.
select tests.as_user(:'recipient');
select public.submit_report('exchange', :'exchange', 'not_as_described', 'Brakes do not hold');
select is((select status::text from public.exchanges where id = :'exchange'), 'incident_reported', 'incident pauses the exchange');
select tests.as_owner();

-- Test accounts never count.
select tests.new_user('Test account', '+919000000029', true) as tester \gset
select is((select community_members from public.get_public_impact()), 3, 'test accounts excluded from member count');

-- Weekly cap protects a one-person admin team.
update public.app_settings set value = '2' where key = 'weekly_listing_cap';
select tests.as_user(:'donor');
select tests.draft_listing(:'donor', 'daily-living', 'Reacher grabber') as capped \gset
select throws_ok($$ select public.submit_listing('$$ || :'capped' || $$') $$, 'P0001', 'weekly_cap_reached',
  'weekly listing cap enforced');
select tests.as_owner();

-- Public demand counts hide small groups.
select tests.as_anon();
select is((select count(*)::int from public.get_public_request_counts()), 0, 'fewer than 3 requests are never shown');
select tests.as_owner();

select * from finish();
rollback;
