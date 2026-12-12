-- Add two catalogue drafts without changing existing products.
begin;

with candidates(slug, name, subtitle, description, price, colors) as (
  values
    ('crimson-zari-bloom', 'Crimson Zari Bloom', 'Crimson red with gold floral zari',
     'Gold floral embroidery, an embellished sweetheart neckline and a back dori with tassels.',
     3299, '[{"name":"Crimson red","hex":"#A5142B"}]'::jsonb),
    ('royal-sapphire-zari', 'Royal Sapphire Zari', 'Royal blue with gold floral zari',
     'Gold floral embroidery, a decorative sweetheart neckline, embellished sleeves and hem, and a tassel tie.',
     3499, '[{"name":"Royal blue","hex":"#173E90"}]'::jsonb)
),
inserted as (
  insert into public.products (slug, name, subtitle, description, price, colors, category_id, status)
  select candidate.*, category.id, 'draft'
  from candidates candidate
  join public.categories category on category.slug = 'designer-blouses'
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.product_images (product_id, url, position, kind)
select product.id, '/products/designer-drafts/' || product.slug || '/' || photo.filename, photo.position, 'photo'
from inserted product
cross join (values ('01-model.webp', 0), ('02-front.webp', 1), ('03-back.webp', 2), ('04-side.webp', 3))
  as photo(filename, position);

commit;
