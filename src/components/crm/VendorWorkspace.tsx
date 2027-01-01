"use client";

import { useState, type FormEvent } from "react";
import { db, must, useLoad } from "./data";
import { PartnerApplications } from "./PartnerApplications";
import { VendorListings } from "./VendorListings";
import { Badge, Empty, Field, Area, PageHeader, Panel, Select, Kpi, Tabs, ICONS } from "./ui";
import { MODELS, modelNames, EXAMPLE_CSV, eligible, economics, inr, paise, previewCSV, staleStock, stockCount, type Vendor, type Brand, type Item, type Entry, type Model } from "@/lib/vendors";

type Tab = "partners" | "applications" | "catalog" | "listings" | "operations" | "analytics";
const button = "crm-btn crm-btn-primary rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-40";
const ghost = "rounded-lg border border-[var(--crm-border)] px-3 py-2 text-sm disabled:opacity-40";
const pct = (n: number | null) => n == null ? "—" : n.toFixed(1) + "%";
const textValue = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const rowClass = "border-b border-[var(--crm-border)]";
const cellClass = "px-3 py-3 text-left align-top";
async function loadWorkspace() {
  const c = db();
  const [vendors, brands, items, operations, products] = await Promise.all([
    c.from("vendor_partners").select("*").order("name"),
    c.from("vendor_brands").select("*").order("name"),
    c.from("vendor_items").select("*").order("sku"),
    c.from("vendor_operations").select("*").order("created_at", { ascending: false }),
    c.from("products").select("sku"),
  ]);
  return { vendors: must(vendors) as Vendor[], brands: must(brands) as Brand[], items: must(items) as Item[], operations: must(operations) as Entry[], existing: (must(products) as {sku: string | null}[]).flatMap(p => p.sku ? [p.sku] : []) };
}
export function VendorWorkspace() {
  const { data, error, loading, reload } = useLoad(loadWorkspace);
  const [tab, setTab] = useState<Tab>("partners");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [partnerId, setPartnerId] = useState("");
  const [model, setModel] = useState<Model>("reseller");
  const [brandId, setBrandId] = useState("");
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof previewCSV> | null>(null);
  const [itemId, setItemId] = useState("");
  const [operationItemId, setOperationItemId] = useState("");
  const [kind, setKind] = useState<Entry["kind"]>("forward");
  const vendors = data?.vendors ?? [], brands = data?.brands ?? [], items = data?.items ?? [], operations = data?.operations ?? [];
  const vendor = vendors.find(v => v.id === partnerId);
  const chosenBrand = brands.find(b => b.id === brandId);
  const approvedBrand = eligible(vendors.find(v => v.id === chosenBrand?.vendor_id));
  const selected = items.find(i => i.id === itemId);
  const reviewed = operations.filter(o => o.status === "reviewed");
  const revenue = reviewed.filter(o => o.kind === "sale").reduce((s,o) => s + o.amount_paise,0);
  const returns = reviewed.filter(o => o.kind === "return").reduce((s,o) => s + o.amount_paise,0);
  async function run(fn: () => Promise<void>, message: string) {
    if (busy || !data || error) return;
    setBusy(true); setNotice("");
    try { await fn(); setNotice(message); await reload(); } catch(e) { setNotice(e instanceof Error ? e.message : "Unable to save."); } finally { setBusy(false); }
  }
  function submit(e: FormEvent<HTMLFormElement>, fn: (f: FormData) => Promise<void>, message: string) {
    e.preventDefault(); const fm = new FormData(e.currentTarget); void run(() => fn(fm), message);
  }
  return <div className="space-y-5">
    <PageHeader section="Vendors & Brands" subtitle="Multi-brand commerce · internal sourcing workspace" />
    <div className="rounded-xl border p-4 text-sm" style={{borderColor:"var(--crm-border)"}}>
      <strong>Private, manual mode</strong><p className="crm-muted mt-1">No supplier is connected. Catalogue drafts do not appear on the website. No order is transmitted and no payment or refund is initiated here.</p>
    </div>
    {loading && !data ? <Panel><p role="status">Loading vendor workspace…</p></Panel> : error || !data ? <Panel><Empty title="Workspace not configured"><p>Vendor records are unavailable. The reviewed database migration must be installed first, or your access restored.</p><button className={ghost} onClick={() => void reload()}>Retry</button></Empty></Panel> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Kpi label="Approved vendors" value={vendors.filter(eligible).length} icon={ICONS.shield}/><Kpi label="Brand drafts" value={brands.length} icon={ICONS.layers}/><Kpi label="Staged SKUs" value={items.length} icon={ICONS.products}/><Kpi label="Reviewed net sales" value={revenue - returns} format={inr} icon={ICONS.rupee} note="Manual records only"/></div>
      <Tabs<Tab> value={tab} onChange={setTab} options={[{value:"partners",label:"Vendors & brands"},{value:"applications",label:"Partner applications"},{value:"catalog",label:"Catalogue & inventory"},{value:"listings",label:"Listing staging"},{value:"operations",label:"Order & finance queue"},{value:"analytics",label:"Brand analytics"}]}/>
      {notice && <p role="status" className="rounded-xl border border-[var(--crm-border)] px-4 py-3 text-sm">{notice}</p>}
      {tab === "applications" && <PartnerApplications onVendorDraft={id=>{setPartnerId(id);setTab("partners");void reload();}}/>}
      {tab === "partners" && <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Vendor onboarding" icon={ICONS.plus} subtitle="Create a draft before recording authorization">
          <form className="space-y-3" onSubmit={e=>submit(e,async fm=>{must(await db().from("vendor_partners").insert({name:textValue(fm,"name"),model,status:"draft"}));},"Vendor draft created.")}>
            <Field label="Vendor / manufacturer name" name="name" required maxLength={120}/>
            <Select label="Business relationship" value={model} onChange={e=>setModel(e.target.value as Model)}>{MODELS.map(m=><option key={m} value={m}>{modelNames[m]}</option>)}</Select>
            <button disabled={busy} className={button}>Create vendor draft</button>
          </form>
          <div className="mt-5 space-y-2">
            {!vendors.length ? <Empty title="No vendors yet">Create your manufacturer or approved supplier as a draft.</Empty> : vendors.map(v=><button key={v.id} onClick={()=>setPartnerId(v.id)} className={ghost+" flex w-full justify-between gap-3 text-left"}><span>{v.name}<small className="crm-muted block">{modelNames[v.model]}</small></span><Badge status={v.status}/></button>)}
          </div>
        </Panel>
        <Panel title="Approval & brand records" icon={ICONS.shield}>
          {!vendor ? <Empty title="Choose a vendor">Review permission and manage its brands.</Empty> : <>
            <form key={vendor.id+vendor.status} className="space-y-3" onSubmit={e=>submit(e,async fm=>{const ref=textValue(fm,"agreement"), media=fm.has("media"); if (!fm.has("confirm")) throw Error("Confirm documentary review first."); if(vendor.model!=="own"&&(!ref||!media)) throw Error("Written agreement and media rights are required."); must(await db().from("vendor_partners").update({status:"approved",agreement_ref:ref,media_permission:media}).eq("id",vendor.id));},"Internal approval recorded.")}>
              <p className="font-semibold">{vendor.name} · {modelNames[vendor.model]}</p>
              {vendor.model !== "own" && <><Field name="agreement" label="Verified agreement reference" defaultValue={vendor.agreement_ref} maxLength={250} required/><label className="flex gap-2 text-sm"><input type="checkbox" name="media" defaultChecked={vendor.media_permission}/>Written catalogue and media permission obtained</label></>}
              <label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" required/>I have verified the supporting records and authorize internal onboarding.</label>
              <div className="flex flex-wrap gap-2"><button className={button} disabled={busy}>Record approval</button>{vendor.status==="approved"&&<button type="button" className={ghost} disabled={busy} onClick={()=>void run(async()=>{must(await db().from("vendor_partners").update({status:"paused"}).eq("id",vendor.id));},"Partner paused.")}>Pause</button>}</div>
            </form>
            <form className="mt-6 space-y-3" onSubmit={e=>submit(e,async fm=>{must(await db().from("vendor_brands").insert({vendor_id:vendor.id,name:textValue(fm,"brand")}));},"Private brand draft created.")}>
              <Field name="brand" label="Brand name" required maxLength={120}/><button className={ghost} disabled={busy}>Add brand draft</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">{brands.filter(b=>b.vendor_id===vendor.id).map(b=><span key={b.id} className={ghost}>{b.name}</span>)}</div>
          </>}
        </Panel>
      </div>}
      {tab === "listings" && <VendorListings items={items} brands={brands} vendors={vendors}/>}
      {tab === "catalog" && <>
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Authorized catalogue import" icon={ICONS.upload} subtitle="CSV / manual; no external scraping or automatic sync">
            <div className="space-y-3">
              <Select label="Destination brand" value={brandId} onChange={e=>{setBrandId(e.target.value);setPreview(null);}}><option value="">Select brand</option>{brands.map(b=><option key={b.id} value={b.id}>{b.name} · {vendors.find(v=>v.id===b.vendor_id)?.name}</option>)}</Select>
              <p className="text-xs crm-muted">Amounts in rupees; stock in whole units. Import only catalogues you have permission to use.</p>
              <div className="flex flex-wrap gap-2"><button className={ghost} onClick={()=>{setCsv(EXAMPLE_CSV.split("\n")[0]+"\n");setPreview(null);}}>Use CSV headers</button><label className={ghost+" cursor-pointer"}>Choose CSV<input type="file" className="block max-w-[220px] text-xs" accept=".csv,text/csv" onChange={async e=>{const file=e.target.files?.[0];if(file){if(file.size>200000){setNotice("CSV exceeds 200 KB.");return;}setCsv(await file.text());setPreview(null);}}}/></label></div>
              <Area label="CSV contents" rows={5} value={csv} onChange={e=>{setCsv(e.target.value);setPreview(null);}}/>
              <div className="flex gap-2"><button className={ghost} disabled={!approvedBrand||busy} onClick={()=>{try{setPreview(previewCSV(csv,[...data.existing,...items.map(i=>i.sku)]));setNotice("");}catch(e){setPreview(null);setNotice(e instanceof Error?e.message:"Invalid CSV");}}}>Validate & preview</button>
                <button className={button} disabled={!approvedBrand||!preview?.valid.length||!!preview.errors.length||busy} onClick={()=>void run(async()=>{if(!preview||!approvedBrand)throw Error("Validate the approved brand first.");must(await db().from("vendor_items").insert(preview.valid.map(i=>({...i,brand_id:brandId}))));setCsv("");setPreview(null);},"Catalogue staged privately.")}>Save draft batch</button></div>
              {!approvedBrand && <p className="crm-muted text-sm">Select a brand whose partner has documented approval.</p>}
              {preview&&<div className="space-y-1 text-sm"><p>{preview.valid.length} valid rows · {preview.errors.length} errors</p>{preview.errors.map(e=><p key={e} className="text-red-500">{e}</p>)}{preview.valid.map(i=><p key={i.sku}>{i.sku} · {i.name} · {inr(i.price_paise)} · margin {pct(economics(i).margin)}</p>)}</div>}
            </div>
          </Panel>
          <Panel title="Pricing & stock editor" icon={ICONS.edit} subtitle="Estimates, all amounts before tax unless consistently included">
            <Select label="Product SKU" value={itemId} onChange={e=>setItemId(e.target.value)}><option value="">Select staged product</option>{items.map(i=><option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}</Select>
            {selected&&<form key={selected.id+selected.stock_at+selected.price_paise} className="mt-3 space-y-3" onSubmit={e=>submit(e,async fm=>{const cost=paise(textValue(fm,"cost")),price=paise(textValue(fm,"price"));if(!cost||!price)throw Error("Cost and selling price must be positive.");const patch={cost_paise:cost,price_paise:price,fee_paise:paise(textValue(fm,"fee")),logistics_paise:paise(textValue(fm,"logistics")),returns_paise:paise(textValue(fm,"returns")),stock:stockCount(textValue(fm,"stock")),...(fm.has("fresh")?{stock_at:new Date().toISOString()}:{})};must(await db().from("vendor_items").update(patch).eq("id",selected.id));},"Price and manual inventory saved.")}>
              <div className="grid grid-cols-2 gap-3">{([["Cost","cost",selected.cost_paise],["Selling price","price",selected.price_paise],["Fees estimate","fee",selected.fee_paise],["Logistics estimate","logistics",selected.logistics_paise],["Returns allowance","returns",selected.returns_paise]] as const).map(([label,name,n])=><Field key={name} label={label+" (₹)"} name={name} required defaultValue={(n/100).toFixed(2)} inputMode="decimal"/>)}<Field label="Available stock" name="stock" defaultValue={selected.stock} required inputMode="numeric"/></div>
              <label className="flex gap-2 text-sm"><input type="checkbox" name="fresh"/>I verified current stock; refresh its timestamp</label>
              <p className="text-sm crm-muted">Saved: markup on cost {pct(economics(selected).markup)} · contribution margin {pct(economics(selected).margin)} · {inr(economics(selected).profit)} / unit.</p>
              <button className={button} disabled={busy}>Save pricing & stock</button>
            </form>}
            {!selected&&<Empty title="No SKU selected">Stage a vendor product to configure your selling price and margin.</Empty>}
          </Panel>
        </div>
        <Panel title="Staged catalogue & inventory" icon={ICONS.products}>
          {!items.length?<Empty title="No staged catalogue">Import authorized products from an approved brand.</Empty>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className={rowClass}>{["SKU / product","Brand","Cost / selling","Estimated margin","Stock / freshness"].map(h=><th key={h} className={cellClass}>{h}</th>)}</tr></thead><tbody>{items.map(i=><tr key={i.id} className={rowClass}><td className={cellClass}>{i.sku}<small className="crm-muted block">{i.name}</small></td><td className={cellClass}>{brands.find(b=>b.id===i.brand_id)?.name}</td><td className={cellClass}>{inr(i.cost_paise)} / {inr(i.price_paise)}</td><td className={cellClass}>{pct(economics(i).margin)}<small className="crm-muted block">{inr(economics(i).profit)}</small></td><td className={cellClass}>{i.stock} · {staleStock(i)?"Stale":"Manually confirmed"}<small className="crm-muted block">{new Date(i.stock_at).toLocaleString("en-IN")}</small></td></tr>)}</tbody></table></div>}
        </Panel>
      </>}
      {tab==="operations"&&<div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Manual operation draft" icon={ICONS.orders} subtitle="Do not enter customer information">
          <form className="space-y-3" onSubmit={e=>submit(e,async fm=>{const item=items.find(i=>i.id===operationItemId);if(!item)throw Error("Select a SKU.");const qty=stockCount(textValue(fm,"quantity"));if(!qty)throw Error("Quantity must be positive.");if(kind==="forward"&&(staleStock(item)||item.stock<qty||!eligible(vendors.find(v=>v.id===brands.find(b=>b.id===item.brand_id)?.vendor_id))))throw Error("Approved vendor and confirmed available stock required.");const ref=textValue(fm,"ref");if(!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/.test(ref))throw Error("Use an internal reference ID, not customer details.");must(await db().from("vendor_operations").insert({item_id:item.id,kind,reference:ref,quantity:qty,amount_paise:kind==="forward"?0:paise(textValue(fm,"amount")),status:"draft"}));},"Manual record saved as draft.")}>
            <Select label="Product" value={operationItemId} onChange={e=>setOperationItemId(e.target.value)} required><option value="">Select SKU</option>{items.map(i=><option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}</Select>
            <Select label="Record type" value={kind} onChange={e=>setKind(e.target.value as Entry["kind"])}><option value="forward">Order forwarding draft</option><option value="sale">Documented completed sale</option><option value="return">Return / refund reconciliation</option><option value="settlement">Vendor settlement reconciliation</option></Select>
            <Field label="Internal order / evidence reference (not customer data)" name="ref" required maxLength={100}/><Field label="Quantity" name="quantity" required defaultValue="1" inputMode="numeric"/>
            {kind!=="forward"&&<Field label="Documented total amount (₹)" name="amount" required inputMode="decimal"/>}
            <p className="text-xs crm-muted">This does not reserve stock, send an order, initiate a refund, or pay a vendor. Review is a manual evidence check only.</p>
            <button disabled={busy||!operationItemId} className={button}>Create internal draft</button>
          </form>
        </Panel>
        <Panel title="Review queue" icon={ICONS.check}>
          {!operations.length?<Empty title="No operations yet">Create internal drafts from documented transactions.</Empty>:<div className="space-y-3">{operations.map(o=><div key={o.id} className="rounded-xl border border-[var(--crm-border)] p-3 text-sm"><div className="flex justify-between"><strong>{o.kind} · {o.reference}</strong><Badge status={o.status}/></div><p className="crm-muted">{items.find(i=>i.id===o.item_id)?.sku} · {o.quantity} units · {inr(o.amount_paise)}</p>{o.status==="draft"&&<button className={ghost+" mt-2"} disabled={busy} onClick={()=>{if(window.confirm("Confirm internal evidence review only. This does not transfer an order or any funds."))void run(async()=>{must(await db().from("vendor_operations").update({status:"reviewed"}).eq("id",o.id));},"Reviewed record saved; nothing sent or paid.");}}>Mark evidence reviewed</button>}</div>)}</div>}
        </Panel>
      </div>}
      {tab==="analytics"&&<Panel title="Brand sales & reconciliation" icon={ICONS.chart} subtitle="Based only on manually reviewed records, not live store sales or actual payouts">
        {!reviewed.length?<Empty title="No reviewed transactions">Brand analytics appear after reviewing documented sales or returns.</Empty>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className={rowClass}>{["Brand","Reviewed sales","Returns","Net sales","Settlement records"].map(h=><th key={h} className={cellClass}>{h}</th>)}</tr></thead><tbody>{brands.map(b=>{const rs=reviewed.filter(o=>items.some(i=>i.id===o.item_id&&i.brand_id===b.id));const total=(k:Entry["kind"])=>rs.filter(o=>o.kind===k).reduce((s,o)=>s+o.amount_paise,0);return <tr key={b.id} className={rowClass}><td className={cellClass}>{b.name}</td><td className={cellClass}>{inr(total("sale"))}</td><td className={cellClass}>{inr(total("return"))}</td><td className={cellClass}>{inr(total("sale")-total("return"))}</td><td className={cellClass}>{inr(total("settlement"))}</td></tr>})}</tbody></table></div>}
      </Panel>}
    </>}
  </div>
}
