-- A code sent to delete an account must not sign anyone in, and the other way round.
alter table login_codes add column purpose text not null default 'login';

-- Why people leave. Nothing here points to a person.
create table account_deletions (
  id uuid primary key default gen_random_uuid(),
  reason text,
  comment text not null default '',
  was_master boolean not null,
  created_at timestamptz not null
);
create index account_deletions_created on account_deletions (created_at desc);
