-- Pledge history must survive a center being renamed or deleted.
alter table donations add center_name text not null default 'General Relief Pool';
create function set_center_name() returns trigger language plpgsql security definer set search_path=public as $$
begin new.center_name := coalesce((select name from relief_centers where id = new.center_id), 'General Relief Pool'); return new; end $$;
create trigger center_name before insert on donations for each row execute function set_center_name();
