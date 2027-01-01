-- Disposable CI Postgres fixture only. Never point at production.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated, anon;
create table public.profiles(id uuid primary key, role text not null);
create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;
create table public.products(id uuid primary key default gen_random_uuid(), sku text);
insert into public.products(sku) values('EXISTING-SKU');
grant select on public.products to authenticated;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
insert into public.profiles values ('11111111-1111-4111-8111-111111111111','admin'),('22222222-2222-4222-8222-222222222222','staff');
\ir ../supabase/migrations/012_vendor_workspace.sql
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
insert into vendor_partners(id,name,model) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Fixture supplier','reseller');
insert into vendor_brands(id,vendor_id,name) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Fixture brand');
do $$
begin
  begin
    update vendor_partners set status='approved' where name='Fixture supplier';
    assert false,'approval missing permission must fail';
  exception when raise_exception then null; end;
  begin
    insert into vendor_items(brand_id,sku,name,cost_paise,price_paise) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','FIX-1','Fixture',100,200);
    assert false,'draft import must fail';
  exception when raise_exception then null; end;
end $$;
update vendor_partners set status='approved',agreement_ref='Fixture agreement',media_permission=true where name='Fixture supplier';
insert into vendor_items(id,brand_id,sku,name,cost_paise,price_paise,stock) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','FIX-1','Fixture',100,200,5);
do $$
begin
  assert exists(select 1 from vendor_partners where approved_by=auth.uid() and approved_at is not null),'approval audit missing';
  begin
    insert into vendor_items(brand_id,sku,name,cost_paise,price_paise) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','EXISTING-SKU','Fixture',100,200);
    assert false,'existing shop SKU must fail';
  exception when raise_exception then null; end;
  begin
    insert into vendor_items(brand_id,sku,name,cost_paise,price_paise) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','FIX-1','Fixture',100,200);
    assert false,'duplicate staged SKU must fail';
  exception when unique_violation then null; end;
  begin
    update vendor_items set price_paise=-1;
    assert false,'negative price must fail';
  exception when check_violation then null; end;
end $$;
insert into vendor_operations(id,item_id,kind,reference,quantity) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','cccccccc-cccc-4ccc-8ccc-cccccccccccc','forward','FIXTURE-ORDER',1);
update vendor_partners set status='paused' where name='Fixture supplier';
do $$
begin
  begin
    update vendor_operations set status='reviewed';
    assert false,'paused vendor review must fail';
  exception when raise_exception then null; end;
  begin
    insert into vendor_items(brand_id,sku,name,cost_paise,price_paise) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','FIX-2','Fixture',100,200);
    assert false,'paused vendor import must fail';
  exception when raise_exception then null; end;
end $$;
update vendor_partners set status='approved',agreement_ref='Fixture agreement',media_permission=true where name='Fixture supplier';
update vendor_operations set status='reviewed';
do $$ begin
  assert exists(select 1 from vendor_operations where reviewed_by=auth.uid() and status='reviewed'),'review audit missing';
  begin
    update vendor_operations set amount_paise=20;
    assert false,'reviewed record edit must fail';
  exception when raise_exception then null; end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$ begin
  assert (select count(*) from vendor_partners)=0,'staff saw vendor data';
  assert (select count(*) from vendor_items)=0,'staff saw vendor prices';
  begin
    insert into vendor_partners(name,model) values('Denied','own');
    assert false,'staff write must fail';
  exception when insufficient_privilege or raise_exception then null; end;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform * from vendor_partners;
    assert false,'anon read must fail';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from products)=1,'existing catalogue changed';
  assert (select count(*) from vendor_operations)=1,'unexpected operation';
end $$;

-- Partner intake: public RPC, deduplication, admin-only review; all fixture-only.
\ir ../supabase/migrations/013_partner_intake.sql
set role anon;
do $$
declare p jsonb:='{"business_name":"Fixture Partner","contact_name":"Fixture Contact","email":"fixture@example.invalid","phone":"+91 9999990001","category":"sarees","city":"Bhopal","website":"https://example.invalid","catalog_link":"","relationship":"wholesale","fulfillment":"discuss","consent":true,"trap":""}';
begin
  assert public.submit_partner_application(p),'submission failed';
  assert public.submit_partner_application(p || '{"business_name":"  fixture  partner ","email":"FIXTURE@example.invalid","phone":"9999990001"}'::jsonb),'duplicate receipt failed';
  begin perform public.submit_partner_application(p || '{"consent":false}'::jsonb); assert false,'consent must be required'; exception when raise_exception then null; end;
  begin perform public.submit_partner_application(p || '{"website":"javascript:alert(1)"}'::jsonb); assert false,'unsafe link must fail'; exception when raise_exception then null; end;
  begin perform public.submit_partner_application(p || '{"trap":"bot"}'::jsonb); assert false,'honeypot must fail'; exception when raise_exception then null; end;
  begin perform * from public.partner_applications; assert false,'anonymous read allowed'; exception when insufficient_privilege then null; end;
  begin insert into public.partner_applications(business_name) values('Denied'); assert false,'anonymous direct insert allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin assert (select count(*) from public.partner_applications)=1,'duplicate application stored'; end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$ begin
  assert (select count(*) from public.partner_applications)=0,'staff saw private applications';
  begin perform public.review_partner_application(gen_random_uuid(),'review','Denied'); assert false,'staff review allowed'; exception when raise_exception then null; end;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$
declare app uuid; vendor uuid;
begin
  select id into app from public.partner_applications where business_name='Fixture Partner';
  assert app is not null,'admin cannot view';
  begin perform public.review_partner_application(app,'convert','Premature conversion'); assert false,'review must precede conversion'; exception when raise_exception then null; end;
  perform public.review_partner_application(app,'review','Fixture verification');
  vendor:=public.review_partner_application(app,'convert','Create internal fixture draft');
  assert exists(select 1 from public.vendor_partners where id=vendor and status='draft' and model='wholesale' and approved_at is null and not media_permission),'converted vendor did not remain a draft';
  assert exists(select 1 from public.partner_applications where id=app and vendor_id=vendor and status='converted' and reviewed_by=auth.uid()),'conversion link missing';
  begin perform public.review_partner_application(app,'convert','Repeat'); assert false,'duplicate conversion allowed'; exception when raise_exception then null; end;
  begin update public.partner_applications set status='new' where id=app; assert false,'direct admin mutation allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin assert (select count(*) from public.products)=1,'existing catalogue changed'; end $$;
