-- Existing exact functions were extracted directly from repository source; assert public draft rejection and normal merchant checkout.
revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon,authenticated;
create trigger fixture_order_stock after insert or update on public.orders for each row execute function public.order_stock();
select set_config('fixture.mapped_product',(select product_id::text from public.vendor_listing_drafts limit 1),false);
select set_config('fixture.own_product',(select id::text from public.products where sku='EXISTING-SKU'),false);
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$
declare customer jsonb:='{"name":"Fixture Shopper","phone":"9999990002","email":"shopper@example.invalid","address":"Fixture test lane","city":"Bhopal","state":"MP","pincode":"462001"}';
declare q jsonb;
begin
  begin
    perform public.place_order(jsonb_build_object('customer',customer,'payment','cod','items',jsonb_build_array(jsonb_build_object('productId',current_setting('fixture.mapped_product'),'qty',1))));
    assert false,'mapped vendor draft checkout accepted';
  exception when raise_exception then
    assert sqlerrm='A piece in your bag is no longer available','unexpected rejection: '||sqlerrm;
  end;
  q:=public.place_order(jsonb_build_object('customer',customer,'payment','cod','items',jsonb_build_array(jsonb_build_object('productId',current_setting('fixture.own_product'),'qty',1))));
  assert (q->>'total')::int=101 and q->>'orderNo' like 'FIX%','ordinary merchant checkout changed';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.orders)=1 and (select count(*) from public.payments)=1,'unexpected actual fixture allocation or payment';
  assert exists(select 1 from public.products where sku='EXISTING-SKU' and stock=9 and status='live'),'ordinary stock movement failed';
  assert exists(select 1 from public.products where id=current_setting('fixture.mapped_product')::uuid and stock=0 and status='draft'),'mapped product was altered';
  assert (select count(*) from public.vendor_operations)=1,'vendor operation unexpectedly generated';
end $$;
