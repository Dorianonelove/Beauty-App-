-- A device is tied to a session, so signing out or deleting the account forgets it.
create table push_tokens (
  token text primary key,
  session_hash text not null references sessions on delete cascade,
  language text not null,
  locale text not null
);
create index push_tokens_session on push_tokens (session_hash);

-- Written in the same transaction as the change it reports, sent afterwards.
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users,
  kind text not null,
  params jsonb not null,
  dedupe_key text unique,
  created_at timestamptz not null,
  sent_at timestamptz
);
create index notifications_unsent on notifications (created_at) where sent_at is null;

alter table waitlist add column notified_at timestamptz;
alter table waitlist add column checked_at timestamptz;
