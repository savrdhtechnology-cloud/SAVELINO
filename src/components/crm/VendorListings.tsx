"use client";
import { useState, type FormEvent } from "react";
import { db, must, useLoad, fetchCategories } from "./data";
import { Empty, Field, Panel, Select, ICONS, Badge } from "./ui";
import { inr, economics, eligible, staleStock, type Item, type Brand, type Vendor } from "@/lib/vendors";

type Draft={id:string;vendor_item_id:string;product_id:string;state:"draft"|"reviewed"|"held";catalogue_ref:string;photo_rights_ref:string;terms_ref:string;review_note:string;created_at:string};
type Quote={simulation:true;sku:string;quantity:number;payment_method:"cod"|"upi";recipient:string;supplier:string;gross_paise:number;estimated_supplier_cost_paise:number;fees_paise:number;logistics_paise:number;returns_allowance_paise:number;contribution_paise:number};
const btn="rounded-lg border border-[var(--crm-border)] px-4 py-2 text-sm disabled:opacity-40";
export function VendorListings({items,brands,vendors}:{items:Item[];brands:Brand[];vendors:Vendor[]}) {
  const {data,error,loading,reload}=useLoad(async()=>{const [drafts,categories]=await Promise.all([db().from("vendor_listing_drafts").select("*").order("created_at",{ascending:false}),fetchCategories()]);return {drafts:must(drafts) as Draft[],categories};});
  const [itemId,setItemId]=useState("");const [draftId,setDraftId]=useState("");const [note,setNote]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [quote,setQuote]=useState<Quote|null>(null);
  const selected=items.find(i=>i.id===itemId);
  const d=data?.drafts.find(x=>x.id===draftId);const staged=items.find(i=>i.id===d?.vendor_item_id);
  function ready(item:Item|undefined) { return !!item&&eligible(vendors.find(v=>v.id===brands.find(b=>b.id===item.brand_id)?.vendor_id))&&!staleStock(item)&&item.stock>0&&item.price_paise%100===0&&economics(item).profit>0; }
  async function run(fn:()=>Promise<void>) {if(busy)return;setBusy(true);setNotice("");try{await fn();}catch(e){setNotice(e instanceof Error?e.message:"Operation unavailable.");}finally{setBusy(false);}}
  function create(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);void run(async()=>{if(!ready(selected))throw Error("Approved rights, fresh stock, positive margin and whole-rupee selling price required.");if(!f.has("attest"))throw Error("Verify evidence first.");const id=must(await db().rpc("create_vendor_product_draft",{item:itemId,category:String(f.get("category")),catalogue_ref:String(f.get("catalogue")),photo_ref:String(f.get("photo")),terms_ref:String(f.get("terms"))})) as string;setDraftId(id);setQuote(null);setNotice("Private product draft created. No photo, merchant stock or public listing.");await reload();});}
  function decision(value:"review"|"hold"|"refresh"){if(!d||note.trim().length<2)return;void run(async()=>{must(await db().rpc("review_vendor_product_draft",{listing:d.id,decision:value,note:note.trim()}));setNote("");setQuote(null);await reload();setNotice(value==="review"?"Evidence reviewed. Publication is still locked.":"Internal draft updated.");});}
  function simulate(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!d)return;const f=new FormData(e.currentTarget);void run(async()=>{setQuote(null);const q=must(await db().rpc("simulate_vendor_quote",{listing:d.id,quantity:Number(f.get("quantity")),payment_method:String(f.get("method"))})) as Quote;setQuote(q);});}
  return <div className="space-y-4">
    <div className="rounded-xl border border-[var(--crm-border)] p-4 text-sm"><strong>Private catalogue staging — public release locked</strong><p className="crm-muted mt-1">Approved supplier SKUs can create one linked product draft. No media uploads, merchant stock, publication or checkout are enabled. Simulations are not orders, reservations, invoices or payouts.</p></div>
    {notice&&<p role="status" className="rounded-xl border border-[var(--crm-border)] px-4 py-3 text-sm">{notice}</p>}
    {loading&&!data?<Panel><p role="status">Loading catalogue drafts…</p></Panel>:error||!data?<Panel><Empty title="Listing staging unavailable">Verify the listing migration and admin permissions. Existing catalogue is unchanged.<button className={btn} onClick={()=>void reload()}>Retry</button></Empty></Panel>:<>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Create linked product draft" icon={ICONS.products} subtitle="Only documented and authorized supplier material">
          <form onSubmit={create} className="space-y-3">
            <Select label="Staged vendor SKU" value={itemId} onChange={e=>setItemId(e.target.value)} required><option value="">Select SKU</option>{items.filter(i=>!data.drafts.some(d=>d.vendor_item_id===i.id)).map(i=><option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}</Select>
            {selected&&<p className="text-sm crm-muted">{inr(selected.price_paise)} selling price · {inr(economics(selected).profit)} estimated contribution/unit · {ready(selected)?"Source checks passed":"Source approval, freshness, price or margin check failed"}</p>}
            <Select label="Existing product category" name="category" required defaultValue=""><option value="">Choose category</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <Field label="Verified catalogue rights reference" name="catalogue" required minLength={2} maxLength={250}/>
            <Field label="Verified owned / licensed photo reference (no upload)" name="photo" required minLength={2} maxLength={250}/>
            <Field label="Verified commercial terms reference" name="terms" required minLength={2} maxLength={250}/>
            <label className="flex gap-2 text-sm"><input name="attest" type="checkbox" required/>I verified these documents and supplier authorization. This creates a private draft only.</label>
            <button className={btn} disabled={busy||!ready(selected)}>Create private product draft</button>
          </form>
        </Panel>
        <Panel title="Linked drafts & evidence" icon={ICONS.shield}>
          {!data.drafts.length?<Empty title="No linked product drafts">Select an eligible SKU and enter verified references.</Empty>:<div className="space-y-2">{data.drafts.map(x=><button key={x.id} className={btn+" flex w-full justify-between text-left gap-3"} onClick={()=>{setDraftId(x.id);setQuote(null);setNote("");}}><span>{items.find(i=>i.id===x.vendor_item_id)?.sku??"Staged SKU"}<small className="block crm-muted">Not public · zero merchant stock</small></span><Badge status={x.state}/></button>)}</div>}
          {d&&<div className="mt-4 space-y-3 text-sm">
            <p><strong>{staged?.name}</strong> · {ready(staged)?"Source checks current":"Source checks failed / stale"}</p>
            <p className="crm-muted break-words">Catalogue: {d.catalogue_ref}<br/>Photo rights: {d.photo_rights_ref}<br/>Terms: {d.terms_ref}</p>
            <a className={btn+" inline-block"} href={"/admin/studio?id="+encodeURIComponent(d.product_id)}>Open held product draft</a>
            {d.review_note&&<p className="crm-muted">{d.review_note}</p>}
            <Field label="Internal review note" value={note} onChange={e=>setNote(e.target.value)} maxLength={500}/>
            <div className="flex flex-wrap gap-2"><button className={btn} disabled={busy||note.trim().length<2||!ready(staged)} onClick={()=>decision("review")}>Review evidence</button><button className={btn} disabled={busy||note.trim().length<2||!ready(staged)} onClick={()=>decision("refresh")}>Refresh draft price</button><button className={btn} disabled={busy||note.trim().length<2} onClick={()=>decision("hold")}>Place on hold</button></div>
            <p className="crm-muted">Even after review, actual photos, seller fulfillment, inventory reservation, return and tax terms and merchant checkout approval are required before publication.</p>
          </div>}
        </Panel>
      </div>
      <Panel title="Merchant quote & allocation simulator" icon={ICONS.rupee} subtitle="Estimated values only · customer would pay SAVLINO; no actual financial action">
        {!d?<Empty title="Select a linked draft">Review evidence before running a quote.</Empty>:<>
          <form className="grid gap-3 sm:grid-cols-3 sm:items-end" onSubmit={simulate}><Field label="Quantity (1–10)" name="quantity" type="number" min={1} max={10} defaultValue={1} required/><Select label="Simulated payment method" name="method"><option value="upi">UPI · SAVLINO merchant</option><option value="cod">COD · SAVLINO merchant</option></Select><button className={btn} disabled={busy||d.state!=="reviewed"||!ready(staged)}>Calculate simulation</button></form>
          {quote&&<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{([["Merchant gross (excludes tax/shipping allocation)",quote.gross_paise],["Estimated supplier cost (not payable)",quote.estimated_supplier_cost_paise],["Estimated fees",quote.fees_paise],["Estimated logistics",quote.logistics_paise],["Estimated returns allowance",quote.returns_allowance_paise],["Estimated contribution",quote.contribution_paise]] as const).map(([label,amount])=><div key={label} className="rounded-xl border border-[var(--crm-border)] p-3"><p className="text-xs crm-muted">{label}</p><strong className="text-xl">{inr(amount)}</strong></div>)}<p className="text-sm crm-muted sm:col-span-2">Simulated allocation: {quote.quantity} × {quote.sku} to {quote.supplier}, customer collection with {quote.recipient}. No order, payment, vendor transfer or stock reservation created.</p></div>}
        </>}
      </Panel>
    </>}
  </div>;
}
