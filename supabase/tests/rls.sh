#!/bin/sh
# Runs the migration on a throwaway Postgres with a stub of Supabase auth. Usage: sh rls.sh <empty_db_url>
cd "$(dirname "$0")" && cat stub.sql ../migrations/*.sql - <<'SQL' | psql "$1" -q -v ON_ERROR_STOP=1
insert into auth.users(id, raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, '{"role":"admin"}' from generate_series(1,3) n;
do $$ begin assert (select count(*) from profiles where role='citizen')=3, 'signup role escalation'; end $$;
update profiles set role='authority' where id::text like '%3';
insert into authority_assignments(authority_id,district) values ('00000000-0000-0000-0000-000000000003','Sylhet');

set role authenticated; set test.uid='00000000-0000-0000-0000-000000000001';
insert into reports(category,title,district,urgent) values ('Rescue needed','a','Sylhet',true),('Road blocked','b','Feni',false);
do $$ begin
  assert (select status from reports where title='a')='Critical';
  begin update profiles set role='admin'; assert false, 'self promote'; exception when insufficient_privilege then null; end;
  update reports set status='Resolved'; assert not exists(select 1 from reports where status='Resolved'), 'citizen changed status';
end $$;
set test.uid='00000000-0000-0000-0000-000000000002';
do $$ begin assert (select count(*) from reports)=0, 'cross-user leak'; end $$;
set test.uid='00000000-0000-0000-0000-000000000003';
do $$ begin
  assert (select count(*) from reports)=1, 'district leak';
  assert (select reporter_name is not null from reports), 'name missing';
  update reports set status='Resolved';
  begin update reports set status='Rescue sent'; assert false, 'bad transition'; exception when raise_exception then null; end;
end $$;
set test.uid='00000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select status from reports where title='b')='Pending', 'out-of-district update';
  assert (select count(*) from notifications)=1;
  assert (select count(*) from report_status_history)=3;
end $$;
insert into storage.objects select 'report-attachments', id||'/a.png' from reports where title='a';
set test.uid='00000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select count(*) from storage.objects)=0, 'attachment leak';
  begin perform admin_set_user('00000000-0000-0000-0000-000000000002','admin'); assert false, 'rpc escalation'; exception when insufficient_privilege then null; end;
end $$;
\echo ALL RLS CHECKS PASSED
SQL
