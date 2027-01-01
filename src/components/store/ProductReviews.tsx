import Link from "next/link";
import type { PublishedProductReview } from "@/lib/product-reviews";

export function ProductReviews({ slug, reviews }: { slug: string; reviews: PublishedProductReview[] }) {
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : null;
  return (
    <section id="customer-reviews" aria-labelledby="customer-reviews-title" className="scroll-mt-28 border-t border-gold/10 py-10 md:py-14">
      <div className="mx-auto max-w-[1180px] px-5 md:px-10">
        <p className="eyebrow">Customer feedback</p>
        <h2 id="customer-reviews-title" className="mt-2 font-display text-3xl text-ivory">Customer reviews</h2>
        <div className="mt-5 rounded-2xl border border-gold/20 bg-noir-soft p-5 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              {average !== null && <p className="text-lg text-gold" aria-label={`Average rating ${average.toFixed(1)} out of 5`}>{average.toFixed(1)} / 5</p>}
              <p className="text-sm text-ivory/70">{reviews.length === 0 ? "No published reviews yet." : `${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}`}</p>
              {reviews.length === 0 && <p className="mt-1 text-sm text-ivory/65">Be the first to share your experience.</p>}
            </div>
            <Link href={`/contact?topic=feedback&product=${encodeURIComponent(slug)}`} className="inline-flex rounded-full border border-gold/50 px-5 py-3 text-xs font-medium uppercase tracking-[0.18em] text-gold hover:bg-gold hover:text-noir">Share feedback</Link>
          </div>
          {reviews.length > 0 && <ul className="mt-5 divide-y divide-gold/15">
            {reviews.map(review => <li key={review.id} className="py-4">
              <p className="text-sm text-gold" aria-label={`${review.rating} out of 5 stars`}><span aria-hidden="true">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ivory/85">{review.text}</p>
              <p className="mt-2 text-xs text-ivory/60">{review.author}</p>
            </li>)}
          </ul>}
        </div>
      </div>
    </section>
  );
}
