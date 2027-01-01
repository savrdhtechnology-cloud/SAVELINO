"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { categories, relationships, fulfillments, normalizePhone, validHttps } from "@/lib/partner-intake";
const input="mt-2 w-full min-h-12 border border-gold/25 bg-noir-soft px-3 py-3 text-sm text-ivory placeholder:text-ivory/40 outline-none focus:border-gold";
const label="block text-[0.8rem] text-ivory/75";
export function PartnerForm({configured}:{configured:boolean}) {
  const [state,setState]=useState<"idle"|"sending"|"sent"|"error"|"offline">("idle");
  const [message,setMessage]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if(state==="sending")return;
    const form=e.currentTarget; const data=new FormData(form);
    const read=(k:string)=>String(data.get(k)??"").trim();
    const payload={business_name:read("business_name"),contact_name:read("contact_name"),email:read("email"),phone:read("phone"),category:read("category"),city:read("city"),website:read("website"),catalog_link:read("catalog_link"),relationship:read("relationship"),fulfillment:read("fulfillment"),consent:data.get("consent")==="yes",trap:read("trap")};
    if(!validHttps(payload.website)||!validHttps(payload.catalog_link)||!/^[+0-9 ()-]+$/.test(payload.phone)||!/^\d{8,15}$/.test(normalizePhone(payload.phone))){setMessage("Please check the phone number and HTTPS links.");setState("error");return;}
    const c=createSupabaseBrowserClient(); if(!configured||!c){setState("offline");return;}
    setState("sending");setMessage("");
    try{const {data,error}=await c.rpc("submit_partner_application",{payload});if(error||data!==true){setState("error");setMessage("We could not receive your application. Please try again later.");return;}form.reset();setState("sent");}
    catch{setState("error");setMessage("We could not receive your application. Please try again later.");}
  }
  if(state==="sent")return <div role="status" className="border border-gold/30 bg-gold/5 p-6 text-ivory"><h3 className="font-display text-2xl text-gold">Thank you for applying.</h3><p className="mt-3 text-sm leading-relaxed">Your application has been received for review. We may contact you using the business details provided. This is not a partnership approval.</p></div>;
  return <form className="space-y-4" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className={label}>Business / brand name <input className={input} name="business_name" autoComplete="organization" required minLength={2} maxLength={120}/></label>
      <label className={label}>Contact person <input className={input} name="contact_name" autoComplete="name" required minLength={2} maxLength={80}/></label>
      <label className={label}>Business email <input className={input} name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className={label}>Business mobile <input className={input} name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={24}/></label>
      <label className={label}>Product category <select className={input} name="category" required defaultValue=""><option value="">Choose category</option>{Object.entries(categories).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label className={label}>City <input className={input} name="city" required autoComplete="address-level2" minLength={2} maxLength={80}/></label>
      <label className={label}>Relationship <select className={input} name="relationship" required defaultValue=""><option value="">Choose relationship</option>{Object.entries(relationships).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label className={label}>Fulfillment preference <select className={input} name="fulfillment" required defaultValue=""><option value="">Choose preference</option>{Object.entries(fulfillments).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label className={label}>Website (optional) <input className={input} name="website" type="url" placeholder="https://…" maxLength={500}/></label>
      <label className={label}>Catalogue link (optional) <input className={input} name="catalog_link" type="url" placeholder="https://…" maxLength={500}/></label>
    </div>
    <div aria-hidden className="absolute h-px w-px overflow-hidden"><input name="trap" tabIndex={-1} autoComplete="off" aria-label="Leave this field empty"/></div>
    <label className="flex items-start gap-3 text-sm leading-relaxed text-ivory/80"><input type="checkbox" name="consent" value="yes" required className="mt-1 h-4 w-4 shrink-0"/> <span>I agree that SAVLINO may store and use these details to assess my application and contact me about a potential partnership. See the <Link href="/privacy" className="underline text-gold">privacy policy</Link>. I have permission to share the business details and catalogue link.</span></label>
    <button type="submit" disabled={state==="sending"||!configured} className="w-full min-h-12 bg-gold px-4 py-3 text-sm font-semibold tracking-widest uppercase text-noir disabled:opacity-50">{state==="sending"?"Submitting…":"Submit application"}</button>
    <p role="status" className="min-h-5 text-sm text-gold-light">{!configured||state==="offline"?"Applications are not available right now. Nothing has been submitted.":state==="error"?message:""}</p>
  </form>;
}
