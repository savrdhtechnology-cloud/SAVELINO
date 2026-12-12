import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";

export type PublicReview = { id: string; author: string; rating: number; text: string; source: "Google" | "Website"; url?: string };

export function CustomerReviews({ reviews = [], googleUrl }: { reviews?: PublicReview[]; googleUrl?: string }) {
  const valid = reviews.filter(r => r.rating >= 1 && r.rating <= 5 && r.text.trim());
  const google = valid.filter(r => r.source === "Google");
  const website = valid.filter(r => r.source === "Website");
  return <section id="customer-reviews" aria-labelledby="reviews-heading" className="mx-auto max-w-[1440px] px-5 py-12 md:px-10">
    <Reveal y={12}><p className="text-center text-xs font-semibold uppercase tracking-[.2em] text-[#896226]">Customer experiences</p><h2 id="reviews-heading" className="mt-3 text-center font-display text-3xl text-ivory md:text-4xl">Loved by our customers</h2><p className="mt-2 text-center text-sm text-ivory/80">Discover feedback from our community.</p></Reveal>
    <div className="mt-7 grid gap-4 md:grid-cols-2">
      {([{name:"Google",items:google},{name:"Website",items:website}] as const).map(group=><Reveal key={group.name} y={10}><div className="h-full rounded-2xl border border-gold/30 bg-noir-soft p-5 md:p-6">
        <h3 className="font-display text-xl text-ivory">{group.name === "Google" ? "Google Reviews" : "Customer Reviews"}</h3>
        {group.items.length ? <ul className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3">{group.items.map(r=><li key={r.id} className="w-[85%] shrink-0 snap-start rounded-xl border border-gold/25 p-4"><p className="font-semibold text-ivory">{r.author}</p><p className="my-2 text-[#a77b39]" aria-label={r.rating+" out of 5 stars"}>{"★".repeat(Math.round(r.rating))}{"☆".repeat(5-Math.round(r.rating))}</p><p className="text-sm leading-relaxed text-ivory/80">{r.text}</p>{r.url && <a href={r.url} className="mt-2 inline-block text-sm underline text-gold" rel="noreferrer" target="_blank">Original review</a>}</li>)}</ul> : <p className="mt-3 text-sm leading-relaxed text-ivory/80">{group.name === "Google" ? "Google reviews will appear here once our business profile is connected." : "Customer feedback will appear here when published."}</p>}
        {group.name === "Google" && googleUrl && <a href={googleUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex rounded-full border border-gold px-4 py-2 text-sm text-ivory">View on Google</a>}
        {group.name === "Website" && <Link href="/contact?topic=feedback" className="mt-4 inline-flex rounded-full bg-[#650d20] px-5 py-3 text-sm font-semibold text-[#fff8eb]">Share your feedback</Link>}
      </div></Reveal>)}
    </div>
  </section>;
}
