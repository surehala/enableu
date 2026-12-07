-- EnableU core schema: types and tables.
-- Principles: collect the minimum, no diagnosis/UDID/Aadhaar fields,
-- no precise location, contact details live only in auth.users.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.exchange_pathway as enum ('DIRECT', 'REVIEW_REQUIRED', 'REFERRAL_ONLY');
create type public.staff_role as enum ('admin', 'reviewer', 'coordinator');
create type public.participation_role as enum ('giver', 'seeker', 'caregiver', 'volunteer', 'professional');
create type public.app_language as enum ('en', 'kn', 'hi');
create type public.translation_status as enum ('machine_draft', 'needs_review', 'reviewed');
create type public.zone as enum ('north', 'south', 'east', 'west', 'central');
create type public.item_condition as enum ('like_new', 'good', 'fair', 'needs_repair');
create type public.listing_status as enum (
  'draft', 'submitted', 'rejected', 'available', 'reserved',
  'handed_over', 'closed', 'withdrawn', 'suspended'
);
create type public.request_for as enum ('self', 'child', 'parent', 'other_family', 'someone_else');
create type public.age_band as enum ('0_5', '6_12', '13_17', '18_59', '60_plus');
create type public.request_status as enum ('open', 'matched', 'fulfilled', 'closed', 'withdrawn');
create type public.request_urgency as enum ('when_possible', 'within_a_month', 'urgent');
create type public.interest_status as enum ('pending', 'accepted', 'declined', 'withdrawn', 'expired');
create type public.exchange_status as enum (
  'accepted', 'contact_shared', 'handover_planned', 'awaiting_confirmation',
  'completed', 'cancelled', 'no_show', 'incident_reported'
);
create type public.handover_place as enum ('donor_home', 'public_place', 'partner_centre', 'other');
create type public.org_type as enum ('ngo', 'professional', 'healthcare', 'school', 'corporate_csr', 'other');
create type public.org_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.org_member_role as enum ('owner', 'member');
create type public.consent_type as enum (
  'terms', 'privacy', 'transactional_notices', 'community_updates', 'new_item_alerts', 'nearby_requests'
);
create type public.verification_type as enum (
  'phone', 'email', 'identity_check', 'organization_review', 'item_review', 'professional_assessment'
);
create type public.inspection_kind as enum ('item_review', 'professional_assessment');
create type public.inspection_outcome as enum ('pass', 'fail', 'refer');
create type public.report_target as enum ('listing', 'user', 'exchange', 'request', 'organization');
create type public.report_reason as enum (
  'unsafe_item', 'not_as_described', 'asked_for_payment', 'harassment',
  'privacy', 'spam_or_broker', 'no_show', 'other'
);
create type public.report_status as enum ('open', 'investigating', 'resolved', 'dismissed');
create type public.notification_channel as enum ('in_app', 'email', 'sms');
create type public.match_status as enum ('suggested', 'dismissed', 'converted');
create type public.inquiry_kind as enum ('corporate_csr', 'ngo_partnership', 'volunteer', 'general');

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table public.localities (
  id smallint generated always as identity primary key,
  slug text not null unique,
  name_en text not null,
  name_kn text,
  name_hi text,
  zone public.zone not null,
  translation_status public.translation_status not null default 'needs_review',
  active boolean not null default true
);

create table public.categories (
  id smallint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  parent_id smallint references public.categories(id),
  name_en text not null,
  name_kn text,
  name_hi text,
  description_en text,
  translation_status public.translation_status not null default 'needs_review',
  sort_order smallint not null default 100,
  active boolean not null default true
);

-- Safety pathway per category. A category without a row here is treated as
-- REVIEW_REQUIRED (see public.effective_pathway).
create table public.category_policies (
  category_id smallint primary key references public.categories(id) on delete cascade,
  pathway public.exchange_pathway not null,
  safety_notes_en text,
  handover_checklist_en text[] not null default '{}',
  signed_off_by text,          -- name/role of the qualified advisor, once signed off
  signed_off_at timestamptz,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table public.feature_flags (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  enabled boolean not null default false,
  description text not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  value jsonb not null,
  is_public boolean not null default false,
  description text not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  preferred_language public.app_language not null default 'en',
  locality_id smallint references public.localities(id),
  participation public.participation_role[] not null default '{}',
  is_test boolean not null default false,   -- excluded from every public count
  deletion_requested_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Staff roles are granted only by an admin through a function; never from the client.
create table public.staff_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.staff_role not null,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, role)
);

-- Append-only consent ledger. The latest row per (user, type) is current.
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  consent_type public.consent_type not null,
  granted boolean not null,
  policy_version text not null,
  channel public.notification_channel,
  created_at timestamptz not null default now()
);
create index consents_user_type_idx on public.consents (user_id, consent_type, created_at desc);

-- Categories a member wants to hear about (only used if they opted in).
create table public.member_interests (
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id smallint not null references public.categories(id) on delete cascade,
  zone public.zone,
  created_at timestamptz not null default now(),
  primary key (user_id, category_id)
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  org_type public.org_type not null,
  status public.org_status not null default 'pending',
  website text,
  description text check (char_length(description) <= 1000),
  locality_id smallint references public.localities(id),
  created_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.verification_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete cascade,
  verification_type public.verification_type not null,
  outcome text not null check (outcome in ('passed', 'failed', 'withdrawn')),
  method_note text,             -- what was checked; never store document images here
  performed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (user_id is not null or organization_id is not null)
);

-- ---------------------------------------------------------------------------
-- Equipment
-- ---------------------------------------------------------------------------
-- The Equipment Passport: facts about the physical item.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id),
  category_id smallint not null references public.categories(id),
  title text not null check (char_length(title) between 3 and 90),
  description text check (char_length(description) <= 2000),
  brand_model text check (char_length(brand_model) <= 120),
  condition public.item_condition not null,
  approx_age_years numeric(4,1) check (approx_age_years between 0 and 60),
  measurements jsonb not null default '{}'::jsonb,   -- e.g. {"seat_width_cm": 40}
  defects text check (char_length(defects) <= 1000),
  accessories text check (char_length(accessories) <= 500),
  maintenance_notes text check (char_length(maintenance_notes) <= 1000),
  suits_age_bands public.age_band[] not null default '{}',
  ownership_declared_at timestamptz,   -- donor confirms they may give it away
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.item_media (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id),
  private_path text not null,     -- original upload, private bucket
  public_path text,               -- resized copy with location data removed, set after approval
  alt_text text check (char_length(alt_text) <= 250),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

-- The public offer of an item, with its lifecycle.
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.items(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text unique,
  status public.listing_status not null default 'draft',
  locality_id smallint not null references public.localities(id),
  pickup_notes text check (char_length(pickup_notes) <= 500),
  preferred_places public.handover_place[] not null default '{donor_home,public_place,partner_centre}',
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_status_idx on public.listings (status, locality_id);

create table public.need_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  category_id smallint not null references public.categories(id),
  title text not null check (char_length(title) between 3 and 90),
  details text check (char_length(details) <= 1000),   -- UI asks for needs, never diagnosis
  requested_for public.request_for not null default 'self',
  age_band public.age_band,
  requirements jsonb not null default '{}'::jsonb,
  locality_id smallint not null references public.localities(id),
  urgency public.request_urgency not null default 'when_possible',
  status public.request_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index need_requests_open_idx on public.need_requests (category_id, status);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  request_id uuid not null references public.need_requests(id) on delete cascade,
  score smallint not null,
  reasons jsonb not null,     -- why these matched, for admins and members
  status public.match_status not null default 'suggested',
  created_at timestamptz not null default now(),
  unique (listing_id, request_id)
);

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid references public.need_requests(id) on delete set null,
  message text check (char_length(message) <= 500),
  status public.interest_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
-- One live interest per person per listing.
create unique index interests_one_active_idx on public.interests (listing_id, requester_id)
  where status in ('pending', 'accepted');

create table public.exchanges (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  interest_id uuid not null unique references public.interests(id),
  donor_id uuid not null references auth.users(id),
  recipient_id uuid not null references auth.users(id),
  status public.exchange_status not null default 'accepted',
  donor_contact_consent boolean not null default false,
  recipient_contact_consent boolean not null default false,
  coordinator_requested boolean not null default false,
  handover_place public.handover_place,
  handover_planned_for date,
  donor_checklist_done boolean not null default false,
  recipient_checklist_done boolean not null default false,
  donor_confirmed_at timestamptz,
  recipient_confirmed_at timestamptz,
  completed_at timestamptz,
  closed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (donor_id <> recipient_id)
);
-- The core race-condition guard: one live exchange per listing.
create unique index exchanges_one_active_per_listing on public.exchanges (listing_id)
  where status in ('accepted', 'contact_shared', 'handover_planned', 'awaiting_confirmation', 'incident_reported');

create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  kind public.inspection_kind not null,
  outcome public.inspection_outcome not null,
  inspector_id uuid not null references auth.users(id),
  inspector_organization_id uuid references public.organizations(id),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id),
  target_type public.report_target not null,
  target_id uuid not null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 2000),
  status public.report_status not null default 'open',
  assigned_to uuid references auth.users(id),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  is_transactional boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  channel public.notification_channel not null default 'in_app',
  read_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.partner_inquiries (
  id uuid primary key default gen_random_uuid(),
  kind public.inquiry_kind not null,
  organization_name text not null check (char_length(organization_name) between 2 and 120),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text check (contact_phone ~ '^\+?[0-9 ]{8,16}$'),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in ('new', 'contacted', 'scoping', 'agreed', 'declined')),
  submitted_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Append-only record of significant changes.
create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid,
  table_name text not null,
  record_id text not null,
  action text not null,
  old_status text,
  new_status text,
  changes jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_record_idx on public.audit_events (table_name, record_id, created_at desc);

create table public.impact_snapshots (
  snapshot_date date primary key,
  community_members integer not null,
  items_shared integer not null,
  people_helped integer not null,
  computed_at timestamptz not null default now()
);

-- Admin effort per case, because human time per exchange is the pilot's biggest unknown.
create table public.admin_time_logs (
  id bigint generated always as identity primary key,
  staff_id uuid not null references auth.users(id),
  minutes smallint not null check (minutes between 1 and 600),
  context_type text not null check (context_type in ('listing_review', 'exchange', 'report', 'organization', 'coordination', 'other')),
  context_id uuid,
  note text check (char_length(note) <= 500),
  logged_at timestamptz not null default now()
);
