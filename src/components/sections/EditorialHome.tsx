import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { SplitHeadline } from "@/components/ui/SplitHeadline";
import { CategoryImage } from "@/components/ui/CategoryImage";
import type { CategoryCard } from "@/components/cinema/LuxuryCategoryCarousel";
import { CinemaIcon, type CinemaIconName } from "@/components/cinema/icons";
import { productCover } from "@/lib/product-image";
import { inr, type Product } from "@/lib/data/types";
import heritage from "@/assets/images/editorial-heritage.webp";
import blouses from "@/assets/images/blouses.webp";

const button = "inline-flex items-center justify-center rounded-full bg-[#650d20] px-6 py-3 text-sm font-semibold text-[#fff5e6] transition hover:bg-[#8a1a2b] focus-visible:outline-offset-4";
const heading = "font-display text-center text-3xl text-[#650d20] md:text-4xl";
const benefits: { icon: CinemaIconName; title: string }[] = [
  { icon: "fabric", title: "Premium fabrics" }, { icon: "fit", title: "Thoughtful fit" },
  { icon: "needle", title: "Custom stitching" }, { icon: "truck", title: "Pan India delivery" }
];

export function EditorialCategories({ items, products = [] }: { items: CategoryCard[]; products?: Product[] }) {
  if (!items.length && !products.length) return null;
  const picks = products.filter(p => p.images.some(img => img.kind !== "creative")).slice(0, 4);
  return <section aria-label="Shop by category" className="relative z-10 mx-auto -mt-5 max-w-[1440px] px-4 md:px-8">
    <ul className="editorial-category-list flex flex-wrap justify-center gap-x-5 gap-y-4 rounded-3xl bg-[#fff8eb] px-4 py-5 shadow-[0_12px_40px_-25px_#650d20] md:gap-x-7">
      {items.map((c,i) => <li key={c.slug} className="w-28 sm:w-32"><Reveal delay={Math.min(i,5)*0.07} y={12}>
        <Link href={c.href} prefetch={false} className="group block text-center text-sm font-semibold text-[#42101a]">
          <span className="relative mx-auto mb-3 block aspect-square w-24 overflow-hidden rounded-full border-2 border-[#d6ad65] sm:w-28">
            <CategoryImage src={c.image} alt={c.title} sizes="112px" className="object-cover object-top transition-transform duration-200 motion-safe:group-hover:scale-105" />
          </span>{c.title}
        </Link>
      </Reveal></li>)}
      {picks.map((p,i) => { const {cover} = productCover(p.images.filter(img => img.kind !== "creative")); return <li key={p.id} className="w-28 sm:w-32"><Reveal delay={Math.min(i,3)*0.06} y={8}><Link href={`/shop/${p.slug}`} prefetch={false} className="group block text-center text-sm font-semibold text-[#42101a]"><span className="relative mx-auto mb-2 block aspect-square w-24 overflow-hidden rounded-full border-2 border-[#d6ad65] bg-[#f0e4d2] sm:w-28">{cover && <Image quality={72} src={cover.url} alt={p.name} fill sizes="112px" className="object-cover object-center transition-transform duration-200 motion-safe:group-hover:scale-105"/>}</span><span className="block leading-snug group-hover:text-[#896226]">{p.name}</span><span className="mt-1 block text-xs font-semibold text-[#896226]">{inr(p.price)}</span></Link></Reveal></li>; })}
    </ul>
  </section>;
}

export function EditorialCollection({ products }: { products: Product[] }) {
  if (!products.length) return null;
  return <section className="mx-auto max-w-[1440px] px-4 py-10 md:px-8 md:py-14" aria-label="Our blouse collection">
    <Reveal><SplitHeadline text="Our Blouse Collection" className={heading}/><p className="mt-2 text-center text-sm text-[#694d43]">Choose your favourite design</p></Reveal>
    <ul className="editorial-product-list mt-7 flex flex-wrap justify-center gap-4">
      {products.slice(0,10).map((p,i) => {
        const selected = productCover(p.images);
        const photo = selected.cover?.kind === "creative" ? p.images.find(img=>img.kind !== "creative") : undefined;
        const {cover,fit}=photo ? productCover([photo]) : selected;
        return <li key={p.id} className="w-[calc(50%-0.5rem)] sm:w-[calc(33.333%-0.75rem)] lg:w-[calc(20%-0.8rem)] max-w-[270px]">
          <Reveal delay={(i%5)*0.07} y={16} className="h-full">
            <Link href={`/shop/${p.slug}`} prefetch={false} className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#e6d6bd] bg-[#fffaf2] transition hover:shadow-lg">
              <div className="relative aspect-[4/5] overflow-hidden bg-[#f0e4d2]">
                {cover ? <Image src={cover.url} alt={p.name} fill sizes="(min-width:1024px) 20vw, (min-width:640px) 33vw, 50vw" className={`transition-transform duration-200 motion-safe:group-hover:scale-[1.025] ${cover.kind==="creative" || (!!cover.width && !!cover.height && cover.width>cover.height) ? "object-contain" : "object-cover"}`} style={{objectPosition:fit}}/> : <span className="absolute inset-0 grid place-items-center font-display text-5xl text-[#a78045]">S</span>}
              </div>
              <div className="flex flex-1 flex-col gap-2 p-3"><h3 className="line-clamp-2 font-semibold leading-snug text-[#42101a]">{p.name}</h3><p className="mt-auto flex flex-wrap items-center gap-2 text-sm font-bold text-[#42101a]">{inr(p.price)}{p.compare_at_price && p.compare_at_price>p.price ? <del className="font-normal text-[#806e64]">{inr(p.compare_at_price)}</del>:null}</p></div>
            </Link>
          </Reveal>
        </li>;
      })}
    </ul>
    <div className="mt-7 text-center"><Link className={button} href="/shop">View all collections →</Link></div>
  </section>;
}

export function EditorialStory() {
  return <section className="bg-[#f3e5cf]" aria-label="About SAVLINO">
    <div className="mx-auto grid max-w-[1440px] items-center md:grid-cols-2">
      <Reveal className="relative min-h-[280px] overflow-hidden md:min-h-[380px] md:rounded-r-[5rem]"><Image src={heritage} alt="SAVLINO heritage and craftsmanship" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover"/></Reveal>
      <Reveal className="p-8 md:p-12"><p className="text-xs uppercase tracking-[.3em] text-[#8a6425]">A legacy of elegance</p><SplitHeadline text="About SAVLINO" className="mt-3 font-display text-4xl text-[#650d20]"/><p className="mt-4 max-w-lg leading-relaxed text-[#50382f]">Designer blouses and custom stitching inspired by Indian heritage. Discover intricate details, carefully chosen fabrics and designs for special occasions.</p><ul className="my-5 grid gap-2 text-sm text-[#50382f] sm:grid-cols-2">{["Premium fabrics","Designer collections","Custom work","Careful finishing"].map(t=><li key={t}>✓ {t}</li>)}</ul><Link className={button} href="/our-story">Know more →</Link></Reveal>
    </div>
  </section>;
}

export function EditorialBenefits({ custom }: { custom: boolean }) {
  return <section className="mx-auto max-w-[1440px] px-4 py-10 md:px-8"><div className={custom ? "grid items-center gap-6 lg:grid-cols-[3fr_2fr]" : ""}>
    <div><Reveal><SplitHeadline text="Why Choose SAVLINO?" className={heading}/></Reveal><ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{benefits.map((b,i)=><li key={b.title}><Reveal delay={i*.08} className="flex h-full flex-col items-center gap-3 rounded-xl border border-[#eadbc4] bg-[#fff8eb] p-4 text-center text-sm font-medium text-[#650d20]"><CinemaIcon name={b.icon} className="h-8 w-8"/>{b.title}</Reveal></li>)}</ul></div>
    {custom && <Reveal className="relative isolate overflow-hidden rounded-2xl bg-[#650d20] p-7 text-[#fff5e6]"><Image src={blouses} alt="" fill sizes="(min-width:1024px) 40vw,100vw" className="-z-20 object-cover object-right"/><div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#510917] via-[#510917]/90 to-[#510917]/20"/><h2 className="max-w-[15rem] font-display text-3xl italic">Customize your blouse design</h2><p className="mt-3 max-w-[14rem] text-sm">Bring your ideas to life.</p><Link href="/custom-stitching" className="mt-5 inline-flex rounded-full bg-[#e6bc65] px-5 py-3 text-sm font-semibold text-[#42101a]">Get custom design →</Link></Reveal>}
  </div></section>;
}
