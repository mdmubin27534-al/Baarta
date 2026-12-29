alter table profiles add email text not null default '';
update profiles p set email = coalesce(u.email,'') from auth.users u where u.id = p.id;
create or replace function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id, email, full_name, phone, district) values (new.id, coalesce(new.email,''),
  coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.raw_user_meta_data->>'phone',''),
  nullif(new.raw_user_meta_data->>'district','')); return new; end $$;

create function notify_staff() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into notifications(user_id, message)
  select p.id, 'New '||lower(new.status)||' report: '||new.title from profiles p
  join authority_assignments a on a.authority_id=p.id and a.district=new.district
  where p.role='authority' and p.is_active; return new; end $$;
create trigger notify_staff after insert on reports for each row execute function notify_staff();
create trigger audit_new after insert on authority_assignments for each row execute function audit();

create function require_admin() returns void language plpgsql as $$
begin if my_role() is distinct from 'admin' then raise exception 'admin only' using errcode='42501'; end if; end $$;
create function admin_set_user(target uuid, new_role text default null, active boolean default null) returns profiles
language plpgsql security definer set search_path=public as $$
declare p profiles; begin
  perform require_admin();
  if target = auth.uid() then raise exception 'cannot change own access'; end if;
  update profiles set role=coalesce(new_role,role), is_active=coalesce(active,is_active) where id=target returning * into p;
  return p; end $$;
create function admin_set_districts(target uuid, districts text[]) returns json
language plpgsql security definer set search_path=public as $$
begin
  perform require_admin();
  delete from authority_assignments where authority_id=target;
  insert into authority_assignments(authority_id, district) select distinct target, d from unnest(districts) d;
  return to_json(districts); end $$;
-- Runs as the caller, so authorities only count their own districts.
create function report_stats() returns json language sql stable as $$
  select json_build_object('total', count(*),
    'active', count(*) filter (where status<>'Resolved'),
    'critical', count(*) filter (where status='Critical'),
    'rescue_sent', count(*) filter (where status='Rescue sent'),
    'resolved', count(*) filter (where status='Resolved'),
    'resolved_today', count(*) filter (where (resolved_at at time zone 'Asia/Dhaka')::date = (now() at time zone 'Asia/Dhaka')::date)) from reports $$;
create function analytics() returns json language plpgsql stable as $$
begin
  perform require_admin();
  return json_build_object('reports', report_stats(),
    'donations', (select json_build_object('count', count(*), 'water', coalesce(sum(water),0), 'food', coalesce(sum(food),0),
       'candles', coalesce(sum(candles),0), 'total_bdt', coalesce(sum(total_bdt),0)) from donations),
    'centers', (select coalesce(json_object_agg(status, n), '{}') from (select status, count(*) n from relief_centers group by status) c),
    'pending_submissions', (select count(*) from center_submissions where status='Pending')); end $$;
revoke execute on function admin_set_user, admin_set_districts, report_stats, analytics from public, anon;
grant execute on function admin_set_user, admin_set_districts, report_stats, analytics to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('report-attachments','report-attachments', false, 5242880, '{image/jpeg,image/png,image/webp}');
-- Object path is <report_id>/<file>. The subquery on reports is itself filtered by RLS.
create policy attach_read on storage.objects for select to authenticated using (bucket_id='report-attachments'
  and exists(select 1 from public.reports r where r.id::text = split_part(name,'/',1)));
create policy attach_add on storage.objects for insert to authenticated with check (bucket_id='report-attachments'
  and exists(select 1 from public.reports r where r.id::text = split_part(name,'/',1) and r.reporter_id=auth.uid()));
create policy attach_remove on storage.objects for delete to authenticated using (bucket_id='report-attachments'
  and exists(select 1 from public.reports r where r.id::text = split_part(name,'/',1) and r.reporter_id=auth.uid()));
