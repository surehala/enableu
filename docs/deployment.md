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
