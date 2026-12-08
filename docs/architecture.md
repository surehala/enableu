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
| People offline (7 Dec) | Coordinator-held records: staff-only list with recorded consent; coordinator owns their listings and requests and runs their handovers. No accounts are created for them |
| Name (8 Dec) | EnableU for now; name and logo live in `src/config/brand.ts` and `{appName}` in translations |

## Safety pathways
`DIRECT`, `REVIEW_REQUIRED`, `REFERRAL_ONLY` per category in `category_policies` (admin-editable, audited). A category with no policy is treated as `REVIEW_REQUIRED`. All pathways are proposals until a qualified advisor signs off (`signed_off_by`).

## Exchange states
`accepted → contact_shared → handover_planned → awaiting_confirmation → completed`, with exits `cancelled`, `no_show`, `incident_reported`. Only `completed` with both confirmations counts toward public impact.

## Coordinator console (M1)
- English only during the pilot. `/kn/admin` and `/hi/admin` redirect to `/en/admin` so page language matches content.
- Every action goes through a database function or RLS policy; the screen checks are only convenience.
- Locked switches (payments, resale, AI, WhatsApp, public launch) are refused by a database trigger for client roles. Turning one on needs a reviewed migration.
- Loosening a category to DIRECT needs the advising professional's name (`signed_off_by`); making it stricter never does.
- Coordinated handovers record how each side confirmed. Public impact counts both kinds once both sides have confirmed; staff see the split.
- Personal details of held records never enter the audit log, only the fact that they changed.

## Implementation notes
- Pages stream request-time parts inside `<Suspense>` (Cache Components). This needs JavaScript in the browser; forms still submit before scripts finish loading.
- i18n uses Next.js's built-in pattern (`app/[lang]`, JSON dictionaries, a proxy for language detection) instead of a library, to keep dependencies small.
- Library usage was checked against the documentation bundled with the installed packages (Next.js 16.5 `node_modules/next/dist/docs`). Context7 was unavailable (quota) on 7 Dec 2026.

## Postponed on purpose
Payments, resale, rentals, delivery, WhatsApp, AI listing help, in-app chat, corporate dashboards, QR item history.
