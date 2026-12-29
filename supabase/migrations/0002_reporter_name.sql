-- Authorities cannot read citizen profiles, so keep the name on the report.
alter table reports add reporter_name text not null default '';
create function set_reporter_name() returns trigger language plpgsql security definer set search_path=public as $$
begin new.reporter_name := coalesce((select full_name from profiles where id = new.reporter_id), ''); return new; end $$;
create trigger reporter_name before insert on reports for each row execute function set_reporter_name();
