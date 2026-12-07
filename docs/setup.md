# Setup

## Requirements
- Node.js 22 and pnpm 10
- For database tests: PostgreSQL 16 server binaries and pgTAP (`apt install postgresql-16 postgresql-16-pgtap libtap-parser-sourcehandler-pgtap-perl`), or the Supabase CLI with Docker (`supabase test db`).

## Local app
1. `pnpm install`
2. `cp .env.example .env.local` and add the Supabase project URL and publishable key.
3. `pnpm dev`

## Supabase project (first time)
Do this only after the owner approves connecting the real project.
1. Create a project in the **Mumbai (ap-south-1)** region, if offered, to keep data close to members.
2. Apply migrations in order from `supabase/migrations/` (with the Supabase CLI: `supabase link` then `supabase db push`).
3. Auth settings: enable phone sign-in only once DLT registration is done (`sms_otp` flag); enable email OTP as the backup; set OTP rate limits (Supabase default is one request per 60 seconds per user).
4. Make the first admin by running, in the SQL editor as the database owner:
   `insert into public.staff_roles (user_id, role) values ('<auth user id>', 'admin');`
   After that, admins grant roles with `grant_staff_role()`.
5. Upgrade to Pro before any real member data: Free projects pause after a week of inactivity and have no backups.

## Development data
Only clearly labelled development fixtures may be used, and only outside production.
Accounts flagged `is_test` are excluded from every public number.
