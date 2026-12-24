-- A master can move: a visit keeps the time zone of the city where it was booked.
alter table bookings add column timezone text;

update bookings b set timezone = c.timezone
from masters m join cities c on c.id = m.city_id
where m.id = b.master_id;

create function set_booking_timezone() returns trigger language plpgsql as $$
begin
	select c.timezone into new.timezone
	from masters m join cities c on c.id = m.city_id
	where m.id = new.master_id;
	return new;
end $$;

create trigger bookings_timezone before insert on bookings
for each row execute function set_booking_timezone();

alter table bookings alter column timezone set not null;
