# EnableU

**Helping people. Enabling possibilities.**
A free, community-driven Progressive Web App where people with disabilities, older adults,
caregivers and people recovering from injury can find, request or donate unused assistive
equipment. Bengaluru pilot, in English, Kannada and Hindi.

> Status: **M0 Foundations (preview, not public).** No real member data. Public launch needs
> approval of the legal, safety, privacy and accessibility gates.

## What's here

| Area | Where |
| --- | --- |
| Next.js app (App Router, TypeScript, Tailwind) | `src/` |
| Database schema, row-level security, workflow functions | `supabase/migrations/` |
| Database tests (pgTAP, 61 checks) | `supabase/tests/` |
| Accessibility and layout tests (Playwright + axe) | `e2e/` |
| Translations and automated checks | `src/i18n/`, `scripts/i18n/` |
| Design system (source of truth for UI) | `DESIGN-uenable.md` |
| Logo colour options | `public/brand/`, `docs/design/logo-options.html` |
| Guides | `docs/` |

## Quick start

```bash
pnpm install
cp .env.example .env.local      # fill in Supabase URL and publishable key
pnpm dev                        # http://localhost:3000
```

Without Supabase values the site still runs and shows honest empty states.

## Checks

```bash
pnpm check        # lint, types, unit tests, translation checks
pnpm test:db      # migrations + RLS tests on a throwaway PostgreSQL 16 (needs postgres + pgTAP)
pnpm build && pnpm test:e2e   # accessibility and layout tests
```

See [docs/setup.md](docs/setup.md), [docs/deployment.md](docs/deployment.md),
[docs/security.md](docs/security.md), [docs/translations.md](docs/translations.md) and
[docs/architecture.md](docs/architecture.md).
