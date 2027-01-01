-- Disposable CI schema matching exact merchant checkout function references, no production access.
alter table public.products add column if not exists sizes jsonb not null default '[]';
alter table public.products add column if not exists colors jsonb not null default '[]';
alter table public.products add column if not exists expected_at timestamptz;
alter table public.products add column if not exists preorder_qty integer not null default 0;
create table public.settings(id int primary key,data jsonb);
insert into public.settings values(1,'{"commerce":{"shippingFee":0,"freeShippingAbove":0,"codEnabled":true,"orderPrefix":"FIX"}}');
create table public.customers(id uuid primary key default gen_random_uuid(),name text,phone text unique,email text,city text,state text);
create table public.orders(id uuid primary key default gen_random_uuid(),order_no text,customer_id uuid,customer_name text,phone text,email text,address text,city text,state text,pincode text,notes text,items jsonb,subtotal int,shipping int,total int,payment_method text,status text,preorder_state text,user_id uuid);
create table public.payments(id uuid primary key default gen_random_uuid(),order_id uuid,method text,amount int,reference text);
