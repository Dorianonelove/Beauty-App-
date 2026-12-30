-- Pedicure becomes a category of its own.
-- The type is rebuilt, because a value added to an enum cannot be used in the same transaction,
-- and all migrations run in one.
alter type category_code rename to category_code_old;
create type category_code as enum
  ('nails', 'pedicure', 'lashes', 'brows', 'makeup', 'skin', 'hair', 'massage', 'pmu', 'inj', 'laser', 'tattoo');

do $$
declare
  target record;
begin
  for target in
    select table_name, column_name from information_schema.columns
    where table_schema = current_schema() and udt_name = 'category_code_old'
  loop
    execute format(
      'alter table %I alter column %I type category_code using %I::text::category_code',
      target.table_name, target.column_name, target.column_name);
  end loop;
end $$;

drop type category_code_old;

update services set category = 'pedicure'
  where category = 'nails' and title ilike '%педикюр%' and title not ilike '%маникюр%';
