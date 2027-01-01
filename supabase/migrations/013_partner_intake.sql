-- Additive partner-intake workflow. Apply only after reviewing migration 012.
begin;
create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check(length(btrim(business_name)) between 2 and 120),
  business_key text not null,
  contact_name text not null check(length(btrim(contact_name)) between 2 and 80),
  email text not null check(length(email) between 5 and 254),
  phone text not null check(phone ~ '^[0-9]{8,15}$'),
  category text not null check(category in ('sarees','blouses','apparel','fabric','accessories','other')),
  city text not null check(length(btrim(city)) between 2 and 80),
  website text not null default '' check(length(website)<=500),
  catalog_link text not null default '' check(length(catalog_link)<=500),
  relationship text not null check(relationship in ('reseller','wholesale','dropship','private_label')),
  fulfillment text not null check(fulfillment in ('vendor','savlino','discuss')),
  consent_version text not null check(consent_version='partner-intake-v1'),
  consent_at timestamptz not null default now(),
  status text not null default 'new' check(status in ('new','reviewed','declined','converted')),
  review_note text not null default '' check(length(review_note)<=500),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  vendor_id uuid unique references public.vendor_partners(id),
  created_at timestamptz not null default now(),
  unique (business_key,email), unique(business_key,phone),
  check ((status='converted')=(vendor_id is not null)),
  check (status='new' or (reviewed_at is not null and reviewed_by is not null))
);
create index partner_application_time_idx on public.partner_applications(created_at);
create index partner_application_email_time_idx on public.partner_applications(email,created_at);
create index partner_application_phone_time_idx on public.partner_applications(phone,created_at);
alter table public.partner_applications enable row level security;
revoke all on public.partner_applications from public, anon, authenticated;
grant select on public.partner_applications to authenticated;
create policy partner_application_admin_read on public.partner_applications for select to authenticated using(public.is_admin());

-- Public intake has EXECUTE only, never table insert/read. No promise of approval.
-- Advisory lock serializes dedup and bounded intake (not a public brute-force lookup).
create function public.submit_partner_application(payload jsonb) returns boolean
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  business text:=btrim(coalesce(payload->>'business_name',''));
  business_norm text:=lower(regexp_replace(btrim(coalesce(payload->>'business_name','')),'\s+',' ','g'));
  contact text:=btrim(coalesce(payload->>'contact_name',''));
  mail text:=lower(btrim(coalesce(payload->>'email','')));
  mobile text:=regexp_replace(coalesce(payload->>'phone',''),'[^0-9]','','g');
  cat text:=coalesce(payload->>'category','');
  loc text:=btrim(coalesce(payload->>'city',''));
  site text:=btrim(coalesce(payload->>'website',''));
  catalog text:=btrim(coalesce(payload->>'catalog_link',''));
  relation text:=coalesce(payload->>'relationship','');
  fulfill text:=coalesce(payload->>'fulfillment','');
begin
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>5000 then raise exception 'Invalid application'; end if;
  if coalesce(payload->>'trap','')<>'' then raise exception 'Invalid application'; end if;
  if coalesce(payload->>'consent','')<>'true' then raise exception 'Consent is required'; end if;
  if length(mobile)=12 and left(mobile,2)='91' then mobile:=substr(mobile,3); end if;
  if length(business) not between 2 and 120 or length(contact) not between 2 and 80 or length(loc) not between 2 and 80
     or business ~ '[[:cntrl:]]' or contact ~ '[[:cntrl:]]' or loc ~ '[[:cntrl:]]'
     or length(mail) not between 5 and 254 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     or length(coalesce(payload->>'phone',''))>24 or coalesce(payload->>'phone','') !~ '^[+0-9 ()-]+$' or mobile !~ '^[0-9]{8,15}$'
     or cat not in ('sarees','blouses','apparel','fabric','accessories','other')
     or relation not in ('reseller','wholesale','dropship','private_label')
     or fulfill not in ('vendor','savlino','discuss') then raise exception 'Please check required fields'; end if;
  if length(site)>500 or length(catalog)>500 or (site<>'' and site !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}([/?#][^[:space:][:cntrl:]]*)?$')
     or (catalog<>'' and catalog !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}([/?#][^[:space:][:cntrl:]]*)?$') then raise exception 'Use a valid HTTPS website or catalogue link'; end if;
  perform pg_advisory_xact_lock(825603,1);
  if exists(select 1 from public.partner_applications where business_key=business_norm and (email=mail or phone=mobile)) then return true; end if;
  if (select count(*) from public.partner_applications where created_at>now()-interval '1 hour')>=60
     or (select count(*) from public.partner_applications where created_at>now()-interval '1 day' and (email=mail or phone=mobile))>=5 then raise exception 'Intake is busy; please try later'; end if;
  insert into public.partner_applications(business_name,business_key,contact_name,email,phone,category,city,website,catalog_link,relationship,fulfillment,consent_version)
    values(business,business_norm,contact,mail,mobile,cat,loc,site,catalog,relation,fulfill,'partner-intake-v1');
  return true;
end $$;
revoke all on function public.submit_partner_application(jsonb) from public;
grant execute on function public.submit_partner_application(jsonb) to anon, authenticated;

-- Admin review and conversion only through this audited transaction. No direct table mutation.
create function public.review_partner_application(application_id uuid, decision text, note text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare a public.partner_applications; linked uuid;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if decision not in ('review','decline','convert') or length(btrim(coalesce(note,''))) not between 2 and 500 then raise exception 'Record a review note'; end if;
  select * into a from public.partner_applications where id=application_id for update;
  if not found then raise exception 'Application unavailable'; end if;
  if decision='review' and a.status='new' then
    update public.partner_applications set status='reviewed',review_note=btrim(note),reviewed_by=auth.uid(),reviewed_at=now() where id=a.id;
  elsif decision='decline' and a.status in ('new','reviewed') then
    update public.partner_applications set status='declined',review_note=btrim(note),reviewed_by=auth.uid(),reviewed_at=now() where id=a.id;
  elsif decision='convert' and a.status='reviewed' then
    if exists(select 1 from public.vendor_partners where lower(regexp_replace(btrim(name),'\s+',' ','g'))=a.business_key) then
      raise exception 'A vendor with this business name already exists; review the existing vendor manually';
    end if;
    insert into public.vendor_partners(name,model,status) values(a.business_name,a.relationship,'draft') returning id into linked;
    update public.partner_applications set status='converted',vendor_id=linked,review_note=btrim(note),reviewed_by=auth.uid(),reviewed_at=now() where id=a.id;
  else raise exception 'This decision is not permitted in the current state'; end if;
  return linked;
end $$;
revoke all on function public.review_partner_application(uuid,text,text) from public, anon;
grant execute on function public.review_partner_application(uuid,text,text) to authenticated;
commit;
