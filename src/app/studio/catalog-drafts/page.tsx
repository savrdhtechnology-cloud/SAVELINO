import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGallery } from "@/components/store/ProductDetail";
import { inr, type ProductImage } from "@/lib/data/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Designer blouse drafts",
  robots: { index: false, follow: false },
};

const drafts = [
  {
    slug: "crimson-zari-bloom",
    name: "Crimson Zari Bloom",
    price: 3299,
    description: "Gold floral embroidery, an embellished sweetheart neckline and a back dori with tassels.",
    colour: "Crimson red",
  },
  {
    slug: "royal-sapphire-zari",
    name: "Royal Sapphire Zari",
    price: 3499,
    description: "Gold floral embroidery, a decorative sweetheart neckline, embellished sleeves and hem, and a tassel tie.",
    colour: "Royal blue",
  },
  {
    slug: "noir-floral-v-neck",
    name: "Noir Floral V-Neck",
    price: 3299,
    description: "Gold floral embroidery, a deep V-neck and short puff sleeves.",
    colour: "Black",
  },
  {
    slug: "magenta-floral-v-neck",
    name: "Magenta Floral V-Neck",
    price: 3299,
    description: "Gold floral embroidery, a deep V-neck and short puff sleeves.",
    colour: "Magenta",
  },
  {
    slug: "sapphire-floral-v-neck",
    name: "Sapphire Floral V-Neck",
    price: 3299,
    description: "Gold floral embroidery, a deep V-neck and short puff sleeves.",
    colour: "Royal blue",
  },
  {
    slug: "emerald-floral-v-neck",
    name: "Emerald Floral V-Neck",
    price: 3299,
    description: "Gold floral embroidery, a deep V-neck and short puff sleeves.",
    colour: "Emerald green",
  },
];

export default function CatalogueDraftsPage() {
  const preview = process.env.VERCEL_ENV === "preview"
    && process.env.VERCEL_GIT_COMMIT_REF === "feat/catalog-photo-review";
  const localReview = !process.env.VERCEL_ENV && process.env.SAVLINO_CATALOG_REVIEW === "1";
  if (!preview && !localReview) notFound();

  return (
    <main className="mx-auto max-w-6xl px-5 pb-20 pt-32 md:px-10">
      <h1 className="font-display text-4xl text-ivory md:text-6xl">Designer blouse drafts</h1>
      <p className="mt-3 max-w-2xl text-ivory/75">
        AI-generated concept images for review. Confirm the actual garments, fabric and sizes before publishing.
      </p>
      <div className="mt-10 grid grid-cols-1 gap-12 md:grid-cols-2">
        {drafts.map((product) => {
          const images: ProductImage[] = ["model", "front", "back", "side"].map((view, position) => ({
            id: `${product.slug}-${view}`,
            product_id: product.slug,
            url: `/products/designer-drafts/${product.slug}/0${position + 1}-${view}.webp`,
            position,
            width: position === 0 ? 900 : product.slug.endsWith("-v-neck") ? 768 : 724,
            height: position === 0 ? 1125 : product.slug.endsWith("-v-neck") ? 768 : 724,
            kind: "photo",
          }));
          return (
            <article key={product.slug} className="min-w-0 space-y-4" aria-labelledby={product.slug}>
              <ProductGallery product={{ name: product.name, images }} />
              <h2 id={product.slug} className="font-display text-3xl text-ivory">{product.name}</h2>
              <p className="font-medium text-gold">{inr(product.price)} proposed</p>
              <p className="text-ivory/75">{product.colour} · {product.description}</p>
            </article>
          );
        })}
      </div>
    </main>
  );
}
