# Deployment

| Environment | Where | Who can see it | Data |
| --- | --- | --- | --- |
| Preview | Vercel preview deployment per branch | People with the link (protect with Vercel Authentication) | Supabase development project, test accounts only |
| Production | Vercel production | Public, **only after launch approval** | Supabase Pro project, Mumbai region |

## Preview (allowed now)
1. Import `surehala/enableu` into Vercel (Hobby plan is fine for a private preview).
2. Set environment variables from `.env.example`. Keep `NEXT_PUBLIC_APP_ENV=preview` and `NEXT_PUBLIC_ALLOW_INDEXING=false`.
3. Turn on Deployment Protection (Vercel Authentication) so previews are not public.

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
