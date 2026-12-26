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

/** Return a current/future date only; stale, malformed and absent dates cannot be promised. */
export function expectedDispatchLabel(value?: string | null, now = new Date(), month: "short" | "long" = "short"): string {
  const raw = value?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";
  const date = new Date(raw + "T00:00:00+05:30");
  if (!Number.isFinite(date.getTime()) || indiaDay(date) !== raw || raw < indiaDay(now)) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month, year: "numeric", timeZone: "Asia/Kolkata" });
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
export function readyStockShipping(status: string, stock: number, shippingFee: number) {
  if (status !== "live" || !Number.isFinite(stock) || stock <= 0 || shippingFee !== COMMERCE_POLICY.standardShippingFee) return undefined;
  const days = (minValue: number, maxValue: number) => ({ "@type": "QuantitativeValue", minValue, maxValue, unitCode: "DAY" });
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

export const safeJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
