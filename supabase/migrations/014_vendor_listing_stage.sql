-- Additive, private vendor listing staging. Does not publish, reserve stock, change checkout or move money.
begin;
create table public.vendor_listing_drafts (
  id uuid primary key default gen_random_uuid(),
  vendor_item_id uuid not null unique references public.vendor_items(id),
  product_id uuid not null unique references public.products(id),
  state text not null default 'draft' check(state in ('draft','reviewed','held')),
  catalogue_ref text not null check(length(btrim(catalogue_ref)) between 2 and 250),
  photo_rights_ref text not null check(length(btrim(photo_rights_ref)) between 2 and 250),
  terms_ref text not null check(length(btrim(terms_ref)) between 2 and 250),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text not null default '' check(length(review_note)<=500)
);
create table public.vendor_listing_events (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.vendor_listing_drafts(id),
  action text not null check(action in ('create','review','hold','refresh')),
  note text not null check(length(note)<=500),
  actor uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index vendor_listing_events_ref_idx on public.vendor_listing_events(listing_id,created_at desc);
alter table public.vendor_listing_drafts enable row level security;
alter table public.vendor_listing_events enable row level security;
revoke all on public.vendor_listing_drafts,public.vendor_listing_events from public,anon,authenticated;
grant select on public.vendor_listing_drafts,public.vendor_listing_events to authenticated;
create policy vendor_listing_admin on public.vendor_listing_drafts for select to authenticated using(public.is_admin());
create policy vendor_listing_event_admin on public.vendor_listing_events for select to authenticated using(public.is_admin());

-- Admin-only internal check, never a public listing authorization.
create function public.vendor_listing_check(item uuid) returns public.vendor_items
language plpgsql security definer set search_path=pg_catalog,public as $$
declare i public.vendor_items; v public.vendor_partners;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin only'; end if;
  select * into i from public.vendor_items where id=item for update;
  if not found then raise exception 'Vendor item unavailable'; end if;
  select v0.* into v from public.vendor_partners v0 join public.vendor_brands b on b.vendor_id=v0.id where b.id=i.brand_id for update of v0;
  if not found or v.status<>'approved' or v.approved_at is null or (v.model<>'own' and (not v.media_permission or btrim(v.agreement_ref)='')) then raise exception 'Approved supplier and documented catalogue rights required'; end if;
  if i.stock<1 or i.stock_at<now()-interval '24 hours' or i.stock_at>now() then raise exception 'Verify available supplier stock first'; end if;
  if i.price_paise%100<>0 then raise exception 'Store prices use whole rupees; revise the staged selling price first'; end if;
  if i.price_paise<=i.cost_paise+i.fee_paise+i.logistics_paise+i.returns_paise then raise exception 'Positive estimated contribution required'; end if;
  return i;
end $$;
revoke all on function public.vendor_listing_check(uuid) from public,anon,authenticated;

create function public.create_vendor_product_draft(item uuid,category uuid,catalogue_ref text,photo_ref text,terms_ref text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare i public.vendor_items; pid uuid; lid uuid;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin only'; end if;
  if length(btrim(coalesce(catalogue_ref,''))) not between 2 and 250 or length(btrim(coalesce(photo_ref,''))) not between 2 and 250 or length(btrim(coalesce(terms_ref,''))) not between 2 and 250 then raise exception 'Record verified catalogue, photo rights and commercial terms references'; end if;
  i:=public.vendor_listing_check(item);
  if not exists(select 1 from public.categories where id=category) then raise exception 'Choose an existing product category'; end if;
  if exists(select 1 from public.vendor_listing_drafts where vendor_item_id=i.id) then raise exception 'This SKU already has a linked product draft'; end if;
  if exists(select 1 from public.products where upper(btrim(sku))=i.sku) then raise exception 'This SKU already exists in the merchant catalogue'; end if;
  -- No vendor cost, mapping ID, inventory or external media appears in public products.
  insert into public.products(name,slug,sku,category_id,price,stock,status)
    values(i.name,'vendor-draft-'||replace(gen_random_uuid()::text,'-',''),i.sku,category,(i.price_paise/100)::int,0,'draft')
    returning id into pid;
  insert into public.vendor_listing_drafts(vendor_item_id,product_id,catalogue_ref,photo_rights_ref,terms_ref,created_by)
    values(i.id,pid,btrim(catalogue_ref),btrim(photo_ref),btrim(terms_ref),auth.uid()) returning id into lid;
  insert into public.vendor_listing_events(listing_id,action,note,actor) values(lid,'create','Created private draft; no media or merchant stock assigned',auth.uid());
  return lid;
end $$;
revoke all on function public.create_vendor_product_draft(uuid,uuid,text,text,text) from public,anon;
grant execute on function public.create_vendor_product_draft(uuid,uuid,text,text,text) to authenticated;

create function public.review_vendor_product_draft(listing uuid,decision text,note text) returns boolean
language plpgsql security definer set search_path=pg_catalog,public as $$
declare d public.vendor_listing_drafts; i public.vendor_items; p public.products;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin only'; end if;
  if decision is null or decision not in ('review','hold','refresh') or length(btrim(coalesce(note,''))) not between 2 and 500 then raise exception 'Record a review note'; end if;
  select * into d from public.vendor_listing_drafts where id=listing;
  if not found then raise exception 'Draft unavailable'; end if;
  if decision='hold' then
    update public.vendor_listing_drafts set state='held',review_note=btrim(note),reviewed_at=now(),reviewed_by=auth.uid() where id=d.id;
  else
    i:=public.vendor_listing_check(d.vendor_item_id);
    select * into d from public.vendor_listing_drafts where id=listing for update;
    select * into p from public.products where id=d.product_id for update;
    if not found or p.status<>'draft' or p.stock<>0 or p.sku is distinct from i.sku or exists(select 1 from public.product_images where product_id=d.product_id) then raise exception 'Product must remain an image-free, zero-stock private draft'; end if;
    if decision='refresh' then
      update public.products set price=(i.price_paise/100)::int where id=d.product_id;
      update public.vendor_listing_drafts set state='draft',review_note=btrim(note),reviewed_at=now(),reviewed_by=auth.uid() where id=d.id;
    else
      if p.price*100::bigint<>i.price_paise then raise exception 'Refresh the staged selling price first'; end if;
      update public.vendor_listing_drafts set state='reviewed',review_note=btrim(note),reviewed_at=now(),reviewed_by=auth.uid() where id=d.id;
    end if;
  end if;
  insert into public.vendor_listing_events(listing_id,action,note,actor) values(d.id,decision,btrim(note),auth.uid());
  return true;
end $$;
revoke all on function public.review_vendor_product_draft(uuid,text,text) from public,anon;
grant execute on function public.review_vendor_product_draft(uuid,text,text) to authenticated;

-- Admin-only price/margin/fulfilment quote. This is NOT an order, reservation or payable.
create function public.simulate_vendor_quote(listing uuid,quantity integer,payment_method text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare d public.vendor_listing_drafts;i public.vendor_items;p public.products;v public.vendor_partners;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin only'; end if;
  if quantity is null or quantity<1 or quantity>10 or payment_method is null or payment_method not in ('cod','upi') then raise exception 'Choose 1–10 units and a merchant payment method'; end if;
  select * into d from public.vendor_listing_drafts where id=listing;
  if not found or d.state<>'reviewed' then raise exception 'Review the draft evidence first'; end if;
  i:=public.vendor_listing_check(d.vendor_item_id);
  select * into d from public.vendor_listing_drafts where id=listing;
  if d.state<>'reviewed' then raise exception 'Review the draft evidence first'; end if;
  select * into p from public.products where id=d.product_id;
  select v0.* into v from public.vendor_partners v0 join public.vendor_brands b on b.vendor_id=v0.id where b.id=i.brand_id;
  if p.status<>'draft' or p.stock<>0 or p.price*100::bigint<>i.price_paise or i.stock<quantity then raise exception 'Quote requires current draft price and confirmed supplier stock'; end if;
  return jsonb_build_object('simulation',true,'sku',i.sku,'quantity',quantity,'payment_method',payment_method,'recipient','SAVLINO merchant','supplier',v.name,
    'gross_paise',i.price_paise*quantity,'estimated_supplier_cost_paise',i.cost_paise*quantity,'fees_paise',i.fee_paise*quantity,'logistics_paise',i.logistics_paise*quantity,
    'returns_allowance_paise',i.returns_paise*quantity,'contribution_paise',(i.price_paise-i.cost_paise-i.fee_paise-i.logistics_paise-i.returns_paise)*quantity);
end $$;
revoke all on function public.simulate_vendor_quote(uuid,integer,text) from public,anon;
grant execute on function public.simulate_vendor_quote(uuid,integer,text) to authenticated;

-- Mapping IDs/costs remain private. Only staff may ask whether an identified product is held.
create function public.is_vendor_product_held(p_product uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select coalesce(public.is_staff(),false) and exists(select 1 from public.vendor_listing_drafts where product_id=p_product)
$$;
revoke all on function public.is_vendor_product_held(uuid) from public,anon;
grant execute on function public.is_vendor_product_held(uuid) to authenticated;

-- Defense-in-depth: mapped drafts are never returned to the public catalogue even if a status were corrupted.
create function public.vendor_product_visible(p_product uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select coalesce(public.is_staff(),false) or not exists(select 1 from public.vendor_listing_drafts where product_id=p_product)
$$;
revoke all on function public.vendor_product_visible(uuid) from public;
grant execute on function public.vendor_product_visible(uuid) to anon,authenticated;
create policy vendor_draft_public_hold on public.products as restrictive for select to anon,authenticated using(public.vendor_product_visible(id));

-- Existing direct Product Studio and bulk Publish cannot bypass private staging.
create function public.guard_vendor_draft_product() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare linked_sku text; linked_price bigint;
begin
  select i.sku,i.price_paise into linked_sku,linked_price from public.vendor_listing_drafts d join public.vendor_items i on i.id=d.vendor_item_id where d.product_id=old.id;
  if found and (new.status<>'draft' or new.stock<>0 or new.sku is distinct from linked_sku or (new.price is distinct from old.price and new.price*100::bigint<>linked_price)) then
    raise exception 'Vendor product is held in private staging; publication and merchant stock are not enabled';
  end if;
  return new;
end $$;
create trigger guard_vendor_draft_product before update on public.products for each row execute function public.guard_vendor_draft_product();
create function public.guard_vendor_draft_image() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  if exists(select 1 from public.vendor_listing_drafts where product_id=new.product_id) then raise exception 'Vendor images are not enabled in private staging'; end if;
  return new;
end $$;
create trigger guard_vendor_draft_image before insert or update on public.product_images for each row execute function public.guard_vendor_draft_image();
-- Existing media bucket is public: reject staff direct object uploads to the mapped product path.
create function public.vendor_draft_media_path_allowed(bucket text,object_name text) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select not (bucket='media' and split_part(object_name,'/',1)='products' and exists(select 1 from public.vendor_listing_drafts where product_id::text=split_part(object_name,'/',2)))
$$;
revoke all on function public.vendor_draft_media_path_allowed(text,text) from public,anon;
grant execute on function public.vendor_draft_media_path_allowed(text,text) to authenticated;
create policy vendor_draft_media_no_insert on storage.objects as restrictive for insert to authenticated with check(public.vendor_draft_media_path_allowed(bucket_id,name));
create policy vendor_draft_media_no_update on storage.objects as restrictive for update to authenticated using(public.vendor_draft_media_path_allowed(bucket_id,name)) with check(public.vendor_draft_media_path_allowed(bucket_id,name));

-- Existing vendor SKU guard must allow only its own mapped product on future pricing/stock updates.
create or replace function public.vendor_item_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if not exists(select 1 from vendor_brands b join vendor_partners v on v.id=b.vendor_id where b.id=new.brand_id and v.status='approved') then
    raise exception 'Approve the supplier and its media permission first';
  end if;
  if tg_op = 'UPDATE' and (new.brand_id,new.sku) is distinct from (old.brand_id,old.sku) then raise exception 'SKU and brand are immutable'; end if;
  if exists(select 1 from products p where upper(btrim(p.sku))=new.sku and not exists(select 1 from vendor_listing_drafts d where d.vendor_item_id=new.id and d.product_id=p.id)) then raise exception 'SKU already exists in current store'; end if;
  if tg_op = 'INSERT' or new.stock is distinct from old.stock or new.stock_at is distinct from old.stock_at then new.stock_at := now(); end if;
  return new;
end $$;
-- Invalidate prior reviews whenever the supplier is paused or pricing/stock changes.
create function public.hold_vendor_listing_on_item_change() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare l uuid;
begin
  if (old.cost_paise,old.price_paise,old.fee_paise,old.logistics_paise,old.returns_paise,old.stock,old.stock_at) is distinct from (new.cost_paise,new.price_paise,new.fee_paise,new.logistics_paise,new.returns_paise,new.stock,new.stock_at) then
    update public.vendor_listing_drafts set state='held',review_note='Staged price or stock changed; review again' where vendor_item_id=new.id and state<>'held' returning id into l;
    if l is not null then insert into public.vendor_listing_events(listing_id,action,note,actor) values(l,'hold','Staged price or stock changed; review again',auth.uid()); end if;
  end if;
  return new;
end $$;
create trigger hold_vendor_listing_item after update on public.vendor_items for each row execute function public.hold_vendor_listing_on_item_change();
create function public.hold_vendor_listing_on_partner_change() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare l uuid;
begin
  if (old.status,old.agreement_ref,old.media_permission,old.model) is distinct from (new.status,new.agreement_ref,new.media_permission,new.model) then
    for l in update public.vendor_listing_drafts d set state='held',review_note='Supplier approval or rights changed; review again'
      from public.vendor_items i,public.vendor_brands b where d.vendor_item_id=i.id and i.brand_id=b.id and b.vendor_id=new.id and d.state<>'held' returning d.id loop
      insert into public.vendor_listing_events(listing_id,action,note,actor) values(l,'hold','Supplier approval or rights changed; review again',auth.uid());
    end loop;
  end if;
  return new;
end $$;
create trigger hold_vendor_listing_partner after update on public.vendor_partners for each row execute function public.hold_vendor_listing_on_partner_change();
commit;
