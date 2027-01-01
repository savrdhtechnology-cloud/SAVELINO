import type { ProductImage } from "./types";

const REVIEW_PHOTOS: Record<string, ReadonlyArray<readonly [file: string, width: number, height: number]>> = {
  "crimson-blossom": [
    ["01-front.webp", 1122, 1402],
    ["02-back.webp", 1122, 1402],
    ["03-left-angle.webp", 1122, 1402],
    ["04-right-angle.webp", 1122, 1402],
  ],
  "rani-pink-pearl-scallop-blouse": [
    ["model-cover.webp", 880, 1100],
    ["01-front.webp", 1100, 733],
    ["02-back.webp", 1100, 733],
    ["03-angle.webp", 1100, 733],
  ],
  "mirror-work-multicolour-blouse": [
    ["model-cover.webp", 880, 1100],
    ["01-front.webp", 800, 900],
    ["02-back.webp", 800, 900],
    ["03-left-angle.webp", 800, 900],
    ["04-right-angle.webp", 800, 900],
  ],
  "peacock-blue-gold-tassel-blouse": [
    ["model-cover.webp", 880, 1100],
    ["01-front.webp", 800, 900],
    ["02-back.webp", 800, 900],
    ["03-left-angle.webp", 800, 900],
  ],
};

/** Approved catalogue galleries for the products in the photo review. */
export function reviewImagesFor(slug: string, productId: string): ProductImage[] {
  const isReviewDeployment = process.env.VERCEL_ENV === "preview"
    && process.env.VERCEL_GIT_COMMIT_REF === "feat/catalog-photo-review";
  const isLocalReview = !process.env.VERCEL_ENV && process.env.SAVLINO_CATALOG_REVIEW === "1";
  if (process.env.VERCEL_ENV !== "production" && !isReviewDeployment && !isLocalReview) return [];

  return approvedCataloguePhotos(slug, productId);
}

/** Existing approved photographs. For a curated showcase only; gallery deployment gating remains unchanged. */
export function approvedCataloguePhotos(slug: string, productId: string): ProductImage[] {
  return (REVIEW_PHOTOS[slug] ?? []).map(([file, width, height], position) => ({
    id: `catalog-review-${slug}-${position}`,
    product_id: productId,
    url: `/products/catalog-review/${slug}/${file}`,
    position,
    width,
    height,
    kind: "photo",
  }));
}
