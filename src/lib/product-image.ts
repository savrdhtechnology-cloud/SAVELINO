import type { Product, ProductImage } from "@/lib/data/types";

/**
 * Cover for a product tile — the first of the ranked images.
 */
export function productCover(images: ProductImage[]) {
  // The catalogue loader puts the admin-selected storefront cover first.
  const [cover] = images;
  const second = images.find((image) => image.url && image.url !== cover?.url);
  const landscape = !!cover?.width && !!cover?.height && cover.width > cover.height;
  const fit = cover?.kind === "creative" || landscape ? "50% 50%" : "50% 30%";
  return { cover, second, fit };
}

/** First live product in a category with at least one image — used for homepage showcase sections. */
export function showcaseProduct(products: Product[], categoryId?: string): Product | undefined {
  if (!categoryId) return undefined;
  return products.find((p) => p.category_id === categoryId && p.images.length > 0);
}

/**
 * Widest landscape photo among a category's live products — for a full-bleed hero banner the
 * bundled collection thumbnails (896px wide) stretch and blur, but a product's combined creative
 * (1536px) or a wide raw photo holds up at full screen width.
 */
export function heroPhoto(products: Product[], categoryId?: string): ProductImage | undefined {
  if (!categoryId) return undefined;
  let best: ProductImage | undefined;
  for (const p of products) {
    if (p.category_id !== categoryId) continue;
    for (const img of p.images) {
      const landscape = img.width && img.height ? img.width > img.height : img.kind === "creative";
      if (!landscape) continue;
      if (!best || (img.width ?? 0) > (best.width ?? 0)) best = img;
    }
  }
  return best;
}

/** All public gallery media, without repeating identical image URLs. */
export function productGalleryImages(product: Pick<Product, "images" | "gallery">, color = ""): ProductImage[] {
  const seen = new Set<string>();
  const all = [...(product.gallery ?? []), ...product.images].filter(image => {
    if (!image.url?.trim() || seen.has(image.url)) return false;
    seen.add(image.url);
    return true;
  });
  if (!color) return all;
  return [...all.filter(image => image.color === color), ...all.filter(image => image.color !== color)];
}

/** Keep the approved cover; prefer a distinct real product photo on hover. */
export function productTileMedia(product: Pick<Product, "images" | "gallery">) {
  const { cover, fit } = productCover(product.images);
  const alternatives = productGalleryImages(product).filter(image => image.url !== cover?.url);
  const second = alternatives.find(image => image.kind !== "creative") ?? alternatives[0];
  return { cover, fit, second, secondFit: second ? productCover([second]).fit : undefined };
}
