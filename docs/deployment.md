# Deployment

| Environment | Where | Who can see it | Data |
| --- | --- | --- | --- |
| Preview | Vercel preview deployment per branch | People with the link (protect with Vercel Authentication) | Supabase development project, test accounts only |
| Production | Vercel production | Public, **only after launch approval** | Supabase Pro project, Mumbai region |

## Preview (allowed now)
1. Import `surehala/enableu` into Vercel (Hobby plan is fine for a private preview).
2. Set environment variables from `.env.example`. Keep `NEXT_PUBLIC_APP_ENV=preview` and `NEXT_PUBLIC_ALLOW_INDEXING=false`.
3. Turn on Deployment Protection (Vercel Authentication) so previews are not public.

## Closed test site on test.uenable.org (approved 16 Dec 2026)

A real, working copy of the app for a few invited testers. It uses its own
Supabase project with test accounts only. The static preview stays on
www.uenable.org (Hostinger); only the `test` subdomain points at Vercel.
About 45 minutes, once. You need: the Supabase and Vercel accounts (you own
and pay for both) and access to Hostinger DNS.

### 1. Supabase project (about 15 minutes)
1. supabase.com > New project. Name `uenable-test`, region **Mumbai (ap-south-1)**, Free plan.
   Save the database password in your password manager (never in a file or chat).
2. SQL Editor > New query. Paste and run each file in `supabase/migrations/`, **one at a time, in
   name order** (oldest first, 10 files). Each should end with "Success". Do **not** run
   `supabase/seed.sql`: it holds local development fixtures.
3. Authentication > Sign In / Providers > Email: on. **Turn off "Allow new users to sign up"**, so only
   accounts you create can sign in. Leave Phone off (SMS needs DLT registration first).
4. Authentication > URL Configuration: Site URL `https://test.uenable.org`; add
   `https://test.uenable.org/**` to Redirect URLs.
5. Authentication > Rate limits: use the hosted values in the table below.
6. Project Settings > API: copy the **Project URL** and the **publishable key** for step 3.

### 2. Test accounts (about 5 minutes)
1. Authentication > Users > Add user > Create new user. Enter an email and a strong password and tick
   **Auto Confirm User**. Make two: one for you as coordinator, one member. Add more testers the same way.
2. Each person signs in once on test.uenable.org with "Sign in with a test account" and completes the
   welcome step (name, area, the two ticks).
3. Make your own account the coordinator: Authentication > Users, copy your user's UID, then in the
   SQL Editor run:
   `insert into public.staff_roles (user_id, role) values ('PASTE-UID-HERE', 'admin');`
4. Mark test accounts so they never count in public numbers:
   `update public.profiles set is_test = true;` (run again after adding testers).

### 3. Vercel project (about 10 minutes)
1. vercel.com > Add New > Project > import `surehala/enableu`.
   Until the pull request is merged, set Settings > Git > Production Branch to `m2-test-site`.
2. Environment Variables (Production):

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL from step 1.6 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key from step 1.6 |
   | `NEXT_PUBLIC_APP_ENV` | `preview` (keeps the preview banner; test sign-in refuses `production`) |
   | `NEXT_PUBLIC_ALLOW_INDEXING` | `false` |
   | `TEST_PASSWORD_SIGNIN` | `true` |
   | `NEXT_PUBLIC_FEEDBACK_URL` | `https://forms.gle/6MjaMgbGMPsxqeTMA` |

   Leave `SUPABASE_SECRET_KEY` and the SMS values empty.
3. Deploy. Open the `.vercel.app` address it gives you and check the home page loads.

### 4. Point test.uenable.org at Vercel (about 10 minutes, plus DNS time)
1. Vercel > Project > Settings > Domains > add `test.uenable.org`. Vercel shows a **CNAME** value.
2. Hostinger hPanel > Domains > uenable.org > DNS / Nameservers > DNS records > Add record:
   Type `CNAME`, Name `test`, Target = the value Vercel showed, TTL default.
   **Do not change nameservers, the `@`/`www` records or any MX records** (email stays on Hostinger).
3. Wait until Vercel shows the domain as valid (usually minutes, up to a few hours). Vercel adds HTTPS itself.

### 5. Check it works
- Sign in as the member, give an item with a photo, then sign in as the coordinator and approve it in
  the console (Review queue). It appears on Find with its photo.
- Optional automated run of the whole journey (needs three accounts, see `e2e/test-site.spec.ts`):
  `E2E_BASE_URL=https://test.uenable.org E2E_GIVER_EMAIL=... npx playwright test e2e/test-site.spec.ts`

### Notes
- Items that need a check (wheelchairs, seating and similar) can be listed and requested, but the final
  handover confirmation waits for the `review_pathway_transfers` switch, which stays off until a
  qualified advisor signs off the categories. Test full handovers with walking aids or bathroom aids.
- Photos are private until a coordinator approves the listing, then shown through short-lived links.
  Supabase Free gives 1 GB of storage; each photo is about 0.3 MB.
- Free Supabase projects pause after a week with no activity. Open the dashboard and press Restore if
  testers see "We couldn't load the listings".

## Production (needs explicit owner approval)
Do not deploy to production, invite real members, send messages, or switch on
`review_pathway_transfers` until the owner has approved:
- Legal: operator named, privacy notice and terms published, grievance contact live.
- Safety: category pathways signed off by a qualified advisor.
- Privacy: DPDP review of data collected, retention and deletion.
- Accessibility: automated checks pass and a manual screen reader test is done.

Then set `NEXT_PUBLIC_APP_ENV=production`, `NEXT_PUBLIC_ALLOW_INDEXING=true`, and the `public_launch` flag.

## Auth limits on the hosted project

`supabase/config.jsonc` uses relaxed limits so local tests can sign in many times.
Set these in the hosted Supabase project instead (Authentication > Rate limits):

| Setting | Hosted value |
| --- | --- |
| SMS resend interval | 60 seconds |
| SMS sent per hour | 30 (raise only with the SMS provider's spending cap in place) |
| Sign-ins and sign-ups per 5 minutes per IP | 30 |
| Code verifications per 5 minutes per IP | 30 |

Never copy the local `test_otp` numbers to a hosted project.
