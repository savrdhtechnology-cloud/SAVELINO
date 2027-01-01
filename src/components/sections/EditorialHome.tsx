import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { SplitHeadline } from "@/components/ui/SplitHeadline";
import { CinemaIcon, type CinemaIconName } from "@/components/cinema/icons";
import { productCover, productGalleryImages } from "@/lib/product-image";
import { approvedCataloguePhotos } from "@/lib/data/review-images";
import { inr, type Product } from "@/lib/data/types";
import heritage from "@/assets/images/editorial-heritage.webp";
import blouses from "@/assets/images/blouses.webp";

const button = "inline-flex items-center justify-center rounded-full bg-[#650d20] px-6 py-3 text-sm font-semibold text-[#fff5e6] transition hover:bg-[#8a1a2b] focus-visible:outline-offset-4";
const heading = "font-display text-center text-3xl text-[#650d20] md:text-4xl";
const benefits: { icon: CinemaIconName; title: string }[] = [
  { icon: "fabric", title: "Premium fabrics" }, { icon: "fit", title: "Thoughtful fit" },
  { icon: "needle", title: "Custom stitching" }, { icon: "truck", title: "Pan India delivery" }
];

// Owner-approved editorial order; only current public, ready-stock products may appear.
const curatedSlugs = [
  "peacock-blue-gold-tassel-blouse",
  "rani-pink-pearl-scallop-blouse",
  "mirror-work-multicolour-blouse",
  "sunshine-bloom",
  "lavender-designer-blouse",
];

export function EditorialQuickShowcase({ products }: { products: Product[] }) {
  const eligible = products.filter(p => p.status === "live" && p.stock > 0 && productGalleryImages(p).some(img => img.kind !== "creative"));
  const picks = [...new Map([
    ...curatedSlugs.flatMap(slug => eligible.filter(p => p.slug === slug)),
    ...eligible,
  ].map(p => [p.id, p])).values()].slice(0, 5);
  if (!picks.length) return null;
  const sizes = "(min-width: 1280px) 220px, (min-width: 1024px) 20vw, (min-width: 640px) 30vw, 44vw";
  return <section aria-label="Shop our edit" className="editorial-quick-showcase relative z-10 mx-auto -mt-5 px-3 md:px-8">
    <div className="rounded-3xl border border-[#dcc29a] bg-[#fff8eb] p-3 shadow-[0_12px_24px_-16px_#650d20] md:p-7">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#896226]">Handpicked by SAVLINO · Ready stock</p><h2 className="font-display text-[1.75rem] leading-tight text-[#650d20] md:text-4xl">Shop Our Edit</h2></div>
        <Link href="/shop" className="shrink-0 border-b border-[#b78447] pb-1 text-xs font-semibold text-[#650d20]">View all →</Link>
      </div>
      <ul className="editorial-quick-rail" aria-label="Handpicked ready-stock products">
        {picks.map(p => {
          // Use the three existing owner-approved model covers; never replace the PDP gallery.
          const approved = curatedSlugs.slice(0,3).includes(p.slug) ? approvedCataloguePhotos(p.slug,p.id) : [];
          const photos = [...approved, ...productGalleryImages(p)].filter(img=>img.kind !== "creative");
          const {cover,second,fit} = productCover(photos);
          return <li key={p.id}>
            <Link href={`/shop/${p.slug}`} prefetch={false} className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#dcc29a] bg-[#fffaf2] text-[#42101a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#650d20]">
              <span className="relative block aspect-[4/5] overflow-hidden bg-[#f0e4d2]">
                {cover && <Image quality={80} src={cover.url} alt={p.name} fill sizes={sizes} className="object-cover" style={{objectPosition:fit}}/>}
                {second && <Image quality={72} src={second.url} alt="" aria-hidden="true" fill sizes={sizes} className="product-tile-secondary object-cover" style={{objectPosition:productCover([second]).fit}}/>}
              </span>
              <span className="flex flex-1 flex-col gap-2 p-3"><span className="text-sm font-semibold leading-snug">{p.name}</span><span className="mt-auto flex justify-between gap-2 text-sm font-bold text-[#896226]">{inr(p.price)}<span aria-hidden="true">↗</span></span></span>
            </Link>
          </li>;
        })}
      </ul>
      {picks.length > 2 && <p className="mt-2 text-right text-[10px] tracking-wider text-[#896226] lg:hidden">Swipe to explore →</p>}
    </div>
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
