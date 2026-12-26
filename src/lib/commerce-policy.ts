/** Approved public policy. Do not infer made-to-order dates from ready-stock estimates. */
export const COMMERCE_POLICY = {
  country: "IN",
  standardShippingFee: 0,
  dispatchMin: 2,
  dispatchMax: 3,
  transitMin: 3,
  transitMax: 7,
  returnDays: 7,
  refundMin: 5,
  refundMax: 7,
} as const;

const SCHEMA = "https://schema.org/";
const indiaDay = (date: Date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
}).format(date);

/** Validate a public catalog dispatch date in the shop’s IST calendar. */
export function currentDispatchDate(value?: string | null, now = new Date()): string {
  const raw = value?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";
  const date = new Date(raw + "T00:00:00+05:30");
  if (!Number.isFinite(date.getTime()) || indiaDay(date) !== raw || raw < indiaDay(now)) return "";
  return raw;
}

/** Return a current/future date only; stale, malformed and absent dates cannot be promised. */
export function expectedDispatchLabel(value?: string | null, now = new Date(), month: "short" | "long" = "short"): string {
  const raw = currentDispatchDate(value, now);
  return raw ? new Date(raw + "T00:00:00+05:30").toLocaleDateString("en-IN", { day: "numeric", month, year: "numeric", timeZone: "Asia/Kolkata" }) : "";
}

export function standardReturnPolicy(siteUrl: string) {
  return {
    "@type": "MerchantReturnPolicy",
    "@id": siteUrl + "/shipping-returns#standard-returns",
    applicableCountry: COMMERCE_POLICY.country,
    returnPolicyCategory: SCHEMA + "MerchantReturnFiniteReturnWindow",
    merchantReturnDays: COMMERCE_POLICY.returnDays,
    merchantReturnLink: siteUrl + "/shipping-returns",
    returnMethod: SCHEMA + "ReturnByMail",
    customerRemorseReturnFees: SCHEMA + "ReturnFeesCustomerResponsibility",
    itemDefectReturnFees: SCHEMA + "FreeReturn",
  };
}

export function organizationPolicy(siteUrl: string, name: string) {
  return {
    "@context": SCHEMA,
    "@type": "OnlineStore",
    "@id": siteUrl + "/#organization",
    name,
    url: siteUrl,
    hasMerchantReturnPolicy: standardReturnPolicy(siteUrl),
  };
}

/** A product references the standard organization policy; no override for standard-size preorders. */
const days = (minValue: number, maxValue: number) => ({ "@type": "QuantitativeValue", minValue, maxValue, unitCode: "DAY" });

export function readyStockShipping(status: string, stock: number, shippingFee: number) {
  if (status !== "live" || !Number.isFinite(stock) || stock <= 0 || shippingFee !== COMMERCE_POLICY.standardShippingFee) return undefined;
  return {
    "@type": "OfferShippingDetails",
    shippingDestination: { "@type": "DefinedRegion", addressCountry: COMMERCE_POLICY.country },
    shippingRate: { "@type": "MonetaryAmount", value: shippingFee, currency: "INR" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: days(COMMERCE_POLICY.dispatchMin, COMMERCE_POLICY.dispatchMax),
      transitTime: days(COMMERCE_POLICY.transitMin, COMMERCE_POLICY.transitMax),
    },
  };
}

/** Pre-order release is a calendar date, not an evergreen handling duration.
 * Google supports transitTime without the recommended handlingTime. Do not imply
 * that an order placed today ships in 2–3 days or whenever purchase is possible.
 * Only a valid, strictly future catalog date permits this transit-only markup.
 */
export function preorderShipping(status: string, expectedAt: string | null | undefined, shippingFee: number, now = new Date()) {
  const date = currentDispatchDate(expectedAt, now);
  if (status !== "upcoming" || !date || date <= indiaDay(now) || shippingFee !== COMMERCE_POLICY.standardShippingFee) return undefined;
  return {
    "@type": "OfferShippingDetails",
    shippingDestination: { "@type": "DefinedRegion", addressCountry: COMMERCE_POLICY.country },
    shippingRate: { "@type": "MonetaryAmount", value: shippingFee, currency: "INR" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      transitTime: days(COMMERCE_POLICY.transitMin, COMMERCE_POLICY.transitMax),
    },
  };
}

/** Derive displayable dates only from the live public catalog response. */
export function preorderDispatchDates(rows: {id: string; status: string; expected_at?: string | null}[], ids: string[], now = new Date()) {
  const allowed = new Set(ids);
  const entries = rows.flatMap(row => {
    const date = row.status === "upcoming" && allowed.has(row.id) ? currentDispatchDate(row.expected_at, now) : "";
    return date ? [[row.id, date]] : [];
  });
  return Object.fromEntries(entries) as Record<string, string>;
}

export const safeJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
