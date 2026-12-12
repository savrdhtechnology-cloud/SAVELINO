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
