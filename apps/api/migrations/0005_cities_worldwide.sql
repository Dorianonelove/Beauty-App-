-- Any city of the world can be chosen; rows appear when somebody picks one.
alter table cities
  drop constraint cities_name_key,
  drop column is_active,
  add column country_code text check (country_code ~ '^[A-Z]{2}$'),
  add column geoname_id int unique,
  add column lat double precision,
  add column lng double precision;

update cities set country_code = 'ME', geoname_id = 3203106, lat = 42.28639, lng = 18.84 where name = 'Budva';
update cities set country_code = 'ME', geoname_id = 3204509, lat = 42.0937, lng = 19.09841 where name = 'Bar';
update cities set country_code = 'ME', geoname_id = 3199394, lat = 42.45306, lng = 18.5375 where name = 'Herceg Novi';
update cities set country_code = 'ME', geoname_id = 3197538, lat = 42.42067, lng = 18.76825 where name = 'Kotor';
update cities set country_code = 'ME', geoname_id = 3194494, lat = 42.7731, lng = 18.94446 where name = 'Nikšić';
update cities set country_code = 'ME', geoname_id = 3193044, lat = 42.44111, lng = 19.26361 where name = 'Podgorica';
update cities set country_code = 'ME', geoname_id = 3189073, lat = 42.43623, lng = 18.69361 where name = 'Tivat';

alter table cities
  alter column country_code set not null,
  alter column lat set not null,
  alter column lng set not null;
