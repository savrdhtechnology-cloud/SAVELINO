-- Private disposable Postgres fixture; NEVER run against production.
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;
create table public.profiles(id uuid primary key,role text not null);
create function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
insert into public.profiles values ('11111111-1111-4111-8111-111111111111','admin'),('22222222-2222-4222-8222-222222222222','staff');
create table public.contact_messages(
 id uuid primary key,name text not null,email text not null default '',phone text not null default '',topic text not null default '',message text not null,handled boolean not null default false,created_at timestamptz not null default now()
);
insert into contact_messages values ('33333333-3333-4333-8333-333333333333','Fixture','fixture@example.invalid','','Ready-made sizing','Fixture inquiry',false,now());
create schema storage;
create table storage.buckets(id text primary key,name text not null,public boolean not null,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid() primary key,bucket_id text not null,name text not null,metadata jsonb,unique(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated,anon;
grant select,insert,update,delete on storage.objects to authenticated,anon;
-- Deliberately broad legacy fixture policy: new private bucket restrictions must still prevail.
create policy legacy_broad_read on storage.objects for select using(true);
create policy legacy_broad_write on storage.objects for all using(true) with check(true);
\ir ../supabase/migrations/015_ai_workforce.sql
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
select public.workforce_create_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','designer','Sample design','Use actual reference images',null,null);
select public.workforce_create_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','inquiries','Website inquiry review','Review linked source only',null,'33333333-3333-4333-8333-333333333333');
do $$ declare denied boolean; begin
 assert (select status from public.workforce_tasks where role_key='designer')='draft','assignment wrongly executed';
 assert (select count(*) from public.workforce_receipts)=2,'draft receipts missing';
 assert (select count(*) from public.workforce_role_totals())=4,'four roles missing';
 assert (select last_work_at from public.workforce_role_totals() where role_key='designer') is null,'fake work receipt';
 denied:=false;begin
  update public.workforce_tasks set status='complete';
 exception when insufficient_privilege then denied:=true;end;assert denied,'direct task mutation allowed';
 denied:=false;begin
  perform public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1,'approve','Bypass','admin','');
 exception when raise_exception then denied:=true;end;assert denied,'invalid completion jump allowed';
 denied:=false;begin
  perform public.workforce_create_task('cccccccc-cccc-4ccc-8ccc-cccccccccccc','inquiries','Duplicate','Duplicate task',null,'33333333-3333-4333-8333-333333333333');
 exception when raise_exception then denied:=true;end;assert denied,'duplicate inquiry assignment allowed';
 denied:=false;begin
  perform public.workforce_handle_inquiry('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',1,'Not resolved','Fixture');
 exception when raise_exception then denied:=true;end;assert denied,'inquiry marked handled prematurely';
 denied:=false;begin
  insert into storage.objects(bucket_id,name,metadata) values('workforce-private','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/77777777-7777-4777-8777-777777777777.png','{"mimetype":"image/png","size":100}');
 exception when insufficient_privilege then denied:=true;end;assert denied,'upload to draft allowed';
end $$;
select public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1,'queue','Ready for actual work','admin','');
do $$ declare denied boolean; begin
 denied:=false;begin
  perform public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',2,'start','Started without proof','dot_run','');
 exception when raise_exception then denied:=true;end;assert denied,'evidence-free execution allowed';
 denied:=false;begin
  perform public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1,'start','Stale version','dot_run','Fixture receipt');
 exception when raise_exception then denied:=true;end;assert denied,'stale mutation allowed';
end $$;
select public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',2,'start','Fixture actual run started','dot_run','Fixture run id');
select public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',3,'progress','Fixture progress','dot_run','Fixture run update');
do $$ declare denied boolean; begin
 denied:=false;begin
  perform public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',4,'submit_review','No output','dot_run','Fixture evidence');
 exception when raise_exception then denied:=true;end;assert denied,'designer review without actual output allowed';
 denied:=false;begin
  perform public.workforce_register_artifact('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Missing file','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/77777777-7777-4777-8777-777777777777.png','','Fixture source');
 exception when raise_exception then denied:=true;end;assert denied,'phantom file metadata allowed';
end $$;
insert into storage.objects(bucket_id,name,metadata) values('workforce-private','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/77777777-7777-4777-8777-777777777777.png','{"mimetype":"image/png","size":100}');
select public.workforce_register_artifact('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Fixture output','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/77777777-7777-4777-8777-777777777777.png','Fixture caption','Fixture source');
select public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',4,'submit_review','Review actual output','design_artifact','Fixture uploaded file');
do $$ declare denied boolean; begin
 denied:=false;begin
  perform public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',5,'approve','Not reviewed','admin','');
 exception when raise_exception then denied:=true;end;assert denied,'creative completion without approved output';
 assert exists(select 1 from public.workforce_artifacts where status='review'),'actual file not recorded';
 assert (select count(*) from storage.objects where bucket_id='workforce-private')=1,'private file not readable by admin';
 update storage.objects set metadata='{}' where bucket_id='workforce-private';
 assert found=false,'private file update allowed';
 delete from storage.objects where bucket_id='workforce-private';
 assert found=false,'registered evidence removed';
end $$;
select public.workforce_review_artifact((select id from public.workforce_artifacts),'approved','Fixture owner approved');
select public.workforce_transition_task('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',5,'approve','Owner reviewed actual output','admin','');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',1,'queue','Review the inbox','admin','');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',2,'start','Original source checked','website_inbox','Fixture original source');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',3,'block','Source reply pending','website_inbox','Fixture pending');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',4,'queue','Resume review','admin','');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',5,'start','Source rechecked','website_inbox','Fixture reply');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',6,'submit_review','Record actual handling proof','website_inbox','Fixture resolution proof');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',7,'approve','Reviewed handling proof','admin','');
select public.workforce_handle_inquiry('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',8,'Resolved in source','Fixture proof');
select public.workforce_transition_task('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',9,'archive','Archive completed source','admin','');
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$ declare denied boolean; begin
 assert (select count(*) from public.workforce_tasks)=0,'staff saw tasks';
 assert (select count(*) from public.workforce_receipts)=0,'staff saw receipts';
 assert (select count(*) from public.workforce_artifacts)=0,'staff saw private artifact';
 assert (select count(*) from public.workforce_role_totals())=0,'staff role totals visible';
 assert (select count(*) from storage.objects where bucket_id='workforce-private')=0,'staff saw private files';
 denied:=false;begin
  perform public.workforce_create_task('dddddddd-dddd-4ddd-8ddd-dddddddddddd','marketing','Blocked staff','Fixture task',null,null);
 exception when raise_exception then denied:=true;end;assert denied,'staff RPC allowed';
 denied:=false;begin
  insert into storage.objects(bucket_id,name,metadata) values('workforce-private','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/55555555-5555-4555-8555-555555555555.png','{"mimetype":"image/png","size":100}');
 exception when insufficient_privilege then denied:=true;end;assert denied,'staff upload allowed through broad legacy policy';
 insert into storage.objects(bucket_id,name,metadata) values('media','fixture.png','{}');
end $$;
reset role;set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$ declare denied boolean;begin
 assert (select count(*) from storage.objects where bucket_id='workforce-private')=0,'anon saw private file';
 assert (select count(*) from storage.objects where bucket_id='media')=1,'existing public media broken';
 denied:=false;begin
  perform * from public.workforce_tasks;
 exception when insufficient_privilege then denied:=true;end;assert denied,'anon task read allowed';
 denied:=false;begin
  perform public.workforce_create_task('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','marketing','Blocked anon','Fixture task',null,null);
 exception when insufficient_privilege then denied:=true;end;assert denied,'anon RPC allowed';
end $$;
reset role;
do $$ begin
 assert exists(select 1 from public.contact_messages where id='33333333-3333-4333-8333-333333333333' and handled),'original source resolution missing';
 assert (select count(*) from public.contact_messages)=1,'duplicate or missing original source';
 assert (select count(*) from public.workforce_tasks)=2,'unexpected task';
 assert exists(select 1 from public.workforce_receipts where event_type='inquiry_handled'),'audited handling missing';
 assert exists(select 1 from public.workforce_receipts where event_type='artifact_approved'),'artifact review receipt missing';
 assert not (select public from storage.buckets where id='workforce-private'),'private bucket public';
 assert (select count(*) from storage.objects where bucket_id='workforce-private')=1,'registered private file missing';
end $$;
