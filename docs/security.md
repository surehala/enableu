# Security and privacy notes

- **Row-level security on every table.** Client roles start with no privileges; each grant is explicit, often column by column. Status changes (approve, reserve, confirm) are only possible through `SECURITY DEFINER` functions that check who is acting.
- **No client-supplied privilege.** Staff roles, `is_test`, listing status and feature flags cannot be written by members. Tests prove it (`supabase/tests/01_privacy_rls.sql`).
- **Contact details** live only in `auth.users`. `get_exchange_contact()` releases the other person's name and phone only when both sides have agreed, and never to outsiders.
- **Requests are private.** The public sees only counts per category and zone, and only when at least 3 people are looking.
- **Public equipment cards** come from `public_listing_cards`, which excludes owner ids, drafts, rejected, suspended and REFERRAL_ONLY items. It is a deliberate view owned by the database owner; Supabase's linter will flag it as a security-definer view. That is intended and reviewed.
- **Race conditions.** Accepting interest locks the listing row, and a partial unique index allows one live exchange per listing (tested).
- **Abuse limits.** Pending interests per member, reports per day, partner inquiries per email per day, and a weekly listing cap. OTP rate limits are set in Supabase Auth.
- **Photos (M2).** Originals go to a private bucket; only a resized copy with location (EXIF GPS) data removed is published after approval.
- **Audit.** Status, role, policy and flag changes are written to `audit_events` (append-only, staff-readable), without free-text personal details.
- **Known gaps (tracked for later milestones):** storage bucket policies (M2), session refresh in the proxy (M1), CAPTCHA on the partner form, scheduled expiry of stale exchanges via `pg_cron`, data retention schedule.
