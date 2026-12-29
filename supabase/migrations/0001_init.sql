create domain district as text check (value = any (string_to_array(
'Bagerhat,Bandarban,Barguna,Barishal,Bhola,Bogura,Brahmanbaria,Chandpur,Chattogram,Chuadanga,Cox''s Bazar,Cumilla,Dhaka,Dinajpur,Faridpur,Feni,Gaibandha,Gazipur,Gopalganj,Habiganj,Jamalpur,Jashore,Jhalokathi,Jhenaidah,Joypurhat,Khagrachari,Khulna,Kishoreganj,Kurigram,Kushtia,Lakshmipur,Lalmonirhat,Madaripur,Magura,Manikganj,Meherpur,Moulvibazar,Munshiganj,Mymensingh,Naogaon,Narail,Narayanganj,Narsingdi,Natore,Netrokona,Nilphamari,Noakhali,Pabna,Panchagarh,Patuakhali,Pirojpur,Rajbari,Rajshahi,Rangamati,Rangpur,Satkhira,Shariatpur,Sherpur,Sirajganj,Sunamganj,Sylhet,Tangail,Thakurgaon', ',')));

create table profiles (id uuid primary key references auth.users on delete cascade,
  full_name text not null default '', phone text not null default '', district district,
  role text not null default 'citizen' check (role in ('citizen','authority','admin')),
  is_active boolean not null default true);
create table authority_assignments (id uuid primary key default gen_random_uuid(),
  authority_id uuid not null references profiles on delete cascade,
  district district not null, unique (authority_id, district));
create table reports (id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references profiles,
  category text not null check (category in ('Rescue needed','Medical emergency','Road blocked','Food & water shortage','Shelter capacity')),
  title text not null check (length(btrim(title)) between 1 and 200),
  district district not null, address text not null default '',
  description text not null default '' check (length(description) <= 5000),
  urgent boolean not null default false,
  status text not null default 'Pending' check (status in ('Pending','Critical','Rescue sent','Resolved')),
  authority_note text not null default '', resolved_at timestamptz);
create table report_attachments (id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports on delete cascade, path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  size_bytes int not null check (size_bytes between 1 and 5242880));
create table report_status_history (id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports on delete cascade, changed_by uuid references profiles,
  status text not null, note text not null default '');
create table relief_centers (id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''), org text not null check (btrim(org) <> ''),
  district district not null, address text not null check (btrim(address) <> ''),
  status text not null default 'Verified' check (status in ('Verified','Pending','Rejected')));
create table center_submissions (id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null default auth.uid() references profiles,
  name text not null check (btrim(name) <> ''), org text not null check (btrim(org) <> ''),
  district district not null, address text not null check (btrim(address) <> ''),
  status text not null default 'Pending' check (status in ('Pending','Verified','Rejected')),
  center_id uuid references relief_centers on delete set null);
-- A pledge, not a payment.
create table donations (id uuid primary key default gen_random_uuid(),
  donor_id uuid not null default auth.uid() references profiles,
  center_id uuid references relief_centers on delete set null,
  water int not null default 0 check (water between 0 and 100000),
  food int not null default 0 check (food between 0 and 100000),
  candles int not null default 0 check (candles between 0 and 100000),
  total_bdt numeric(12,2) generated always as (water*20 + food*60 + candles*15) stored,
  check (water + food + candles > 0));
create table qa_entries (id uuid primary key default gen_random_uuid(),
  question text not null, keyword text not null, answer text not null,
  status text not null default 'Active' check (status in ('Active','Outdated','Disabled')));
create table notifications (id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade, message text not null, read_at timestamptz);
create table audit_logs (id uuid primary key default gen_random_uuid(),
  actor_id uuid, action text not null, table_name text not null, row_id uuid not null);

create function my_role() returns text language sql stable security definer set search_path=public as
$$ select role from profiles where id = auth.uid() and is_active $$;
create function covers(d text) returns boolean language sql stable security definer set search_path=public as
$$ select my_role()='admin' or (my_role()='authority' and exists(select 1 from authority_assignments where authority_id=auth.uid() and district=d)) $$;

create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','authority_assignments','reports','report_attachments','report_status_history','relief_centers','center_submissions','donations','qa_entries','notifications','audit_logs'] loop
    execute format('alter table %I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now()', t);
    execute format('create trigger touch before update on %I for each row execute function touch()', t);
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
  end loop; end $$;
create index on reports (reporter_id); create index on reports (district, status, created_at desc);
create index on report_status_history (report_id); create index on report_attachments (report_id);
create index on donations (donor_id); create index on notifications (user_id, created_at desc);

-- Signup metadata never decides the role.
create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id, full_name, phone, district) values (new.id,
  coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.raw_user_meta_data->>'phone',''),
  nullif(new.raw_user_meta_data->>'district','')); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function report_rules() returns trigger language plpgsql as $$
begin
  if tg_op='INSERT' then new.status := case when new.urgent then 'Critical' else 'Pending' end;
  elsif new.status <> old.status then
    if not (new.status='Resolved' and old.status<>'Resolved' or new.status='Rescue sent' and old.status in ('Pending','Critical'))
    then raise exception 'invalid status transition'; end if;
    if new.status='Resolved' then new.resolved_at := now(); end if;
  end if; return new; end $$;
create trigger rules before insert or update on reports for each row execute function report_rules();

create function report_log() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into report_status_history(report_id, changed_by, status, note) values (new.id, auth.uid(), new.status, new.authority_note);
  if tg_op='UPDATE' then insert into notifications(user_id, message) values (new.reporter_id, 'Your report was updated: '||new.title); end if;
  return new; end $$;
create trigger log after insert or update of status, authority_note on reports for each row execute function report_log();

create function review() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.status <> 'Pending' then raise exception 'already reviewed'; end if;
  if new.status='Verified' then insert into relief_centers(name,org,district,address)
    values (new.name,new.org,new.district,new.address) returning id into new.center_id; end if;
  return new; end $$;
create trigger review before update of status on center_submissions for each row execute function review();

create function audit() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into audit_logs(actor_id, action, table_name, row_id)
  values (auth.uid(), tg_op, tg_table_name, coalesce(new.id, old.id)); return null; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','authority_assignments','relief_centers','center_submissions','qa_entries','reports'] loop
    execute format('create trigger audit after update or delete on %I for each row execute function audit()', t);
  end loop; end $$;

grant update (full_name, phone, district) on profiles to authenticated;
create policy r on profiles for select using (id=auth.uid() or my_role()='admin');
create policy u on profiles for update using (id=auth.uid() and my_role() is not null);
-- Role and is_active changes go through the backend with the service role.
grant insert, delete on authority_assignments to authenticated;
create policy r on authority_assignments for select using (authority_id=auth.uid() or my_role()='admin');
create policy w on authority_assignments for all using (my_role()='admin');

grant insert (category,title,district,address,description,urgent), update (status, authority_note) on reports to authenticated;
create policy r on reports for select using (reporter_id=auth.uid() and my_role() is not null or covers(district));
create policy i on reports for insert with check (reporter_id=auth.uid() and my_role()='citizen');
create policy u on reports for update using (covers(district));
create policy r on report_status_history for select using (exists(select 1 from reports where id=report_id));
grant insert (report_id,path,mime_type,size_bytes) on report_attachments to authenticated;
create policy r on report_attachments for select using (exists(select 1 from reports where id=report_id));
create policy i on report_attachments for insert with check (exists(select 1 from reports where id=report_id and reporter_id=auth.uid()));

grant insert, update, delete on relief_centers, qa_entries to authenticated;
create policy r on relief_centers for select using (status='Verified' and my_role() is not null or my_role()='admin');
create policy w on relief_centers for all using (my_role()='admin');
create policy r on qa_entries for select using (status='Active' and my_role() is not null or my_role()='admin');
create policy w on qa_entries for all using (my_role()='admin');
grant insert (name,org,district,address), update (status) on center_submissions to authenticated;
create policy r on center_submissions for select using (submitted_by=auth.uid() and my_role() is not null or my_role()='admin');
create policy i on center_submissions for insert with check (submitted_by=auth.uid() and my_role()='citizen');
create policy u on center_submissions for update using (my_role()='admin');

grant insert (center_id,water,food,candles) on donations to authenticated;
create policy r on donations for select using (donor_id=auth.uid() and my_role() is not null or my_role()='admin');
create policy i on donations for insert with check (donor_id=auth.uid() and my_role()='citizen'
  and (center_id is null or exists(select 1 from relief_centers where id=center_id and status='Verified')));
grant update (read_at) on notifications to authenticated;
create policy r on notifications for select using (user_id=auth.uid());
create policy u on notifications for update using (user_id=auth.uid());
create policy r on audit_logs for select using (my_role()='admin');
