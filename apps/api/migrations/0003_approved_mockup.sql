alter type category_code add value 'pmu';
alter type category_code add value 'inj';
alter type category_code add value 'laser';
alter type category_code add value 'tattoo';

alter table app_settings
  add column hot_discount_percent int not null default 20 check (hot_discount_percent between 0 and 90);

-- Budva opens first; the inactive ones are shown as "soon".
insert into cities (name, timezone, currency, is_active) values
  ('Budva', 'Europe/Podgorica', 'EUR', true),
  ('Bar', 'Europe/Podgorica', 'EUR', false),
  ('Herceg Novi', 'Europe/Podgorica', 'EUR', false),
  ('Kotor', 'Europe/Podgorica', 'EUR', false),
  ('Nikšić', 'Europe/Podgorica', 'EUR', false),
  ('Podgorica', 'Europe/Podgorica', 'EUR', false),
  ('Tivat', 'Europe/Podgorica', 'EUR', false)
on conflict (name) do nothing;

create type documents_status as enum ('none', 'review', 'verified', 'rejected');
alter table masters
  drop column district,
  add column contact_phone text,
  add column languages text[] not null default '{me}' check (cardinality(languages) > 0),
  add column hot_discount boolean not null default false,
  add column documents_status documents_status not null default 'none';
alter table masters alter column languages drop default;

-- The files themselves live in a private folder that no address leads to.
create type document_kind as enum ('diploma', 'permit');
create table master_documents (
  master_id uuid not null references masters,
  kind document_kind not null,
  file_key uuid not null unique,
  extension text not null check (extension in ('pdf', 'jpg', 'png', 'webp')),
  uploaded_at timestamptz not null,
  primary key (master_id, kind)
);

-- One visit may include several services.
create table booking_services (
  booking_id uuid not null references bookings on delete cascade,
  position int not null,
  service_id uuid not null references services,
  -- A snapshot: later price list changes must not touch existing bookings.
  title text not null,
  category category_code not null,
  price_minor int not null check (price_minor > 0),
  duration_min int not null check (duration_min > 0),
  primary key (booking_id, position),
  unique (booking_id, service_id)
);
insert into booking_services (booking_id, position, service_id, title, category, price_minor, duration_min)
  select id, 0, service_id, service_title, category, price_minor,
    (extract(epoch from ends_at - starts_at) / 60)::int
  from bookings;
alter table bookings
  drop column service_id,
  drop column service_title,
  drop column category,
  -- price_minor is what the client pays, with this discount already taken off.
  add column discount_percent int not null default 0 check (discount_percent between 0 and 90);
create index bookings_cancelled on bookings (master_id, starts_at) where status = 'cancelled_by_client';

create table waitlist (
  user_id uuid not null references users,
  master_id uuid not null references masters,
  date date not null,
  duration_min int not null check (duration_min > 0),
  created_at timestamptz not null,
  primary key (user_id, master_id, date)
);

create table work_favorites (
  work_id uuid not null references works on delete cascade,
  user_id uuid not null references users,
  created_at timestamptz not null,
  primary key (work_id, user_id)
);
create index work_favorites_user on work_favorites (user_id, created_at desc);

create type chat_side as enum ('client', 'master');
create table chats (
  id uuid primary key default gen_random_uuid(),
  master_id uuid not null references masters,
  client_id uuid not null references users,
  client_read_id bigint not null default 0,
  master_read_id bigint not null default 0,
  -- Either side can stop the conversation.
  blocked_by_client boolean not null default false,
  blocked_by_master boolean not null default false,
  unique (master_id, client_id)
);
create index chats_client on chats (client_id);
create table chat_messages (
  id bigint generated always as identity primary key,
  chat_id uuid not null references chats on delete cascade,
  sender chat_side not null,
  phrase text,
  body text,
  idempotency_key uuid not null,
  sent_at timestamptz not null,
  unique (chat_id, sender, idempotency_key),
  check ((phrase is null) <> (body is null))
);
create index chat_messages_chat on chat_messages (chat_id, id desc);

create table complaints (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references users,
  target text not null check (target in ('master', 'work', 'review', 'client')),
  target_id uuid not null,
  body text not null,
  created_at timestamptz not null,
  resolved_at timestamptz
);
create index complaints_open on complaints (created_at) where resolved_at is null;
