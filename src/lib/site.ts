const configuredSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:2736").replace(/\/$/, "");
const legacyProductionOrigins = new Set(["https://savlino.vercel.app", "https://savlino.in"]);

export const site = {
  name: "SAVLINO",
  tagline: "A Legacy of Elegance",
  description:
    "SAVLINO — timeless women’s luxury. Designer blouses and custom blouse stitching, crafted with Indian heritage.",
  url: legacyProductionOrigins.has(configuredSiteUrl) ? "https://www.savlino.in" : configuredSiteUrl,
  logo: {
    lockup: "/branding/savlino-logo-lockup-alpha.png",
    lockupWidth: 627,
    lockupHeight: 382,
    monogram: "/branding/savlino-monogram-alpha.png",
    monogramSize: 774,
  },
} as const;

export type NavItem = { label: string; href: string };

export const primaryNav: NavItem[] = [
  { label: "Shop", href: "/shop" },
  { label: "Collections", href: "/collections" },
  { label: "Custom Stitching", href: "/custom-stitching" },
  { label: "Lookbook", href: "/lookbook" },
  { label: "Our Story", href: "/our-story" },
  { label: "Contact", href: "/contact" },
];

export const helpNav: NavItem[] = [
  { label: "Size guide", href: "/size-guide" },
  { label: "FAQ", href: "/faq" },
  { label: "Shipping & returns", href: "/shipping-returns" },
  { label: "Contact", href: "/contact" },
];

export const legalNav: NavItem[] = [
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms of use", href: "/terms" },
];
