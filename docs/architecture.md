# Architecture and decisions

One Next.js app on Vercel and one Supabase project. No microservices, no AI, no paid search.

## Decisions (7 Dec 2026)
| Topic | Decision |
| --- | --- |
| Build order | Pilot tools first (admin console, intake), then the public journey |
| Advisor | Review step built but switched off (`review_pathway_transfers` flag) |
| Contact | Phone numbers after both agree, or a coordinator connects them |
| Handover place | Members choose: donor's home, public place or partner centre |
| Admin capacity | One admin under 5 h/week: 72-hour review promise, weekly listing cap, admin time logged |
| Caregivers | Can request for someone else: age band and needs, never a diagnosis |
| Sign-in | Phone OTP main, email code backup |
| Translations | Automated drafts and checks; human review of safety, legal and consent text |

## Safety pathways
`DIRECT`, `REVIEW_REQUIRED`, `REFERRAL_ONLY` per category in `category_policies` (admin-editable, audited). A category with no policy is treated as `REVIEW_REQUIRED`. All pathways are proposals until a qualified advisor signs off (`signed_off_by`).

## Exchange states
`accepted → contact_shared → handover_planned → awaiting_confirmation → completed`, with exits `cancelled`, `no_show`, `incident_reported`. Only `completed` with both confirmations counts toward public impact.

## Implementation notes
- i18n uses Next.js's built-in pattern (`app/[lang]`, JSON dictionaries, a proxy for language detection) instead of a library, to keep dependencies small.
- Library usage was checked against the documentation bundled with the installed packages (Next.js 16.5 `node_modules/next/dist/docs`). Context7 was unavailable (quota) on 7 Dec 2026.

## Postponed on purpose
Payments, resale, rentals, delivery, WhatsApp, AI listing help, in-app chat, corporate dashboards, QR item history.
