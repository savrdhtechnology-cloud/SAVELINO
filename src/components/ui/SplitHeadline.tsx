"use client";

import { motion, useReducedMotion } from "motion/react";
import { Fragment } from "react";
import { useMotionStyle } from "@/components/site/Motion";

type SplitHeadlineProps = {
  text: string;
  id?: string;
  active?: boolean;
  accentWord?: { index: number; className: string };
  className?: string;
  as?: "h1" | "h2" | "h3" | "p";
  delay?: number;
  /** Animate when scrolled into view (default) or immediately on mount. */
  trigger?: "view" | "mount";
  stagger?: number;
  /** Classes applied to every word (use for background-clip effects such as gold foil). */
  wordClassName?: string;
  /** Marks the element for live editing from CRM → Studio. */
  studioKey?: string;
};

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Editorial headline that reveals word by word from behind a mask.
 * The full text stays in the DOM as one accessible label.
 */
export function SplitHeadline({
  text,
  id,
  active = true,
  accentWord,
  className,
  as = "h2",
  delay = 0,
  trigger = "view",
  stagger = 0.08,
  wordClassName,
  studioKey,
}: SplitHeadlineProps) {
  const motionStyle = useMotionStyle();
  const reduce = useReducedMotion() || motionStyle === "still";
  const Tag = as;
  const words = text.trim().split(/\s+/);

  const animateProps =
    trigger === "mount"
      ? { animate: active || reduce ? ("show" as const) : ("hidden" as const) }
      : { whileInView: "show" as const, viewport: { once: true, margin: "0px 0px -10% 0px" } };

  return (
    <Tag id={id} className={className} aria-label={as === "p" ? undefined : text} data-studio={studioKey}>
      {as === "p" && <span className="sr-only">{text}</span>}
      <motion.span
        aria-hidden
        className="split-headline inline"
        initial={reduce ? false : "hidden"}
        {...animateProps}
        variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : Math.min(stagger, 0.1), delayChildren: Math.min(delay, 0.2) } } }}
      >
        {words.map((word, i) => (
          <Fragment key={`${word}-${i}`}>
            <span className="inline-block overflow-hidden pb-[0.12em] pr-[0.06em] align-baseline">
              <motion.span
                className={`inline-block pr-[0.04em] ${wordClassName ?? ""} ${accentWord?.index === i ? accentWord.className : ""}`}
                variants={{
                  hidden: trigger === "mount" ? { y: "38%", rotate: 0, opacity: 0.65 } : { y: "100%", rotate: 3, opacity: 0 },
                  show: { y: "0%", rotate: 0, opacity: 1, transition: { duration: reduce ? 0 : 0.55, ease: EASE } },
                }}
              >
                {word}
              </motion.span>
            </span>
            {i < words.length - 1 ? " " : null}
          </Fragment>
        ))}
      </motion.span>
    </Tag>
  );
}
