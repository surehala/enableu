-- Test site additions: declared costs, private photo storage, publishing on
-- approval, the 5-photo limit, contact email and the giver's interest list.
begin;
\ir helpers/setup.psql
select plan(22);

select tests.new_user('Ravi (giver)', '+919000000021') as giver \gset
select tests.new_user('Lata (asker)', '+919000000022') as asker \gset
select tests.new_user('Other', '+919000000023') as other \gset
select tests.new_user('Admin', '+919000000024') as admin \gset
select tests.make_admin(:'admin');
update auth.users set email = 'lata@example.com' where id = :'asker';

select tests.as_user(:'giver');
select tests.draft_listing(:'giver', 'walking-aids', 'Folding walking stick') as listing \gset
select item_id as item from public.listings where id = :'listing' \gset

-- 1. Costs: 0 to 500 only.
select throws_ok($$ update public.listings set cost_amount = 501 where id = '$$ || :'listing' || $$' $$,
  '23514', null, 'a cost above 500 is refused');
select lives_ok($$ update public.listings set cost_amount = 150, cost_note = 'Auto fare' where id = '$$ || :'listing' || $$' $$,
  'a travel cost up to 500 is allowed');

-- 2. Storage: own folder only.
select lives_ok(format($$ insert into storage.objects (bucket_id, name, owner) values ('item-photos', '%s/%s/1.jpg', '%s') $$,
  :'giver', :'item', :'giver'), 'giver uploads into their own folder');
select tests.as_owner();
select tests.as_user(:'other');
select throws_ok(format($$ insert into storage.objects (bucket_id, name, owner) values ('item-photos', '%s/%s/2.jpg', '%s') $$,
  :'giver', :'item', :'other'), '42501', null, 'nobody else can upload into that folder');
select throws_ok(format($$ insert into storage.objects (bucket_id, name, owner) values ('item-photos', '%s/%s/2.jpg', '%s') $$,
  :'other', :'item', :'other'), '42501', null, 'nor upload for an item they do not own');
select tests.as_owner();

select tests.as_user(:'giver');
insert into public.item_media (item_id, uploaded_by, private_path, alt_text, sort_order)
values (:'item', :'giver', :'giver' || '/' || :'item' || '/1.jpg', 'Walking stick', 0);
select tests.as_owner();

-- 3. Unpublished photos are private.
select tests.as_anon();
select is((select count(*)::int from storage.objects where bucket_id = 'item-photos'), 0, 'visitors cannot see photos before approval');
select tests.as_owner();
select tests.as_user(:'giver');
select is((select count(*)::int from storage.objects where bucket_id = 'item-photos'), 1, 'the giver sees their own photo');
select lives_ok($$ select public.submit_listing('$$ || :'listing' || $$') $$, 'giver submits');
select tests.as_owner();

-- 4. Approval publishes the photos.
select tests.as_user(:'admin');
select public.review_listing(:'listing', 'approve');
select tests.as_owner();
select tests.as_anon();
select is((select count(*)::int from storage.objects where bucket_id = 'item-photos'), 1, 'visitors see the photo after approval');
select is((select cost_amount::int from public.public_listing_cards where listing_id = :'listing'), 150, 'the public card shows the declared cost');
select is((select jsonb_array_length(photos) from public.public_listing_cards where listing_id = :'listing'), 1, 'the public card lists the photo');
select tests.as_owner();

-- 5. At most 5 photos per item.
insert into public.items (owner_id, category_id, title, condition, ownership_declared_at)
values (:'giver', tests.cat('walking-aids'), 'Six photo test', 'good', now()) returning id as item2 \gset
insert into public.item_media (item_id, uploaded_by, private_path) select :'item2', :'giver', 'x/' || g from generate_series(1, 5) g;
select throws_ok($$ insert into public.item_media (item_id, uploaded_by, private_path) values ('$$ || :'item2' || $$', '$$ || :'giver' || $$', 'x/6') $$,
  'P0001', 'invalid_input: up to 5 photos per item', 'a sixth photo is refused');

-- 6. The giver sees who asked, without contact details; others can't look.
select tests.as_user(:'asker');
select public.express_interest(:'listing', null, 'Would help my mother') as interest \gset
select tests.as_owner();
select tests.as_user(:'giver');
select is((select display_name from public.listing_interests(:'listing')), 'Lata (asker)', 'giver sees the asker''s name');
select tests.as_owner();
select tests.as_user(:'other');
select throws_ok($$ select * from public.listing_interests('$$ || :'listing' || $$') $$, 'P0001', 'not_found', 'others cannot list interests');
select tests.as_owner();

-- 7. After both agree, contact includes the email.
select tests.as_user(:'giver');
select public.respond_to_interest(:'interest', true) as exchange \gset
select public.agree_to_contact(:'exchange');
select tests.as_owner();
select tests.as_user(:'asker');
select public.agree_to_contact(:'exchange');
select tests.as_owner();
select tests.as_user(:'giver');
select is((select email from public.get_exchange_contact(:'exchange')), 'lata@example.com', 'contact includes the email');
select tests.as_owner();

-- 8. Reports: a paused handover resumes when a coordinator finds nothing wrong.
select tests.as_user(:'asker');
select public.submit_report('exchange', :'exchange', 'other', 'Just checking') as rep1 \gset
select tests.as_owner();
select is((select status::text from public.exchanges where id = :'exchange'), 'incident_reported', 'a report pauses the handover');
select tests.as_user(:'other');
select throws_ok($$ select public.resolve_report('$$ || :'rep1' || $$', 'restore', 'ok') $$, 'P0001', 'forbidden', 'members cannot resolve reports');
select tests.as_owner();
select tests.as_user(:'admin');
select throws_ok($$ select public.resolve_report('$$ || :'rep1' || $$', 'restore', '') $$, 'P0001', 'invalid_input: a note is required', 'restoring needs a note');
select is(public.resolve_report(:'rep1', 'restore', 'Talked to both, all fine')::text, 'dismissed', 'report dismissed');
select tests.as_owner();
select is((select status::text from public.exchanges where id = :'exchange'), 'contact_shared', 'the handover carries on where it was');

-- 9. An upheld safety report keeps the listing hidden and cancels the handover.
select tests.as_user(:'asker');
select public.submit_report('exchange', :'exchange', 'asked_for_payment', 'Asked for 2000') as rep2 \gset
select tests.as_owner();
select tests.as_user(:'admin');
select public.resolve_report(:'rep2', 'remove', 'Asked for money; listing removed');
select tests.as_owner();
select is((select status::text from public.exchanges where id = :'exchange'), 'cancelled', 'upheld report cancels the handover');
select is((select status::text from public.listings where id = :'listing'), 'suspended', 'and hides the listing');

select * from finish();
rollback;
