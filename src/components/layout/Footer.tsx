"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useMotionStyle } from "@/components/site/Motion";
import { Reveal } from "@/components/ui/Reveal";
import { SplitHeadline } from "@/components/ui/SplitHeadline";
import { Logo } from "@/components/ui/Logo";
import { helpNav, legalNav } from "@/lib/site";

type FooterLink = { label: string; href: string };

const fixedColumns = [
  {
    title: "The House",
    links: [
      { label: "Custom stitching", href: "/custom-stitching" },
      { label: "Our story", href: "/our-story" },
      { label: "Craftsmanship", href: "/craftsmanship" },
      { label: "Lookbook", href: "/lookbook" },
      { label: "All collections", href: "/collections" },
      { label: "Become a partner", href: "/become-a-partner" },
    ],
  },
  { title: "Help", links: helpNav },
];

const EASE = [0.22, 1, 0.36, 1] as const;

/** `categories` comes from CRM → Categories via SiteFooter (only switched-on ones). */
export function Footer({ categories }: { categories: FooterLink[] }) {
  const columns = [{ title: "Collections", links: categories }, ...fixedColumns];
  const reduce = useMotionStyle() === "still";
  return (
    <footer className="grain relative overflow-hidden border-t border-gold/15 bg-noir pt-20 md:pt-28">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(212,175,55,0.12),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1440px] px-5 md:px-10">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 30, filter: "blur(8px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true }}
          transition={{ duration: reduce ? 0 : 1.1, ease: EASE }}
          className="flex justify-center"
        >
          <Link href="/" aria-label="SAVLINO home">
            <Logo height={150} className="max-md:h-[110px]! max-md:w-auto!" />
          </Link>
        </motion.div>

        <motion.div
          aria-hidden
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: reduce ? 0 : 1.3, delay: reduce ? 0 : 0.2, ease: EASE }}
          className="gold-rule mx-auto mt-14 max-w-4xl"
        />

        <div className="mt-14 grid gap-12 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <SplitHeadline as="p" text="Timeless women’s luxury." className="font-display text-2xl italic text-ivory" />
            <Reveal y={12} delay={0.13}>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-ivory/72">
                Designer blouses, custom stitching and intimate essentials — crafted with Indian heritage, made for the
                modern woman.
              </p>
            </Reveal>
          </div>
          {columns.map((col, ci) => (
            <nav key={col.title} aria-label={col.title}>
              <SplitHeadline as="p" text={col.title} className="eyebrow" delay={ci * 0.07} />
              <ul className="mt-6 space-y-3">
                {col.links.map((l, index) => (
                  <li key={l.href}>
                    <Reveal y={9} delay={ci * 0.07 + Math.min(index, 5) * 0.055}>
                      <Link
                        href={l.href}
                        className="group inline-flex items-center gap-2 text-sm text-ivory/70 transition-colors duration-500 hover:text-gold"
                      >
                        <span className="h-px w-0 bg-gold transition-all duration-500 group-hover:w-4" />
                        {l.label}
                      </Link>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <Reveal y={10} className="mt-20 flex flex-col items-center justify-between gap-4 border-t border-gold/10 py-8 text-[0.74rem] uppercase tracking-[0.3em] text-ivory/60 md:flex-row">
          <p>© {new Date().getFullYear()} SAVLINO. All rights reserved.</p>
          <nav aria-label="Legal" className="flex gap-6">
            {legalNav.map((l) => (
              <Link key={l.href} href={l.href} className="transition-colors hover:text-gold">
                {l.label}
              </Link>
            ))}
          </nav>
          <SplitHeadline as="p" text="A Legacy of Elegance" delay={0.12} />
        </Reveal>
      </div>
    </footer>
  );
}
