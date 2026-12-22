create extension if not exists btree_gist;

-- Business rules live in the database so they can change without an app release.
create table app_settings (
  singleton boolean primary key default true check (singleton),
  legal_version text not null default 'draft-1',
  late_cancel_hours int not null default 12 check (late_cancel_hours >= 0),
  manual_confirm_hours int not null default 2 check (manual_confirm_hours > 0),
  no_show_warning_count int not null default 2 check (no_show_warning_count > 0),
  dispute_days int not null default 7 check (dispute_days > 0),
  review_days int not null default 30 check (review_days > 0),
  booking_horizon_days int not null default 14 check (booking_horizon_days between 1 and 90),
  slot_step_minutes int not null default 30 check (slot_step_minutes between 5 and 120)
);
insert into app_settings default values;

create table cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  timezone text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  is_active boolean not null default false
);

create table users (
  id uuid primary key default gen_random_uuid(),
  phone text unique, -- null after the account is deleted
  name text,
  created_at timestamptz not null default now(),
  blocked_at timestamptz,
  deleted_at timestamptz,
  check ((deleted_at is null) = (phone is not null))
);

create table consents (
  user_id uuid not null references users,
  legal_version text not null,
  accepted_at timestamptz not null,
  primary key (user_id, legal_version)
);

create table login_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code_hash text not null,
  legal_version text not null,
  attempts int not null default 0,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create index login_codes_phone on login_codes (phone, created_at desc);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users,
  created_at timestamptz not null,
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

create type master_status as enum ('draft', 'review', 'published', 'rejected', 'hidden');
create type category_code as enum ('nails', 'lashes', 'brows', 'makeup', 'skin', 'hair', 'massage');

create table masters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users,
  city_id uuid not null references cities,
  slug text not null unique,
  status master_status not null default 'draft',
  name text not null,
  about text not null default '',
  district text not null,
  address text not null,
  lat double precision,
  lng double precision,
  kids_allowed boolean not null default false,
  parking boolean not null default false,
  sterile_tools boolean not null default false,
  manual_confirmation boolean not null default false,
  created_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);
create index masters_catalog on masters (city_id) where status = 'published';

create table services (
  id uuid primary key default gen_random_uuid(),
  master_id uuid not null references masters,
  category category_code not null,
  title text not null,
  price_minor int not null check (price_minor > 0),
  currency text not null,
  duration_min int not null check (duration_min between 15 and 600),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (id, master_id)
);
create index services_master on services (master_id) where archived_at is null;

create table working_hours (
  master_id uuid not null references masters,
  weekday int not null check (weekday between 1 and 7), -- ISO: 1 is Monday
  start_minute int not null check (start_minute >= 0),
  end_minute int not null check (end_minute <= 1440),
  check (start_minute < end_minute),
  exclude using gist (master_id with =, weekday with =, int4range(start_minute, end_minute) with &&)
);

create table time_blocks (
  id uuid primary key default gen_random_uuid(),
  master_id uuid not null references masters,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (starts_at < ends_at)
);
create index time_blocks_master on time_blocks (master_id, starts_at);

create type booking_status as enum (
  'pending', 'confirmed', 'completed', 'cancelled_by_client', 'cancelled_by_master', 'no_show'
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  master_id uuid not null references masters,
  service_id uuid not null,
  client_id uuid references users, -- null for a client the master added by hand
  guest_name text,
  guest_phone text,
  status booking_status not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- A snapshot: later price list changes must not touch existing bookings.
  service_title text not null,
  category category_code not null,
  price_minor int not null check (price_minor > 0),
  currency text not null,
  confirm_by timestamptz, -- the master must answer a pending request by this time
  cancelled_at timestamptz,
  late_cancel boolean not null default false,
  expired boolean not null default false,
  created_by uuid not null references users,
  idempotency_key uuid not null,
  created_at timestamptz not null,
  foreign key (service_id, master_id) references services (id, master_id),
  unique (created_by, idempotency_key),
  check (starts_at < ends_at),
  check ((client_id is null) = (guest_name is not null)),
  check ((status = 'pending') = (confirm_by is not null)),
  -- The last line of defence against double booking, whatever the application does.
  constraint bookings_no_overlap exclude using gist (
    master_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('pending', 'confirmed', 'completed', 'no_show'))
);
create index bookings_client on bookings (client_id, starts_at desc);
create index bookings_master on bookings (master_id, starts_at);
create index bookings_pending on bookings (confirm_by) where status = 'pending';

-- History of every change, used to settle disputes.
create table booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings,
  actor_id uuid references users, -- null for the system
  kind text not null check (kind in (
    'created', 'confirmed', 'rescheduled', 'cancelled', 'expired', 'marked', 'disputed'
  )),
  details jsonb not null default '{}',
  created_at timestamptz not null
);
create index booking_events_booking on booking_events (booking_id, id);

create type visit_outcome as enum ('on_time', 'late', 'cancelled_early', 'no_show');
create table visit_marks (
  booking_id uuid primary key references bookings,
  outcome visit_outcome not null,
  marked_by uuid not null references users,
  marked_at timestamptz not null,
  disputed_at timestamptz,
  dispute_text text,
  -- Filled in by the administrator: true if the mark stands, false if it was wrong.
  mark_upheld boolean,
  check ((disputed_at is null) = (dispute_text is null))
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings,
  master_id uuid not null references masters,
  author_id uuid not null references users,
  quality int not null check (quality between 1 and 5),
  cleanliness int not null check (cleanliness between 1 and 5),
  punctuality int not null check (punctuality between 1 and 5),
  price_matched boolean,
  body text not null default '',
  reply text,
  created_at timestamptz not null,
  hidden_at timestamptz
);
create index reviews_master on reviews (master_id, created_at desc) where hidden_at is null;

create table favorites (
  user_id uuid not null references users,
  master_id uuid not null references masters,
  created_at timestamptz not null default now(),
  primary key (user_id, master_id)
);
