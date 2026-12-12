-- Import catalogue candidates as drafts. Existing products are preserved.
-- Apply to the preview database after the matching image assets are deployed.
begin;

with draft_products(slug, name, price) as (
  values
    ('crimson-blossom', 'Crimson Blossom', 1499),
    ('peacock-blue-floral-embroidered', 'Peacock Blue Floral Embroidered', 3299),
    ('ivory-mirror-work', 'Ivory Mirror Work', 2999),
    ('maroon-floral-embroidered', 'Maroon Floral Embroidered', 3499),
    ('royal-pink-embroidered', 'Royal Pink Embroidered', 3299),
    ('crimson-gold-embroidered', 'Crimson Gold Embroidered', 3499),
    ('magenta-mirror-work', 'Magenta Mirror Work', 2999)
),
inserted_products as (
  insert into public.products (slug, name, price, category_id, status)
  select draft.slug, draft.name, draft.price,
    (select id from public.categories where slug = 'designer-blouses'), 'draft'
  from draft_products draft
  on conflict (slug) do nothing
  returning id, slug
),
draft_photos(slug, url, position, width, height) as (
  values
    ('crimson-blossom', '/products/catalog-review/crimson-blossom/01-front.webp', 0, 1122, 1402),
    ('crimson-blossom', '/products/catalog-review/crimson-blossom/02-back.webp', 1, 1122, 1402),
    ('crimson-blossom', '/products/catalog-review/crimson-blossom/03-left-angle.webp', 2, 1122, 1402),
    ('crimson-blossom', '/products/catalog-review/crimson-blossom/04-right-angle.webp', 3, 1122, 1402),
    ('peacock-blue-floral-embroidered', '/products/catalog-review/peacock-blue-floral-embroidered/01-model.webp', 0, 378, 250),
    ('peacock-blue-floral-embroidered', '/products/catalog-review/peacock-blue-floral-embroidered/02-front.webp', 1, 378, 250),
    ('peacock-blue-floral-embroidered', '/products/catalog-review/peacock-blue-floral-embroidered/03-angle.webp', 2, 378, 250),
    ('peacock-blue-floral-embroidered', '/products/catalog-review/peacock-blue-floral-embroidered/04-back.webp', 3, 378, 250),
    ('ivory-mirror-work', '/products/catalog-review/ivory-mirror-work/01-model.webp', 0, 378, 250),
    ('ivory-mirror-work', '/products/catalog-review/ivory-mirror-work/02-front.webp', 1, 378, 250),
    ('ivory-mirror-work', '/products/catalog-review/ivory-mirror-work/03-angle.webp', 2, 378, 250),
    ('ivory-mirror-work', '/products/catalog-review/ivory-mirror-work/04-back.webp', 3, 378, 250),
    ('maroon-floral-embroidered', '/products/catalog-review/maroon-floral-embroidered/01-model.webp', 0, 378, 250),
    ('maroon-floral-embroidered', '/products/catalog-review/maroon-floral-embroidered/02-front.webp', 1, 378, 250),
    ('maroon-floral-embroidered', '/products/catalog-review/maroon-floral-embroidered/03-angle.webp', 2, 378, 250),
    ('maroon-floral-embroidered', '/products/catalog-review/maroon-floral-embroidered/04-back.webp', 3, 378, 250),
    ('royal-pink-embroidered', '/products/catalog-review/royal-pink-embroidered/hanger-front.webp', 0, 1100, 1005),
    ('crimson-gold-embroidered', '/products/catalog-review/crimson-gold-embroidered/hanger-front.webp', 0, 1100, 1100),
    ('magenta-mirror-work', '/products/catalog-review/magenta-mirror-work/hanger-front.webp', 0, 1100, 1100)
)
insert into public.product_images (product_id, url, position, width, height, kind)
select product.id, photo.url, photo.position, photo.width, photo.height, 'photo'
from inserted_products product
join draft_photos photo using (slug);

commit;
