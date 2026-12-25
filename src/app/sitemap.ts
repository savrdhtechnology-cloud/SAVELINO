import type { MetadataRoute } from "next";
import { getLiveProducts, getUpcomingProducts, getVisibleCategories } from "@/lib/data/catalog-server";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [collections, liveProducts, upcomingProducts] = await Promise.all([
    getVisibleCategories(),
    getLiveProducts(),
    getUpcomingProducts(),
  ]);
  // Match catalogue visibility; do not advertise hidden categories to crawlers.
  const visibleIds = new Set(collections.map((c) => c.id));
  const products = [...new Map([
    ...upcomingProducts.filter((p) => !p.category_id || visibleIds.has(p.category_id)),
    ...liveProducts.filter((p) => p.category_id && visibleIds.has(p.category_id)),
  ].map((p) => [p.slug, p] as const)).values()];
  const staticRoutes = [
    "",
    "/collections",
    "/shop",
    "/lookbook",
    "/our-story",
    "/craftsmanship",
    "/custom-stitching",
    "/size-guide",
    "/faq",
    "/contact",
    "/shipping-returns",
    "/privacy",
    "/terms",
  ];
  return [
    ...staticRoutes.map((path) => ({
      url: `${site.url}${path}`,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.6,
    })),
    ...collections.map((c) => ({
      url: `${site.url}/collections/${c.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((p) => {
      const modified = new Date(p.updated_at ?? p.created_at);
      return {
        url: `${site.url}/shop/${p.slug}`,
        ...(Number.isFinite(modified.getTime()) ? { lastModified: modified } : {}),
        changeFrequency: "weekly" as const,
        priority: 0.9,
      };
    }),
  ];
}
