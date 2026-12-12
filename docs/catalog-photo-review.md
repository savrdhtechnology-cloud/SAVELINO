# Catalogue photo review

The `feat/catalog-photo-review` Vercel preview enables the photo review automatically. Set `SAVLINO_CATALOG_REVIEW=1` to enable it locally. The three existing blouse listings use the model portrait as the cover and show only the new model and product views in the gallery. Vercel production serves the approved catalogue photos. Product IDs, descriptions, prices, and variants come from the existing database.

Run `supabase/migrations/009_catalog_review_drafts.sql` on the preview database after deploying the assets. The migration creates seven Designer Blouses drafts with suggested prices from the handoff. A repeated run leaves existing slugs and any staff edits alone. The drafts can be reviewed in CRM Products. They remain outside the public shop.

| Listing | Review required |
| --- | --- |
| Rani Pink Pearl Scallop | Check the supplied neckline, deep back and pearl sleeves against the original. |
| Mirror Work Multicolour | Verify the multicolour pattern and neckline against the garment. The preview includes a generated model portrait based on the supplied front view. |
| Peacock Blue Gold Tassel | Replace the supplied sleeved concept with a sleeveless garment matching the gold shoulder tassels and back cord on the existing listing. |
| Crimson Blossom | The supplied front view leads the Coming Soon card and the gallery includes all four supplied views. |
| Peacock Blue Floral Embroidered, Ivory Mirror Work, Maroon Floral Embroidered | Obtain full-resolution individual photos. Verify fabric and compare the maroon motif with Crimson Gold before keeping both. |
| Royal Pink Embroidered, Crimson Gold Embroidered, Magenta Mirror Work | Verify the front concept and obtain model, back and side views. |

Before publishing, confirm the garment and use four separate high-resolution photos (adult model, front hanger, back hanger and side hanger). Use the original SAVLINO brand lockup in `public/branding/savlino-logo-lockup-alpha.png` for the verified hanger photography. Confirm the draft fabric, sizes, SKU, inventory and fulfilment details in CRM.

## Crimson Zari Bloom and Royal Sapphire Zari

The review branch serves the two draft galleries at `/studio/catalog-drafts`. Each references the model portrait followed by front, back and side views. The hanger views are AI product illustrations aligned to the supplied front reference and carry the existing SAVLINO brand lockup. Confirm both sets against the actual garments, particularly the crimson material and embroidery, before publication.

Apply `supabase/migrations/010_designer_blouse_drafts.sql` to the preview database once its Designer Blouses category exists. It creates the two draft rows and their photo galleries without changing any existing slug. The supplied prices are ₹3,299 and ₹3,499. S, M, L and XL are proposed sizes. Confirm sizes, fabric, inventory and dispatch dates before publication.

## Floral V-neck drafts

Four additional draft galleries are included on the same review page. The supplied front references guide the black, magenta, royal blue and emerald concepts. Each has a model portrait and three branded hanger views. Back construction is illustrative because the references show only the front. ₹3,299 is the proposed price for each draft, based on the existing embroidered-blouse range.

Use `supabase/migrations/011_floral_v_neck_drafts.sql` to add these four records to a preview catalogue with the Designer Blouses category. Verify material, sizing and back construction against the physical garments before publication.
