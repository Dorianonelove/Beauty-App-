create table works (
  id uuid primary key default gen_random_uuid(),
  master_id uuid not null references masters,
  -- Random and separate from the id, so knowing a work does not reveal the file address.
  photo_key uuid not null unique,
  width int not null check (width > 0),
  height int not null check (height > 0),
  category category_code not null,
  tags text[] not null check (cardinality(tags) between 1 and 5),
  caption text not null default '',
  created_at timestamptz not null,
  hidden_at timestamptz -- set by moderation
);
create index works_master on works (master_id, created_at desc);
create index works_feed on works (created_at desc, id desc) where hidden_at is null;
create index works_tags on works using gin (tags) where hidden_at is null;

create table work_likes (
  work_id uuid not null references works on delete cascade,
  user_id uuid not null references users,
  primary key (work_id, user_id)
);
create index work_likes_user on work_likes (user_id);
