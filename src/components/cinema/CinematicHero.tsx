"use client";

import Image, { type StaticImageData } from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SplitHeadline } from "@/components/ui/SplitHeadline";
import { Reveal } from "@/components/ui/Reveal";
import { Button } from "@/components/ui/Button";
import { useMotionStyle } from "@/components/site/Motion";
import { HERO_PREVIEW_EVENT } from "@/components/site/StudioBridge";
import { DEFAULT_CINEMA_SLIDES, type CinemaSlide, type CinemaStyle, type SiteSettings } from "@/lib/settings";
import { site } from "@/lib/site";
import lookDurbar from "@/assets/images/look-durbar.webp";
import lookCandlelight from "@/assets/images/look-candlelight.webp";
import heritage from "@/assets/images/editorial-heritage.webp";
import blouses from "@/assets/images/blouses.webp";
import { CinemaIcon, Flourish, GoldParticles, type CinemaIconName } from "./icons";

const EASE = [0.22, 1, 0.36, 1] as const;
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
  const reducedMotion = useReducedMotion();
  const still = motionStyle === "still" || !!reducedMotion;
  const ref = useRef<HTMLElement>(null);
  const [preview, setPreview] = useState<CinemaSlide[] | null>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  // Hero Studio previews unsaved slide edits inside the website frame.
  useEffect(() => {
    const on = (e: Event) => {
      const slides = (e as CustomEvent<{ slides?: CinemaSlide[] }>).detail?.slides;
      if (Array.isArray(slides) && slides.length) setPreview(slides);
    };
    window.addEventListener(HERO_PREVIEW_EVENT, on);
    return () => window.removeEventListener(HERO_PREVIEW_EVENT, on);
  }, []);

  const configured = content.slides?.length ? content.slides : DEFAULT_CINEMA_SLIDES;
  const slides = preview ?? configured.map(sl => /peacock.blue|^designer blouse collection$/i.test(sl.title.trim()) ? { ...sl, image: "", title: "Premium Blouse Collection", subtitle: "Timeless designs and elegant details for every occasion.", primaryLabel: "Shop Collection", primaryHref: "/shop" } : sl);
  const count = slides.length;
  const index = Math.min(active, count - 1);
  const go = useCallback((n: number) => setActive((a) => (a + n + count) % count), [count]);

  useEffect(() => {
    if (still || paused || count < 2) return;
    const t = window.setInterval(() => { const bounds = ref.current?.getBoundingClientRect(); if (!document.hidden && bounds && bounds.bottom > 0 && bounds.top < window.innerHeight) setActive((a) => (a + 1) % count); }, AUTOPLAY_MS);
    return () => window.clearInterval(t);
  }, [still, paused, count]);



  // initial={false}: the very first (server) render already uses the "animate" values, so the hidden slides' copy
  // is invisible from the first paint. Without it, every slide's text is visible and stacked until JavaScript loads.
  const rise = (on: boolean, i: number) =>
    still
      ? { initial: false as const, animate: { opacity: on ? 1 : 0 }, transition: { duration: 0 } }
      : { initial: false as const, animate: { opacity: on ? 1 : 0, y: on ? 0 : 26 }, transition: { duration: on ? 0.28 : 0.15, delay: on ? i * 0.035 : 0, ease: EASE } };

  return (
    <section
      ref={ref}
      id="top"
      aria-roledescription="carousel"
      aria-label={`${site.name} — featured collections`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
      className="cin-hero grain relative isolate w-full overflow-hidden"
      style={{ minHeight: editorial ? "clamp(440px, 64svh, 720px)" : "100svh" }}
    >
      {/* Photographs: crossfade, with a slow push-in on the one showing */}
      <div aria-hidden className="editorial-hero-backdrop absolute inset-0 -z-10 bg-noir">
        {slides.map((sl, i) => {
          const on = i === index;
          const src: StaticImageData | string = sl.image || (sl.title === "Premium Blouse Collection" ? heritage : PLACEHOLDERS[i % PLACEHOLDERS.length]);
          if (!on && i !== (index + 1) % count && i !== (index + count - 1) % count) return null;
          return (
            <div key={i} className="absolute inset-0 transition-opacity duration-300 ease-out" style={{ opacity: on ? 1 : 0 }}>
              <div className="absolute inset-0">
                <Image quality={75} src={src} alt="" fill priority={i === 0} loading={i === 0 ? undefined : "lazy"} sizes="100vw" className="object-cover object-[65%_top] md:object-[72%_top]" />
              </div>
            </div>
          );
        })}
      </div>
      {/* Colour mood per slide: overlay carries the text, soft glow behind the subject */}
      {slides.map((sl, i) => {
        if (i !== index) return null;
        const look = LOOKS[sl.style] ?? LOOKS.palace;
        return (
          <div key={i} aria-hidden className="pointer-events-none absolute inset-0 -z-[5] transition-opacity duration-300" style={{ opacity: i === index ? 1 : 0 }}>
            <div className="absolute inset-0 hidden md:block" style={{ background: editorial ? "linear-gradient(90deg,#590b1bea 0%,#650d20b8 34%,#650d2010 75%,transparent)" : look.overlay }} />
            <div className="absolute inset-0 md:hidden" style={{ background: editorial ? "linear-gradient(0deg,#390711 0%,#390711 42%,#390711cc 62%,transparent 91%)" : look.mobile }} />
            <div className="cin-sun absolute right-[18%] top-[22%] h-[60vmin] w-[60vmin] rounded-full" style={{ background: `radial-gradient(circle, ${look.glow}, transparent 66%)` }} />
          </div>
        );
      })}
      <div aria-hidden className="cin-vignette pointer-events-none absolute inset-0 -z-[4]" />
      {!editorial && !still && <GoldParticles count={10} />}

      <div className={`relative mx-auto flex max-w-[1440px] flex-col justify-end px-5 md:justify-center md:px-16 ${editorial ? "min-h-[76svh] pb-16 pt-[38svh] md:min-h-[clamp(440px,64svh,720px)] md:pt-28 md:pb-16" : "min-h-[100svh] pb-24 pt-[max(45svh,calc(var(--header-h)+3rem))] md:pb-16 md:pt-[calc(var(--header-h)+3rem)]"}`}>
        <motion.div className="relative grid max-w-[560px]">
          {slides.map((sl, i) => {
            const on = i === index;
            if (!on) return null;
            const look = LOOKS[sl.style] ?? LOOKS.palace;
            const words = sl.title.trim().split(/\s+/);
            return (
              <div
                key={i}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={!on}
                inert={!on}
                className={`col-start-1 row-start-1 self-center ${on ? "relative" : "invisible pointer-events-none absolute inset-x-0 top-0"}`}
              >
                <motion.p {...rise(on, 0)} className="flex items-center gap-4 text-[0.78rem] uppercase tracking-[0.42em]" style={{ color: look.accent }}>
                  <span aria-hidden className="h-px w-10" style={{ background: look.accent }} />
                  {sl.eyebrow}
                </motion.p>
                <SplitHeadline as="h1" text={sl.title} trigger="mount" active={on} delay={0} stagger={0.035}
                  accentWord={{ index: words.length - 1, className: "cin-shimmer italic" }}
                  className={`mt-5 font-display text-[clamp(2.25rem,5vw,4.1rem)] leading-[0.98] tracking-[-0.01em] text-ivory ${look.title}`}
                />
                <motion.div {...rise(on, 2)}>
                  <Flourish className="mt-5" />
                  <p className="mt-5 max-w-md font-serif text-lg italic leading-relaxed text-ivory/85 md:text-[1.35rem]">{sl.subtitle}</p>
                </motion.div>
                <motion.div {...rise(on, 3)} className="mt-6 flex flex-wrap gap-3">
                  {sl.primaryLabel && <Button href={sl.primaryHref || "/shop"}>{sl.primaryLabel}</Button>}
                  {sl.secondaryLabel && (
                    <Button href={sl.secondaryHref || "/custom-stitching"} variant="outline">
                      {sl.secondaryLabel}
                    </Button>
                  )}
                </motion.div>
              </div>
            );
          })}
        </motion.div>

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
                  onClick={() => setActive(i)}
                  className={`h-2.5 rounded-full border border-gold/70 transition-all duration-500 ${i === index ? "w-8 bg-gold" : "w-2.5 bg-transparent hover:bg-gold/40"}`}
                />
              ))}
          </div>
        </>
      )}
    </section>
  );
}
