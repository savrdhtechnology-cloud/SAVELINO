import Image from "next/image";
import Link from "next/link";
import { TiltCard } from "@/components/ui/TiltCard";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { expectedLabel } from "@/components/store/ProductCard";
import { productCover } from "@/lib/product-image";
import { inr, type Product } from "@/lib/data/types";

/** One product as a leaning photo tile — everything shown (name, line, price, colours, status) comes from the product itself. */
export function StyleTile({ product, priority }: { product: Product; priority?: boolean }) {
  const selected = productCover(product.images);
  const photo = selected.cover?.kind === "creative" ? product.images.find((img) => img.kind !== "creative") : undefined;
  const { cover, fit } = photo ? productCover([photo]) : selected;
  const soon = product.status === "upcoming";
  return (
    <TiltCard className="h-full rounded-2xl">
      <Link href={`/shop/${product.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gold/25 bg-noir-soft transition-colors duration-500 hover:border-gold/70">
        <div className="relative aspect-[4/5] overflow-hidden bg-noir">
          {cover ? (
            <Image quality={85} src={cover.url} alt={product.name} fill priority={priority} sizes="(min-width: 1024px) 24vw, (min-width: 640px) 33vw, 48vw" className={`${cover.kind === "creative" || (!!cover.width && !!cover.height && cover.width > cover.height) ? "object-contain" : "object-cover"} transition-transform duration-700 motion-safe:group-hover:scale-[1.025]`} style={{ objectPosition: fit }} />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center font-display text-6xl italic text-gold/25">S</span>
          )}
          {soon && <span className="absolute left-3 top-3 rounded-full bg-gold px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-noir">Coming soon</span>}
        </div>
        <div className="flex flex-1 flex-col border-t border-gold/15 p-3 sm:p-4">
          <h3 className="line-clamp-2 min-h-[2.4em] font-display text-lg leading-tight text-ivory md:text-2xl">{product.name}</h3>
          <p className="mt-1 min-h-[1.5em] line-clamp-1 text-[0.82rem] text-ivory/80">{product.subtitle || "\u00a0"}</p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
            <span className="text-base font-semibold text-gold">{inr(product.price)}</span>
            {soon ? (
              <span className="text-[0.7rem] uppercase tracking-[0.16em] text-gold-light">{expectedLabel(product.expected_at) ? `Estimated dispatch ${expectedLabel(product.expected_at)}` : "Dispatch date to be confirmed"}</span>
            ) : (
              product.colors.length > 0 && (
                <span className="flex -space-x-1" aria-label={`${product.colors.length} colours`}>
                  {product.colors.slice(0, 5).map((c) => (
                    <span key={c.name} title={c.name} className="h-4 w-4 rounded-full border border-noir ring-1 ring-gold/40" style={{ background: c.hex }} />
                  ))}
                </span>
              )
            )}
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}

/** "Shop by style": a grid of real products. Hidden when there are none. */
export function StyleTiles({ products, limit = 8, eyebrow = "Shop by style", title = "Find your blouse", intro, href = "/shop", id = "styles" }: { products: Product[]; limit?: number; eyebrow?: string; title?: string; intro?: string; href?: string; id?: string }) {
  if (products.length === 0) return null;
  const shown = products.slice(0, limit);
  return (
    <section id={id} aria-label={title} className="relative scroll-mt-[calc(var(--header-h)+var(--announce-h,0px))] bg-noir py-14 md:py-20">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-end">
          <SectionHeading eyebrow={eyebrow} title={title} intro={intro} />
          {products.length > limit && (
            <Reveal>
              <Link href={href} className="group inline-flex shrink-0 items-center gap-4 text-[0.74rem] uppercase tracking-[0.3em] text-gold">
                <span className="h-px w-10 bg-gold transition-all duration-500 group-hover:w-16" />
                View all {products.length}
              </Link>
            </Reveal>
          )}
        </div>
        <ul className="mt-9 flex flex-wrap justify-center gap-3 md:gap-5">
          {shown.map((p, i) => (
            <li key={p.id} className={`w-[calc(50%-0.375rem)] max-w-[320px] sm:w-[calc(33.333%-0.85rem)] lg:w-[calc(25%-1rem)] ${shown.length === 5 ? "xl:w-[calc(20%-1rem)]" : ""}`}>
              <Reveal className="h-full" delay={(i % 4) * 0.06} y={20}>
                <StyleTile product={p} />
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
