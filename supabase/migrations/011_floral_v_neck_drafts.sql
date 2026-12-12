-- Add four floral V-neck catalogue drafts without changing existing products.
begin;

with candidates(slug, name, subtitle, description, price, colors) as (
  values
    ('noir-floral-v-neck', 'Noir Floral V-Neck', 'Black with gold floral embroidery',
     'Gold floral embroidery, a deep V-neck and short puff sleeves.',
     3299, '[{"name":"Black","hex":"#151515"}]'::jsonb),
    ('magenta-floral-v-neck', 'Magenta Floral V-Neck', 'Magenta with gold floral embroidery',
     'Gold floral embroidery, a deep V-neck and short puff sleeves.',
     3299, '[{"name":"Magenta","hex":"#B30B62"}]'::jsonb),
    ('sapphire-floral-v-neck', 'Sapphire Floral V-Neck', 'Royal blue with gold floral embroidery',
     'Gold floral embroidery, a deep V-neck and short puff sleeves.',
     3299, '[{"name":"Royal blue","hex":"#163BA6"}]'::jsonb),
    ('emerald-floral-v-neck', 'Emerald Floral V-Neck', 'Emerald green with gold floral embroidery',
     'Gold floral embroidery, a deep V-neck and short puff sleeves.',
     3299, '[{"name":"Emerald green","hex":"#08654D"}]'::jsonb)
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
