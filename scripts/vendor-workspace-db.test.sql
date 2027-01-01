-- Disposable CI Postgres fixture only. Never point at production.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated, anon;
create table public.profiles(id uuid primary key, role text not null);
create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;
create function public.is_staff() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role in ('admin','staff')) $$;
create table public.categories(id uuid primary key,name text not null default '');
insert into public.categories(id,name) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','Fixture category');
create table public.products(id uuid primary key default gen_random_uuid(),sku text unique,name text not null default 'Existing',slug text unique default 'existing',category_id uuid references public.categories(id),price int not null default 100,stock int not null default 10,status text not null default 'live');
insert into public.products(sku) values('EXISTING-SKU');
alter table public.products enable row level security;
grant select on public.products to anon,authenticated;
grant update on public.products to authenticated;
create policy fixture_product_read on public.products for select using(status='live' or public.is_staff());
create policy fixture_product_write on public.products for update to authenticated using(public.is_staff()) with check(public.is_staff());
create table public.product_images(id uuid primary key default gen_random_uuid(),product_id uuid references public.products(id),url text);
grant select,insert,update on public.product_images to authenticated;
create schema storage;
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,update on storage.objects to authenticated;
create policy fixture_media on storage.objects for all to authenticated using(public.is_staff()) with check(public.is_staff());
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
select set_config('request.jwt.claim.sub','',false);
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
select set_config('request.jwt.claim.sub','',false);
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

-- Private listing stage, quote simulation, no legacy checkout or real transactions.
\ir ../supabase/migrations/014_vendor_listing_stage.sql
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$
declare l uuid;p uuid;q jsonb;
begin
  -- Existing approved fixture supplier + staged item, no actual vendor involved.
  l:=public.create_vendor_product_draft('cccccccc-cccc-4ccc-8ccc-cccccccccccc','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','Fixture catalogue','Fixture photo rights','Fixture terms');
  select product_id into p from public.vendor_listing_drafts where id=l;
  assert exists(select 1 from public.products where id=p and status='draft' and stock=0 and price=2),'private draft mismatch';
  assert not exists(select 1 from public.product_images where product_id=p),'unexpected image';
  assert public.is_vendor_product_held(p),'held detection missing';
  begin perform public.create_vendor_product_draft('cccccccc-cccc-4ccc-8ccc-cccccccccccc','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','Fixture catalogue','Fixture photo rights','Fixture terms'); assert false,'duplicate link'; exception when raise_exception then null; end;
  begin update public.products set status='live' where id=p; assert false,'unsafe publication'; exception when raise_exception then null; end;
  begin update public.products set status='upcoming' where id=p; assert false,'unsafe preorder'; exception when raise_exception then null; end;
  begin update public.products set stock=1 where id=p; assert false,'merchant inventory enabled'; exception when raise_exception then null; end;
  begin update public.products set price=99 where id=p; assert false,'unreconciled price edit'; exception when raise_exception then null; end;
  begin insert into public.product_images(product_id,url) values(p,'https://example.invalid/photo'); assert false,'draft media accepted'; exception when raise_exception then null; end;
  begin insert into storage.objects(bucket_id,name) values('media','products/'||p::text||'/photo.webp'); assert false,'public storage upload accepted'; exception when insufficient_privilege then null; end;
  begin perform public.simulate_vendor_quote(l,1,'upi'); assert false,'unreviewed quote accepted'; exception when raise_exception then null; end;
  perform public.review_vendor_product_draft(l,'review','Fixture evidence');
  q:=public.simulate_vendor_quote(l,2,'upi');
  assert q->>'simulation'='true' and (q->>'gross_paise')::int=400 and (q->>'estimated_supplier_cost_paise')::int=200 and (q->>'contribution_paise')::int=200,'quote math mismatch';
  begin perform public.simulate_vendor_quote(l,10,'upi'); assert false,'insufficient stock quote allowed'; exception when raise_exception then null; end;
  update public.vendor_items set price_paise=300 where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  assert exists(select 1 from public.vendor_listing_drafts where id=l and state='held'),'price change not held';
  perform public.review_vendor_product_draft(l,'refresh','Fixture repricing');
  assert exists(select 1 from public.products where id=p and price=3 and stock=0 and status='draft'),'price sync mismatch';
  perform public.review_vendor_product_draft(l,'review','Fixture second review');
  update public.vendor_partners set status='paused' where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  assert exists(select 1 from public.vendor_listing_drafts where id=l and state='held'),'supplier pause not held';
  begin perform public.simulate_vendor_quote(l,1,'cod'); assert false,'paused supplier quote allowed'; exception when raise_exception then null; end;
  assert (select count(*) from public.vendor_listing_events where listing_id=l)>=5,'missing audit events';
end $$;
-- Own existing product still usable by ordinary staff.
update public.products set price=101 where sku='EXISTING-SKU';
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$ begin
  assert (select count(*) from public.products)=1,'public catalogue exposed held product';
  begin perform * from public.vendor_listing_drafts; assert false,'public mapping exposed'; exception when insufficient_privilege then null; end;
  begin perform public.simulate_vendor_quote(gen_random_uuid(),1,'upi'); assert false,'anonymous quote allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$ begin
  assert (select count(*) from public.vendor_listing_drafts)=0,'staff mapping exposed';
  begin perform public.simulate_vendor_quote(gen_random_uuid(),1,'upi'); assert false,'staff quote allowed'; exception when raise_exception then null; end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.products)=2,'expected one original product plus one private draft';
  assert (select count(*) from public.product_images)=0,'unexpected images';
  assert exists(select 1 from public.products where sku='EXISTING-SKU' and price=101 and status='live' and stock=10),'ordinary catalogue changed unexpectedly';
end $$;

-- Simulate elapsed time only in disposable fixture: no production trigger changes.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
update public.vendor_partners set status='approved',agreement_ref='Fixture agreement',media_permission=true where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$
declare l uuid;
begin
  select id into l from public.vendor_listing_drafts where vendor_item_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  perform public.review_vendor_product_draft(l,'review','Fixture restored review');
  update public.vendor_items set price_paise=301 where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  begin perform public.review_vendor_product_draft(l,'review','Fractional price must fail'); assert false,'fractional rupee accepted'; exception when raise_exception then null; end;
  update public.vendor_items set price_paise=100 where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  begin perform public.review_vendor_product_draft(l,'review','Zero margin must fail'); assert false,'zero margin accepted'; exception when raise_exception then null; end;
  update public.vendor_items set price_paise=300 where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  perform public.review_vendor_product_draft(l,'review','Fixture final valid review');
end $$;
reset role;
alter table public.vendor_items disable trigger vendor_item_guard;
alter table public.vendor_items disable trigger hold_vendor_listing_item;
update public.vendor_items set stock_at=now()-interval '25 hours' where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
alter table public.vendor_items enable trigger vendor_item_guard;
alter table public.vendor_items enable trigger hold_vendor_listing_item;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$
declare l uuid;
begin
  select id into l from public.vendor_listing_drafts where vendor_item_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  begin perform public.simulate_vendor_quote(l,1,'upi'); assert false,'stale-stock quote allowed'; exception when raise_exception then null; end;
  begin perform public.review_vendor_product_draft(l,'review','Stale stock must fail'); assert false,'stale-stock review allowed'; exception when raise_exception then null; end;
end $$;
reset role;
