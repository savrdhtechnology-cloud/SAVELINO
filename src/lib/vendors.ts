export const MODELS = ["own", "reseller", "wholesale", "dropship", "private_label"] as const;
export type Model = typeof MODELS[number];
export const modelNames: Record<Model, string> = { own: "Own manufacturing", reseller: "Authorized reseller", wholesale: "Wholesale", dropship: "Dropship", private_label: "Private label" };
export type Vendor = { id: string; name: string; model: Model; status: "draft" | "approved" | "paused"; agreement_ref: string; media_permission: boolean; approved_at: string | null };
export type Brand = { id: string; vendor_id: string; name: string };
export type Item = { id: string; brand_id: string; sku: string; name: string; cost_paise: number; price_paise: number; fee_paise: number; logistics_paise: number; returns_paise: number; stock: number; stock_at: string };
export type Entry = { id: string; item_id: string; kind: "forward" | "sale" | "return" | "settlement"; reference: string; quantity: number; amount_paise: number; status: "draft" | "recorded" | "reviewed"; created_at: string };
export const COLUMNS = ["sku", "name", "cost", "selling_price", "fees", "logistics", "returns_allowance", "stock"] as const;
export const EXAMPLE_CSV = COLUMNS.join(",") + "\nEXAMPLE-01,Sample garment,500.00,899.00,18.00,60.00,30.00,3";
export function paise(raw: string): number {
  const v = raw.trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(v)) throw new Error("Use a nonnegative rupee amount (up to two decimals).");
  const [whole, fraction = ""] = v.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function stockCount(raw: string): number {
  if (!/^\d{1,6}$/.test(raw.trim())) throw new Error("Stock must be a whole number from 0–999999.");
  return Number(raw);
}
export function inr(n: number) { return (n / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" }); }
export function economics(i: Pick<Item, "cost_paise" | "price_paise" | "fee_paise" | "logistics_paise" | "returns_paise">) {
  const landed = i.cost_paise + i.fee_paise + i.logistics_paise + i.returns_paise;
  const profit = i.price_paise - landed;
  return { landed, profit, margin: i.price_paise ? 100 * profit / i.price_paise : null, markup: i.cost_paise ? 100 * (i.price_paise - i.cost_paise) / i.cost_paise : null };
}
export function eligible(v: Vendor | undefined) { return !!v && v.status === "approved" && !!v.approved_at && (v.model === "own" || (v.agreement_ref.trim() !== "" && v.media_permission)); }
export function staleStock(i: Pick<Item, "stock_at">, now = Date.now()) { const time = Date.parse(i.stock_at); return !Number.isFinite(time) || time > now || now - time > 24 * 60 * 60 * 1000; }
function csv(text: string): string[][] {
  if (text.length > 200000) throw new Error("CSV exceeds 200 KB.");
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false, closed = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else if (c === undefined) throw new Error("Unclosed CSV quote.");
      else cell += c;
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === "," || c === "\n" || c === "\r" || c === undefined) {
      row.push(cell.trim()); cell = ""; closed = false;
      if (c !== ",") { if (row.some(Boolean)) rows.push(row); row = []; if (c === "\r" && text[i + 1] === "\n") i++; }
    } else { if (c === '"' || closed) throw new Error("Invalid CSV quote."); cell += c; }
  }
  return rows;
}
export type ImportItem = Omit<Item, "id" | "brand_id" | "stock_at">;
export function previewCSV(input: string, existing: readonly string[]) {
  const [header = [], ...rows] = csv(input.replace(/^\uFEFF/, ""));
  if (header.join(",").toLowerCase() !== COLUMNS.join(",")) throw new Error("Use the exact CSV template headers.");
  if (!rows.length || rows.length > 200) throw new Error("Provide 1–200 items.");
  const seen = new Set(existing.map(s => s.trim().toUpperCase()));
  const valid: ImportItem[] = [], errors: string[] = [];
  rows.forEach((row, idx) => {
    try {
      if (row.length !== COLUMNS.length) throw new Error("Incorrect column count.");
      const [rawSku, name, cost, price, fees, logistics, returns, stock] = row;
      const sku = rawSku.toUpperCase();
      if (!/^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(sku)) throw new Error("Invalid SKU.");
      if (seen.has(sku)) throw new Error("Duplicate SKU: " + sku);
      if (!name || name.length > 120 || /^[=+@-]/.test(name)) throw new Error("Invalid product name.");
      const item = { sku, name, cost_paise: paise(cost), price_paise: paise(price), fee_paise: paise(fees), logistics_paise: paise(logistics), returns_paise: paise(returns), stock: stockCount(stock) };
      if (!item.price_paise || !item.cost_paise) throw new Error("Cost and selling price must both be positive.");
      seen.add(sku); valid.push(item);
    } catch (e) { errors.push("Row " + (idx + 2) + ": " + (e instanceof Error ? e.message : "Invalid row")); }
  });
  return { valid, errors };
}
