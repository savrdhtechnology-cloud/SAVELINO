"use client";
import { useState } from "react";
import { db, must, useLoad } from "./data";
import { Badge, Empty, Field, Panel, ICONS } from "./ui";
import { categories, fulfillments, relationships, type PartnerApplication } from "@/lib/partner-intake";

const btn="rounded-lg border border-[var(--crm-border)] px-4 py-2 text-sm disabled:opacity-40";
const safeExternalLink=(url:string)=>url.startsWith("https://")?url:"";
export function PartnerApplications({onVendorDraft}:{onVendorDraft:(id:string)=>void}) {
  const {data,error,loading,reload}=useLoad(async()=>must(await db().from("partner_applications").select("id,business_name,contact_name,email,phone,category,city,website,catalog_link,relationship,fulfillment,status,review_note,vendor_id,created_at,consent_at,reviewed_at").order("created_at",{ascending:false}).limit(200)) as PartnerApplication[]);
  const [selected,setSelected]=useState("");
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [filter,setFilter]=useState("open");
  const application=data?.find(a=>a.id===selected);
  async function act(decision:"review"|"decline"|"convert"){
    if(!application||busy||note.trim().length<2)return;
    if(decision==="convert"&&!window.confirm("Create an internal vendor draft only? No approval, listing or external notification will occur."))return;
    setBusy(true);setNotice("");
    try{
      const id=must(await db().rpc("review_partner_application",{application_id:application.id,decision,note:note.trim()})) as string|null;
      setNote("");setNotice(decision==="convert"?"Vendor draft created. No vendor has been approved.":"Application updated internally.");
      await reload();
      if(decision==="convert"&&id)onVendorDraft(id);
    }catch(e){setNotice(e instanceof Error?e.message:"Unable to review application.");}
    finally{setBusy(false);}
  }
  return <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
    <Panel title="Partner applications" subtitle="Private business contact details · no automatic reply" icon={ICONS.orders} action={<a href="/become-a-partner" target="_blank" rel="noopener noreferrer" className={btn}>Open public form</a>}>
      {loading&&!data?<p role="status">Loading applications…</p>:error?<Empty title="Application inbox unavailable"><p>Verify the partner intake migration and permissions. Existing vendor workspace is unchanged.</p><button onClick={()=>void reload()} className={btn}>Retry</button></Empty>:<>
        <div className="mb-3 flex gap-2 flex-wrap">{[["open","Open"],["all","All"],["converted","Converted"]].map(([v,l])=><button key={v} className={btn} aria-pressed={filter===v} onClick={()=>setFilter(v)}>{l}</button>)}</div>
        {(data??[]).filter(a=>filter==="all"||filter==="converted"&&a.status==="converted"||filter==="open"&&["new","reviewed"].includes(a.status)).length===0?<Empty title="No applications in this view">Business enquiries submitted through the partner form appear here.</Empty>:<div className="space-y-2">{(data??[]).filter(a=>filter==="all"||filter==="converted"&&a.status==="converted"||filter==="open"&&["new","reviewed"].includes(a.status)).map(a=><button className={btn+" flex w-full justify-between gap-3 text-left"} key={a.id} onClick={()=>{setSelected(a.id);setNote("");setNotice("");}}><span>{a.business_name}<small className="block crm-muted">{a.city} · {categories[a.category]}</small></span><Badge status={a.status}/></button>)}</div>}
      </>}
    </Panel>
    <Panel title="Review & create vendor draft" icon={ICONS.shield}>
      {!application?<Empty title="Choose an application">Review the identity, catalogue rights and suitability before creating a draft.</Empty>:<div className="space-y-4">
        <div className="flex flex-wrap justify-between gap-2"><h3 className="text-xl font-semibold">{application.business_name}</h3><Badge status={application.status}/></div>
        <dl className="grid gap-3 sm:grid-cols-2 text-sm">{[["Contact",application.contact_name],["Business email",application.email],["Mobile",application.phone],["City",application.city],["Category",categories[application.category]],["Relationship",relationships[application.relationship]],["Fulfillment",fulfillments[application.fulfillment]],["Consent recorded",new Date(application.consent_at).toLocaleString("en-IN")]].map(([k,v])=><div key={k}><dt className="crm-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
        <p className="text-sm crm-muted">Website and catalogue links are applicant-supplied, not verified; no automated fetching occurs.</p>
        <div className="flex flex-wrap gap-2">{[["Website",application.website],["Catalogue",application.catalog_link]].filter(([,u])=>safeExternalLink(u)).map(([label,url])=><span className="break-all text-sm" key={label}>{label}: {url}</span>)}</div>
        {application.review_note&&<p className="text-sm crm-muted">Last review: {application.review_note}</p>}
        {["new","reviewed"].includes(application.status)&&<><Field label="Internal review note (required)" value={note} onChange={e=>setNote(e.target.value)} maxLength={500}/><div className="flex flex-wrap gap-2">
          {application.status==="new"&&<button className={btn} disabled={busy||note.trim().length<2} onClick={()=>void act("review")}>Mark reviewed</button>}
          {application.status==="reviewed"&&<button className={btn} disabled={busy||note.trim().length<2} onClick={()=>void act("convert")}>Create vendor draft</button>}
          <button className={btn} disabled={busy||note.trim().length<2} onClick={()=>void act("decline")}>Decline internally</button></div><p className="text-xs crm-muted">Review is not approval. Existing brand approval, agreement and media rights are still required.</p></>}
        {application.status==="converted"&&application.vendor_id&&<button className={btn} onClick={()=>onVendorDraft(application.vendor_id!)}>Open linked vendor draft</button>}
        {notice&&<p role="status" className="text-sm">{notice}</p>}
      </div>}
    </Panel>
  </div>;
}
