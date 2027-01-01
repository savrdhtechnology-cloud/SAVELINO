/** Only intentionally published, customer-consented review text belongs here.
 * This lives in the existing public settings JSON; never put contact details or order data here.
 */
export type PublishedProductReview = { id: string; slug: string; author: string; rating: number; text: string };

export function sanitizeProductReviews(value: unknown): PublishedProductReview[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const reviews: PublishedProductReview[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.id !== "string" || !r.id || seen.has(r.id) ||
        typeof r.slug !== "string" || !/^[a-z0-9-]{1,180}$/.test(r.slug) ||
        typeof r.author !== "string" || !r.author.trim() || r.author.length > 80 ||
        typeof r.text !== "string" || !r.text.trim() || r.text.length > 1500 ||
        typeof r.rating !== "number" || !Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) continue;
    seen.add(r.id);
    reviews.push({ id: r.id.slice(0, 100), slug: r.slug, author: r.author.trim(), text: r.text.trim(), rating: r.rating });
    if (reviews.length >= 300) break;
  }
  return reviews;
}
