export const categories = { sarees:"Sarees", blouses:"Blouses", apparel:"Women's apparel", fabric:"Fabric & textiles", accessories:"Accessories", other:"Other" } as const;
export const relationships = { reseller:"Authorized reseller", wholesale:"Wholesale", dropship:"Dropship", private_label:"Private label" } as const;
export const fulfillments = { vendor:"Vendor ships", savlino:"SAVLINO stocks & ships", discuss:"Discuss together" } as const;
export type PartnerApplication = {
  id: string; business_name: string; contact_name: string; email: string; phone: string; category: keyof typeof categories; city: string;
  website: string; catalog_link: string; relationship: keyof typeof relationships; fulfillment: keyof typeof fulfillments;
  status: "new"|"reviewed"|"declined"|"converted"; review_note: string; vendor_id: string | null; created_at: string; consent_at: string; reviewed_at: string|null;
};
export function normalizePhone(phone: string) { const n=phone.replace(/\D/g,""); return n.length===12&&n.startsWith("91")?n.slice(2):n; }
export function validHttps(raw: string) { return raw==="" || (raw.length<=500 && /^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}(?:[/?#][^\s\u0000-\u001f\u007f]*)?$/.test(raw)); }
