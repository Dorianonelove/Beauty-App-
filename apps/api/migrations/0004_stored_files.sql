-- Photos and documents for a host without a lasting disk (FILE_STORAGE=database).
create table stored_files (
  name text primary key,
  content bytea not null
);
