-- Additive admin-only AI work registry. No external execution, public posting or customer messages.
begin;
create table public.workforce_tasks (
  id uuid primary key,
  role_key text not null check(role_key in ('marketing','designer','inquiries','social')),
  title text not null check(length(btrim(title)) between 3 and 150),
  brief text not null check(length(btrim(brief)) between 3 and 2500),
  inquiry_id uuid unique,
  status text not null default 'draft' check(status in ('draft','queued','in_progress','blocked','review','complete','archived')),
  version int not null default 1 check(version>0),
  due_date date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_work_at timestamptz,
  completed_at timestamptz,
  check(inquiry_id is null or role_key='inquiries')
);
create index workforce_task_role_idx on public.workforce_tasks(role_key,status,updated_at desc);
create index workforce_task_recent_idx on public.workforce_tasks(updated_at desc,id);
create table public.workforce_receipts (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.workforce_tasks(id),
  event_type text not null check(event_type in ('created','queued','started','progress','blocked','submitted','approved','revised','archived','artifact_uploaded','artifact_approved','artifact_rejected','inquiry_handled')),
  task_status text not null check(task_status in ('draft','queued','in_progress','blocked','review','complete','archived')),
  source text not null check(source in ('admin','dot_run','market_watch','website_inbox','design_artifact','social_check')),
  evidence_ref text not null default '' check(length(evidence_ref)<=350),
  note text not null check(length(btrim(note)) between 3 and 1000),
  actor uuid not null references auth.users(id),
  recorded_at timestamptz not null default now()
);
create index workforce_receipt_task_idx on public.workforce_receipts(task_id,recorded_at desc,id);
create index workforce_receipt_recent_idx on public.workforce_receipts(recorded_at desc,id);
create table public.workforce_artifacts (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.workforce_tasks(id),
  title text not null check(length(btrim(title)) between 3 and 150),
  storage_path text not null unique check(length(storage_path)<=120),
  media_type text not null check(media_type in ('image/jpeg','image/png','image/webp','application/pdf','video/mp4','text/csv')),
  file_size int not null check(file_size between 1 and 20971520),
  caption text not null default '' check(length(caption)<=2200),
  source_ref text not null check(length(btrim(source_ref)) between 3 and 350),
  status text not null default 'review' check(status in ('review','approved','rejected')),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text not null default '' check(length(review_note)<=1000),
  check((status='review' and reviewed_by is null and reviewed_at is null) or (status<>'review' and reviewed_by is not null and reviewed_at is not null))
);
create index workforce_artifact_recent_idx on public.workforce_artifacts(created_at desc,id);
create index workforce_artifact_task_idx on public.workforce_artifacts(task_id,status);

alter table public.workforce_tasks enable row level security;
alter table public.workforce_receipts enable row level security;
alter table public.workforce_artifacts enable row level security;
revoke all on public.workforce_tasks,public.workforce_receipts,public.workforce_artifacts from public,anon,authenticated;
grant select on public.workforce_tasks,public.workforce_receipts,public.workforce_artifacts to authenticated;
create policy workforce_tasks_admin_read on public.workforce_tasks for select to authenticated using((select public.is_admin()));
create policy workforce_receipts_admin_read on public.workforce_receipts for select to authenticated using((select public.is_admin()));
create policy workforce_artifacts_admin_read on public.workforce_artifacts for select to authenticated using((select public.is_admin()));

-- Never use the existing public product-media bucket for unpublished work.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('workforce-private','workforce-private',false,20971520,array['image/jpeg','image/png','image/webp','application/pdf','video/mp4','text/csv']);
create policy workforce_private_read on storage.objects for select to authenticated
using(bucket_id='workforce-private' and (select public.is_admin()));
create policy workforce_private_read_guard on storage.objects as restrictive for select to public
using(bucket_id<>'workforce-private' or (select public.is_admin()));
create policy workforce_private_insert on storage.objects for insert to authenticated
with check(bucket_id='workforce-private' and (select public.is_admin()) and exists(
  select 1 from public.workforce_tasks t where t.id::text=split_part(name,'/',1)
  and t.status in ('in_progress','review')
  and name ~ ('^'||t.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf|mp4|csv)$')
));
-- Defense in depth against existing/broadened staff or public storage policies.
create policy workforce_private_insert_guard on storage.objects as restrictive for insert to authenticated
with check(bucket_id<>'workforce-private' or ((select public.is_admin()) and exists(
  select 1 from public.workforce_tasks t where t.id::text=split_part(name,'/',1)
  and t.status in ('in_progress','review')
  and name ~ ('^'||t.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf|mp4|csv)$')
)));
create policy workforce_private_no_update on storage.objects as restrictive for update to public
using(bucket_id<>'workforce-private') with check(bucket_id<>'workforce-private');
-- Only an uploaded-but-not-registered object can be cleaned up. Never delete registered evidence.
create policy workforce_private_cleanup on storage.objects for delete to authenticated
using(bucket_id='workforce-private' and (select public.is_admin()) and not exists(select 1 from public.workforce_artifacts a where a.storage_path=name));
create policy workforce_private_delete_guard on storage.objects as restrictive for delete to authenticated
using(bucket_id<>'workforce-private' or ((select public.is_admin()) and not exists(select 1 from public.workforce_artifacts a where a.storage_path=name)));

create policy workforce_private_anon_no_insert on storage.objects as restrictive for insert to anon with check(bucket_id<>'workforce-private');
create policy workforce_private_anon_no_delete on storage.objects as restrictive for delete to anon using(bucket_id<>'workforce-private');

-- All mutations are admin-only transactional functions; browser cannot set actor, timestamps or state directly.
create function public.workforce_create_task(p_id uuid,p_role text,p_title text,p_brief text,p_due date,p_inquiry uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare c public.contact_messages;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admin only'; end if;
  if p_id is null or p_role not in ('marketing','designer','inquiries','social') or length(btrim(coalesce(p_title,''))) not between 3 and 150 or length(btrim(coalesce(p_brief,''))) not between 3 and 2500 then raise exception 'Choose a role, title and clear task brief'; end if;
  if p_inquiry is not null then
    if p_role<>'inquiries' then raise exception 'Inquiry assignments require the Website Inquiry Manager'; end if;
    select * into c from public.contact_messages where id=p_inquiry for update;
    if not found or c.handled then raise exception 'Available unhandled website inquiry required'; end if;
    if exists(select 1 from public.workforce_tasks where inquiry_id=p_inquiry) then raise exception 'A task already exists for this inquiry'; end if;
  end if;
  insert into public.workforce_tasks(id,role_key,title,brief,due_date,inquiry_id,created_by)
    values(p_id,p_role,btrim(p_title),btrim(p_brief),p_due,p_inquiry,auth.uid());
  insert into public.workforce_receipts(task_id,event_type,task_status,source,note,actor)
    values(p_id,'created','draft','admin','Assignment drafted; not executed',auth.uid());
  return p_id;
end $$;

create function public.workforce_transition_task(p_task uuid,p_version int,p_action text,p_note text,p_source text,p_ref text) returns int
language plpgsql security definer set search_path=pg_catalog,public as $$
declare t public.workforce_tasks; next_state text; event text; work_receipt boolean:=false; current_time_at timestamptz:=now();
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admin only'; end if;
  if length(btrim(coalesce(p_note,''))) not between 3 and 1000 or p_source not in ('admin','dot_run','market_watch','website_inbox','design_artifact','social_check') or length(coalesce(p_ref,''))>350 then raise exception 'A clear note and valid source are required'; end if;
  select * into t from public.workforce_tasks where id=p_task for update;
  if not found then raise exception 'Task unavailable'; end if;
  if t.version is distinct from p_version then raise exception 'Stale task; refresh before editing'; end if;
  if p_action='queue' and t.status in ('draft','blocked') then next_state:='queued'; event:='queued';
  elsif p_action='start' and t.status='queued' then next_state:='in_progress'; event:='started'; work_receipt:=true;
  elsif p_action='progress' and t.status='in_progress' then next_state:='in_progress'; event:='progress'; work_receipt:=true;
  elsif p_action='block' and t.status in ('queued','in_progress') then next_state:='blocked'; event:='blocked'; work_receipt:=true;
  elsif p_action='submit_review' and t.status='in_progress' then
    if t.role_key='designer' and not exists(select 1 from public.workforce_artifacts where task_id=t.id and status in ('review','approved')) then raise exception 'Upload actual design output before review'; end if;
    next_state:='review'; event:='submitted'; work_receipt:=true;
  elsif p_action='approve' and t.status='review' then
    if t.role_key='designer' and (not exists(select 1 from public.workforce_artifacts where task_id=t.id and status='approved') or exists(select 1 from public.workforce_artifacts where task_id=t.id and status='review')) then raise exception 'Review every creative and approve at least one actual design output'; end if;
    next_state:='complete'; event:='approved';
  elsif p_action='revise' and t.status='review' then next_state:='queued'; event:='revised';
  elsif p_action='archive' and t.status in ('draft','complete') and (t.inquiry_id is null or exists(select 1 from public.contact_messages where id=t.inquiry_id and handled)) then next_state:='archived'; event:='archived';
  else raise exception 'Action unavailable for this task status'; end if;
  if work_receipt and length(btrim(coalesce(p_ref,''))) not between 3 and 350 then raise exception 'Record the actual source, work receipt or blocker reference'; end if;
  if not work_receipt then p_source:='admin'; end if;
  update public.workforce_tasks set status=next_state,version=version+1,updated_at=current_time_at,
    last_work_at=case when work_receipt then current_time_at else last_work_at end,
    completed_at=case when event='approved' then current_time_at else completed_at end
    where id=t.id returning version into p_version;
  insert into public.workforce_receipts(task_id,event_type,task_status,source,evidence_ref,note,actor)
    values(t.id,event,next_state,p_source,btrim(coalesce(p_ref,'')),btrim(p_note),auth.uid());
  return p_version;
end $$;

create function public.workforce_register_artifact(p_task uuid,p_title text,p_path text,p_caption text,p_source_ref text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare t public.workforce_tasks; obj_metadata jsonb; mime text; bytes int; a_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admin only'; end if;
  select * into t from public.workforce_tasks where id=p_task for update;
  if not found or t.status not in ('in_progress','review') then raise exception 'An active or reviewing task is required'; end if;
  if p_path is null or p_path !~ ('^'||t.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf|mp4|csv)$')
     or length(btrim(coalesce(p_title,''))) not between 3 and 150 or length(coalesce(p_caption,''))>2200 or length(btrim(coalesce(p_source_ref,''))) not between 3 and 350
     then raise exception 'Valid owned output, title and source are required'; end if;
  select metadata into obj_metadata from storage.objects where bucket_id='workforce-private' and name=p_path;
  if not found then raise exception 'Uploaded private file was not found'; end if;
  mime:=obj_metadata->>'mimetype';
  if mime not in ('image/jpeg','image/png','image/webp','application/pdf','video/mp4','text/csv') or coalesce(obj_metadata->>'size','') !~ '^[0-9]{1,8}$' then raise exception 'Private artifact metadata is invalid'; end if;
  bytes:=(obj_metadata->>'size')::int;
  if (mime='image/jpeg' and p_path not like '%.jpg') or (mime='image/png' and p_path not like '%.png') or (mime='image/webp' and p_path not like '%.webp') or (mime='application/pdf' and p_path not like '%.pdf') or (mime='video/mp4' and p_path not like '%.mp4') or (mime='text/csv' and p_path not like '%.csv') then raise exception 'Artifact type mismatch'; end if;
  insert into public.workforce_artifacts(task_id,title,storage_path,media_type,file_size,caption,source_ref,uploaded_by)
    values(t.id,btrim(p_title),p_path,mime,bytes,coalesce(p_caption,''),btrim(p_source_ref),auth.uid()) returning id into a_id;
  update public.workforce_tasks set updated_at=now(),last_work_at=now() where id=t.id;
  insert into public.workforce_receipts(task_id,event_type,task_status,source,evidence_ref,note,actor)
    values(t.id,'artifact_uploaded',t.status,'design_artifact',a_id::text,'Private file registered for review: '||btrim(p_title),auth.uid());
  return a_id;
end $$;

create function public.workforce_review_artifact(p_artifact uuid,p_decision text,p_note text) returns boolean
language plpgsql security definer set search_path=pg_catalog,public as $$
declare a public.workforce_artifacts; t public.workforce_tasks;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admin only'; end if;
  if p_decision not in ('approved','rejected') or length(btrim(coalesce(p_note,''))) not between 3 and 1000 then raise exception 'Record a review decision and note'; end if;
  select * into a from public.workforce_artifacts where id=p_artifact;
  if not found then raise exception 'Artifact unavailable'; end if;
  select * into t from public.workforce_tasks where id=a.task_id for update;
  select * into a from public.workforce_artifacts where id=p_artifact for update;
  if t.status not in ('in_progress','review') or a.status<>'review' then raise exception 'Only pending review artifacts of active assignments can be reviewed'; end if;
  update public.workforce_artifacts set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=btrim(p_note) where id=a.id;
  insert into public.workforce_receipts(task_id,event_type,task_status,source,evidence_ref,note,actor)
    values(t.id,'artifact_'||p_decision,t.status,'admin',a.id::text,btrim(p_note),auth.uid());
  return true;
end $$;

-- Existing contact_messages is the single source of truth. The linked task contains only its UUID,
-- not customer identity or message. No automatic customer contact, case closure or publication.
create function public.workforce_handle_inquiry(p_task uuid,p_version int,p_note text,p_ref text) returns boolean
language plpgsql security definer set search_path=pg_catalog,public as $$
declare t public.workforce_tasks;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admin only'; end if;
  if length(btrim(coalesce(p_note,''))) not between 3 and 1000 or length(btrim(coalesce(p_ref,''))) not between 3 and 350 then raise exception 'Record the actual resolution and evidence reference'; end if;
  select * into t from public.workforce_tasks where id=p_task for update;
  if not found or t.version is distinct from p_version or t.role_key<>'inquiries' or t.inquiry_id is null or t.status<>'complete' then raise exception 'Complete and review the linked inquiry task first'; end if;
  update public.contact_messages set handled=true where id=t.inquiry_id and not handled;
  if not found then raise exception 'Inquiry unavailable or already handled'; end if;
  update public.workforce_tasks set updated_at=now(),version=version+1 where id=t.id;
  insert into public.workforce_receipts(task_id,event_type,task_status,source,evidence_ref,note,actor)
    values(t.id,'inquiry_handled',t.status,'website_inbox',btrim(p_ref),btrim(p_note),auth.uid());
  return true;
end $$;

-- Admin-only exact role totals; no agents are claimed to be connected or executing.
create function public.workforce_role_totals() returns table(role_key text,open_count bigint,blocked_count bigint,review_count bigint,completed_count bigint,last_work_at timestamptz)
language sql stable security invoker set search_path=pg_catalog,public as $$
  select r.key,count(t.id) filter(where t.status in ('draft','queued','in_progress','blocked','review')),
    count(t.id) filter(where t.status='blocked'),count(t.id) filter(where t.status='review'),
    count(t.id) filter(where t.completed_at is not null),max(t.last_work_at)
  from (values('marketing'),('designer'),('inquiries'),('social')) r(key)
  left join public.workforce_tasks t on t.role_key=r.key
  where (select public.is_admin()) group by r.key
$$;
revoke all on function public.workforce_create_task(uuid,text,text,text,date,uuid), public.workforce_transition_task(uuid,int,text,text,text,text),
  public.workforce_register_artifact(uuid,text,text,text,text), public.workforce_review_artifact(uuid,text,text),
  public.workforce_handle_inquiry(uuid,int,text,text), public.workforce_role_totals() from public,anon,authenticated;
grant execute on function public.workforce_create_task(uuid,text,text,text,date,uuid), public.workforce_transition_task(uuid,int,text,text,text,text),
  public.workforce_register_artifact(uuid,text,text,text,text), public.workforce_review_artifact(uuid,text,text),
  public.workforce_handle_inquiry(uuid,int,text,text), public.workforce_role_totals() to authenticated;
commit;
