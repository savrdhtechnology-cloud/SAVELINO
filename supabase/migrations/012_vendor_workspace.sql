-- Review and apply only after staging verification. No writes to existing products/orders/payments.
begin;
create table public.vendor_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  model text not null check (model in ('own','reseller','wholesale','dropship','private_label')),
  status text not null default 'draft' check (status in ('draft','approved','paused')),
  agreement_ref text not null default '' check (length(agreement_ref) <= 250),
  media_permission boolean not null default false,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (status <> 'approved' or (approved_at is not null and approved_by is not null and (model = 'own' or (length(btrim(agreement_ref)) > 0 and media_permission))))
);
create unique index vendor_partner_name_unique on public.vendor_partners(lower(btrim(name)));
create table public.vendor_brands (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_partners(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);
create unique index vendor_brand_name_unique on public.vendor_brands(vendor_id,lower(btrim(name)));
create table public.vendor_items (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.vendor_brands(id),
  sku text not null check (sku ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  cost_paise bigint not null check (cost_paise between 1 and 999999999),
  price_paise bigint not null check (price_paise between 1 and 999999999),
  fee_paise bigint not null default 0 check (fee_paise between 0 and 999999999),
  logistics_paise bigint not null default 0 check (logistics_paise between 0 and 999999999),
  returns_paise bigint not null default 0 check (returns_paise between 0 and 999999999),
  stock int not null default 0 check (stock between 0 and 999999),
  stock_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(sku)
);
create table public.vendor_operations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.vendor_items(id),
  kind text not null check (kind in ('forward','sale','return','settlement')),
  reference text not null check (reference ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,99},
  quantity int not null check (quantity between 1 and 999999),
  amount_paise bigint not null default 0 check (amount_paise between 0 and 999999999),
  status text not null default 'draft' check (status in ('draft','recorded','reviewed')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(item_id,kind,reference),
  check (kind <> 'forward' or amount_paise = 0),
  check (kind not in ('sale','settlement') or amount_paise > 0),
  check (status <> 'reviewed' or (reviewed_at is not null and reviewed_by is not null))
);
-- Admin-only permissions; never inherit staff or anonymous access.
do $$
declare t text;
begin
  foreach t in array array['vendor_partners','vendor_brands','vendor_items','vendor_operations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy admin_only on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
revoke update on public.vendor_brands from authenticated;
create function public.vendor_partner_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if new.status = 'approved' then
    if new.model <> 'own' and (length(btrim(new.agreement_ref)) = 0 or not new.media_permission) then
      raise exception 'A verified agreement and media permission are required';
    end if;
    if tg_op = 'INSERT' then raise exception 'Create a draft first'; end if;
    if old.status <> 'approved' or (old.model,old.agreement_ref,old.media_permission) is distinct from (new.model,new.agreement_ref,new.media_permission) then
      new.approved_at := now(); new.approved_by := auth.uid();
    else
      new.approved_at := old.approved_at; new.approved_by := old.approved_by;
    end if;
  else
    new.approved_at := null; new.approved_by := null;
  end if;
  return new;
end $$;
create trigger vendor_partner_guard before insert or update on public.vendor_partners for each row execute function public.vendor_partner_guard();
create function public.vendor_item_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if not exists(select 1 from vendor_brands b join vendor_partners v on v.id=b.vendor_id where b.id=new.brand_id and v.status='approved') then
    raise exception 'Approve the supplier and its media permission first';
  end if;
  if tg_op = 'UPDATE' and (new.brand_id,new.sku) is distinct from (old.brand_id,old.sku) then raise exception 'SKU and brand are immutable'; end if;
  if exists(select 1 from products p where upper(btrim(p.sku))=new.sku) then raise exception 'SKU already exists in current store'; end if;
  if tg_op = 'INSERT' or new.stock is distinct from old.stock or new.stock_at is distinct from old.stock_at then new.stock_at := now(); end if;
  return new;
end $$;
create trigger vendor_item_guard before insert or update on public.vendor_items for each row execute function public.vendor_item_guard();
create function public.vendor_operation_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'Start in draft'; end if;
    if new.kind = 'forward' and not exists(select 1 from vendor_items i join vendor_brands b on b.id=i.brand_id join vendor_partners v on v.id=b.vendor_id where i.id=new.item_id and v.status='approved' and i.stock>=new.quantity and i.stock_at>=now()-interval '24 hours') then
      raise exception 'Forwarding draft requires approved partner and fresh available inventory';
    end if;
    new.reviewed_at := null; new.reviewed_by := null;
  else
    if old.status <> 'draft' or new.status <> 'reviewed' or (old.item_id, old.kind, old.reference, old.quantity, old.amount_paise) is distinct from (new.item_id,new.kind,new.reference,new.quantity,new.amount_paise) then
      raise exception 'Only review a draft unchanged';
    end if;
    if new.kind = 'forward' and not exists(select 1 from vendor_items i join vendor_brands b on b.id=i.brand_id join vendor_partners v on v.id=b.vendor_id where i.id=new.item_id and v.status='approved' and i.stock>=new.quantity and i.stock_at>=now()-interval '24 hours') then
      raise exception 'Review requires approved partner and fresh stock; this is not a reservation';
    end if;
    new.reviewed_at := now(); new.reviewed_by := auth.uid();
  end if;
  return new;
end $$;
create trigger vendor_operation_guard before insert or update on public.vendor_operations for each row execute function public.vendor_operation_guard();
commit;
),
  quantity int not null check (quantity between 1 and 999999),
  amount_paise bigint not null default 0 check (amount_paise between 0 and 999999999),
  status text not null default 'draft' check (status in ('draft','recorded','reviewed')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(item_id,kind,reference),
  check (kind <> 'forward' or amount_paise = 0),
  check (kind not in ('sale','settlement') or amount_paise > 0),
  check (status <> 'reviewed' or (reviewed_at is not null and reviewed_by is not null))
);
-- Admin-only permissions; never inherit staff or anonymous access.
do $$
declare t text;
begin
  foreach t in array array['vendor_partners','vendor_brands','vendor_items','vendor_operations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy admin_only on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
revoke update on public.vendor_brands from authenticated;
create function public.vendor_partner_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if new.status = 'approved' then
    if new.model <> 'own' and (length(btrim(new.agreement_ref)) = 0 or not new.media_permission) then
      raise exception 'A verified agreement and media permission are required';
    end if;
    if tg_op = 'INSERT' then raise exception 'Create a draft first'; end if;
    if old.status <> 'approved' or (old.model,old.agreement_ref,old.media_permission) is distinct from (new.model,new.agreement_ref,new.media_permission) then
      new.approved_at := now(); new.approved_by := auth.uid();
    else
      new.approved_at := old.approved_at; new.approved_by := old.approved_by;
    end if;
  else
    new.approved_at := null; new.approved_by := null;
  end if;
  return new;
end $$;
create trigger vendor_partner_guard before insert or update on public.vendor_partners for each row execute function public.vendor_partner_guard();
create function public.vendor_item_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if not exists(select 1 from vendor_brands b join vendor_partners v on v.id=b.vendor_id where b.id=new.brand_id and v.status='approved') then
    raise exception 'Approve the supplier and its media permission first';
  end if;
  if tg_op = 'UPDATE' and (new.brand_id,new.sku) is distinct from (old.brand_id,old.sku) then raise exception 'SKU and brand are immutable'; end if;
  if exists(select 1 from products p where upper(btrim(p.sku))=new.sku) then raise exception 'SKU already exists in current store'; end if;
  if tg_op = 'INSERT' or new.stock is distinct from old.stock or new.stock_at is distinct from old.stock_at then new.stock_at := now(); end if;
  return new;
end $$;
create trigger vendor_item_guard before insert or update on public.vendor_items for each row execute function public.vendor_item_guard();
create function public.vendor_operation_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'Start in draft'; end if;
    if new.kind = 'forward' and not exists(select 1 from vendor_items i join vendor_brands b on b.id=i.brand_id join vendor_partners v on v.id=b.vendor_id where i.id=new.item_id and v.status='approved' and i.stock>=new.quantity and i.stock_at>=now()-interval '24 hours') then
      raise exception 'Forwarding draft requires approved partner and fresh available inventory';
    end if;
    new.reviewed_at := null; new.reviewed_by := null;
  else
    if old.status <> 'draft' or new.status <> 'reviewed' or (old.item_id, old.kind, old.reference, old.quantity, old.amount_paise) is distinct from (new.item_id,new.kind,new.reference,new.quantity,new.amount_paise) then
      raise exception 'Only review a draft unchanged';
    end if;
    new.reviewed_at := now(); new.reviewed_by := auth.uid();
  end if;
  return new;
end $$;
create trigger vendor_operation_guard before insert or update on public.vendor_operations for each row execute function public.vendor_operation_guard();
commit;
