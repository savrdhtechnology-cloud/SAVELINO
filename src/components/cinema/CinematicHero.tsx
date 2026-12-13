"use client";

import Image, { getImageProps, type StaticImageData } from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { SplitHeadline } from "@/components/ui/SplitHeadline";
import { Reveal } from "@/components/ui/Reveal";
import { Button } from "@/components/ui/Button";
import { useMotionStyle } from "@/components/site/Motion";
import { HERO_PREVIEW_EVENT } from "@/components/site/StudioBridge";
import { DEFAULT_CINEMA_SLIDES, PREMIUM_CINEMA_TITLE, type CinemaSlide, type CinemaStyle, type SiteSettings } from "@/lib/settings";
import { site } from "@/lib/site";
import lookDurbar from "@/assets/images/look-durbar.webp";
import lookCandlelight from "@/assets/images/look-candlelight.webp";
import heritage from "@/assets/images/editorial-heritage.webp";
import premiumBanner from "@/assets/images/premium-blouse-banner.webp";
import premiumBannerMobile from "@/assets/images/premium-blouse-banner-mobile.webp";
import blouses from "@/assets/images/blouses.webp";
import { CinemaIcon, Flourish, GoldParticles, type CinemaIconName } from "./icons";

const AUTOPLAY_MS = 6500;

/** Built-in placeholder photos, used for a slide until an admin uploads its own image in Hero Studio. */
const PLACEHOLDERS: StaticImageData[] = [lookDurbar, lookCandlelight, heritage, blouses];

/** Per-style colour mood: the overlay that carries the text, the glow and the accent. */
const LOOKS: Record<CinemaStyle, { overlay: string; mobile: string; glow: string; accent: string; title: string }> = {
  palace: {
    overlay: "linear-gradient(90deg, rgba(34,5,12,0.96) 0%, rgba(34,5,12,0.82) 36%, rgba(57,7,17,0.12) 68%, transparent 100%)",
    mobile: "linear-gradient(0deg, rgba(36,5,12,0.96) 0%, rgba(57,7,17,0.7) 45%, transparent 85%)",
    glow: "rgba(243,209,139,0.28)",
    accent: "#F3D18B",
    title: "",
  },
  noir: {
    overlay: "linear-gradient(90deg, rgba(5,4,5,0.97) 0%, rgba(8,6,7,0.7) 38%, rgba(8,6,7,0.1) 70%, transparent 100%)",
    mobile: "linear-gradient(0deg, rgba(5,4,5,0.97) 0%, rgba(8,6,7,0.72) 48%, transparent 88%)",
    glow: "rgba(212,175,55,0.22)",
    accent: "#D4AF37",
    title: "uppercase tracking-[0.05em] text-[clamp(2.1rem,5vw,4.7rem)]!",
  },
  festive: {
    overlay: "linear-gradient(90deg, rgba(104,10,14,0.93) 0%, rgba(130,28,18,0.6) 38%, rgba(130,28,18,0.1) 70%, transparent 100%)",
    mobile: "linear-gradient(0deg, rgba(80,8,12,0.96) 0%, rgba(120,24,16,0.7) 46%, transparent 86%)",
    glow: "rgba(255,176,64,0.3)",
    accent: "#FFC670",
    title: "italic",
  },
  ivory: {
    overlay: "linear-gradient(90deg, rgba(58,40,26,0.9) 0%, rgba(86,62,42,0.55) 38%, rgba(86,62,42,0.08) 70%, transparent 100%)",
    mobile: "linear-gradient(0deg, rgba(48,32,20,0.95) 0%, rgba(86,62,42,0.66) 46%, transparent 86%)",
    glow: "rgba(255,240,214,0.3)",
    accent: "#F6E2B8",
    title: "",
  },
};

const POINTS: { icon: CinemaIconName; label: string }[] = [
  { icon: "fabric", label: "Premium Fabrics" },
  { icon: "fit", label: "Perfect Fit" },
  { icon: "needle", label: "Custom Stitching" },
  { icon: "truck", label: "Pan India Delivery" },
];

/**
 * Royal Cinema hero: a full-bleed photo slider. Each slide has its own photograph, copy and colour
 * mood (Hero Studio). Images, text and buttons come from settings — nothing is taken from the shop's products.
 */
export function CinematicHero({ content, editorial = false }: { content: SiteSettings["hero"]; editorial?: boolean }) {
  const motionStyle = useMotionStyle();
  const still = motionStyle === "still";
  const ref = useRef<HTMLElement>(null);
  const [preview, setPreview] = useState<CinemaSlide[] | null>(null);
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [previous, setPrevious] = useState<number | null>(null);
  const [loadedPhoto, setLoadedPhoto] = useState<string | null>(null);

  // Hero Studio previews unsaved slide edits inside the website frame.
  useEffect(() => {
    const on = (e: Event) => {
      const slides = (e as CustomEvent<{ slides?: CinemaSlide[] }>).detail?.slides;
      if (Array.isArray(slides) && slides.length) setPreview(slides);
    };
    window.addEventListener(HERO_PREVIEW_EVENT, on);
    return () => window.removeEventListener(HERO_PREVIEW_EVENT, on);
  }, []);

  const slides = preview ?? (content.slides?.length ? content.slides : DEFAULT_CINEMA_SLIDES);
  const count = slides.length;
  const index = Math.min(active, count - 1);
  const slide = slides[index];
  const look = LOOKS[slide.style] ?? LOOKS.palace;
  const photo = (item: CinemaSlide, position: number) =>
    item.image || (item.title === PREMIUM_CINEMA_TITLE ? premiumBanner : PLACEHOLDERS[position % PLACEHOLDERS.length]);
  const photoKey = (item: CinemaSlide, position: number) => `${position}:${item.image || item.title}`;
  const currentPhotoKey = photoKey(slide, index);
  const next = (index + 1) % count;
  const select = useCallback((position: number) => {
    if (position === index) return;
    setPrevious(index);
    setActive(position);
  }, [index]);
  const go = useCallback((step: number) => select((index + step + count) % count), [count, index, select]);

  useEffect(() => {
    if (still || hovered || focused || count < 2) return;
    const timer = window.setInterval(() => {
      const bounds = ref.current?.getBoundingClientRect();
      if (!document.hidden && bounds && bounds.bottom > 0 && bounds.top < window.innerHeight) go(1);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [still, hovered, focused, count, go]);

  const words = slide.title.trim().split(/\s+/);
  const mobileSource = getImageProps({
    src: premiumBannerMobile, alt: "", fill: true, sizes: "100vw",
  }).props;

  return (
    <section
      ref={ref}
      id="top"
      aria-roledescription="carousel"
      aria-label={`${site.name} — featured collections`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      data-motion={motionStyle}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
      className="cin-hero grain relative isolate w-full overflow-hidden"
      style={{ minHeight: editorial ? "clamp(440px, 64svh, 720px)" : "100svh" }}
    >
      <div aria-hidden className="absolute inset-0 -z-10 bg-noir">
        {slides.map((item, position) => {
          const on = position === index;
          const outgoing = position === previous;
          const prefetchNext = !still && loadedPhoto === currentPhotoKey && position === next;
          if (!on && !outgoing && !prefetchNext) return null;
          const key = photoKey(item, position);
          const premium = !item.image && item.title === PREMIUM_CINEMA_TITLE;
          return (
            <div key={key} className="cin-photo absolute inset-0" data-photo-state={on ? "active" : outgoing ? "outgoing" : "waiting"}
              data-photo-ready={on && (previous === null || loadedPhoto === currentPhotoKey)}>
              <picture>
                {premium && <source media="(max-width: 767px)" srcSet={mobileSource.srcSet} sizes={mobileSource.sizes} />}
                <Image src={photo(item, position)} alt="" fill sizes="100vw"
                  fetchPriority={on && previous === null ? "high" : on ? "auto" : "low"}
                  loading="eager"
                  onLoad={() => { if (on) setLoadedPhoto(key); }}
                  onError={() => { if (on) setLoadedPhoto(key); }}
                  ref={(image) => { if (on && image?.complete && loadedPhoto !== key) setLoadedPhoto(key); }}
                  className={premium ? "cin-premium-photo object-cover" : "object-cover object-[65%_top] md:object-[72%_top]"} />
              </picture>
            </div>
          );
        })}
      </div>

      <div aria-hidden className="pointer-events-none absolute inset-0 -z-[5]">
        <div className="absolute inset-0 hidden md:block" style={{ background: editorial ? "linear-gradient(90deg,#390711f5 0%,#390711c9 35%,#39071140 60%,transparent 78%)" : look.overlay }} />
        <div className="absolute inset-0 md:hidden" style={{ background: editorial ? "linear-gradient(0deg,#390711 0%,#390711ed 29%,#39071180 51%,transparent 76%)" : look.mobile }} />
        {!editorial && <div className="cin-sun absolute right-[18%] top-[22%] h-[60vmin] w-[60vmin] rounded-full" style={{ background: `radial-gradient(circle, ${look.glow}, transparent 66%)` }} />}
      </div>
      <div aria-hidden className="cin-vignette pointer-events-none absolute inset-0 -z-[4]" />
      {motionStyle === "cinematic" && <GoldParticles count={editorial ? 6 : 10} />}

      <div className={`relative mx-auto flex max-w-[1440px] flex-col justify-end px-5 md:justify-center md:px-16 ${editorial ? "min-h-[76svh] pb-16 pt-[38svh] md:min-h-[clamp(440px,64svh,720px)] md:pt-28 md:pb-16" : "min-h-[100svh] pb-24 pt-[max(45svh,calc(var(--header-h)+3rem))] md:pb-16 md:pt-[calc(var(--header-h)+3rem)]"}`}>
        <div key={currentPhotoKey} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${count}`} className="relative max-w-[560px]">
          <p className="cin-copy-in flex items-center gap-4 text-[0.78rem] uppercase tracking-[0.42em]" style={{ color: look.accent }}>
            <span aria-hidden className="h-px w-10" style={{ background: look.accent }} />
            {slide.eyebrow}
          </p>
          <SplitHeadline as="h1" text={slide.title} trigger="mount" delay={0.06} stagger={0.085}
            accentWord={{ index: words.length - 1, className: "cin-shimmer italic" }}
            className={`mt-5 font-display text-[clamp(2.25rem,5vw,4.1rem)] leading-[0.98] tracking-[-0.01em] text-ivory ${look.title}`}
          />
          <div className="cin-copy-in" style={{ "--cin-delay": "220ms" } as CSSProperties}>
            <Flourish className="mt-5" />
            <p className="mt-5 max-w-md font-serif text-lg italic leading-relaxed text-ivory/85 md:text-[1.35rem]">{slide.subtitle}</p>
          </div>
          <div className="cin-copy-in mt-6 flex flex-wrap gap-3" style={{ "--cin-delay": "320ms" } as CSSProperties}>
            {slide.primaryLabel && <Button href={slide.primaryHref || "/shop"}>{slide.primaryLabel}</Button>}
            {slide.secondaryLabel && (
              <Button href={slide.secondaryHref || "/custom-stitching"} variant="outline">
                {slide.secondaryLabel}
              </Button>
            )}
          </div>
        </div>

        {!editorial && <ul className="mt-7 hidden max-w-xl grid-cols-4 gap-4 md:grid">
          {POINTS.map((p, i) => (
            <li key={p.label} className="flex flex-col items-center gap-2 text-center">
              <span className="cin-icon-ring flex h-11 w-11 items-center justify-center rounded-full text-gold" style={{ animationDelay: `${i * 0.6}s` }}>
                <CinemaIcon name={p.icon} className="h-5 w-5" />
              </span>
              <Reveal delay={i * 0.08} y={8}>
                <span className="text-[0.7rem] uppercase leading-snug tracking-[0.2em] text-ivory/75">{p.label}</span>
              </Reveal>
            </li>
          ))}
        </ul>}
      </div>

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Previous slide" className="cin-arrow absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 md:flex lg:left-6">
            <CinemaIcon name="arrowL" className="h-4 w-4" strokeWidth={1.6} />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next slide" className="cin-arrow absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 md:flex lg:right-6">
            <CinemaIcon name="arrowR" className="h-4 w-4" strokeWidth={1.6} />
          </button>
          <div className="absolute inset-x-0 bottom-7 z-10 flex items-center justify-center gap-3" role="tablist" aria-label="Choose slide">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Show slide ${i + 1}`}
                  onClick={() => select(i)}
                  className={`h-2.5 rounded-full border border-gold/70 transition-all duration-500 ${i === index ? "w-8 bg-gold" : "w-2.5 bg-transparent hover:bg-gold/40"}`}
                />
              ))}
          </div>
        </>
      )}
    </section>
  );
}
