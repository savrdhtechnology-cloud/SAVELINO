import type { Metadata } from "next";
import { PageIntro, PageShell } from "@/components/layout/PageShell";
import { PartnerForm } from "@/components/contact/PartnerForm";
import { isBackendConfigured } from "@/lib/supabase/env";
export const metadata: Metadata = { title: "Become a partner", description: "Apply to collaborate with SAVLINO as a fashion brand, manufacturer or authorized supplier.", alternates: { canonical: "/become-a-partner" } };
export default function PartnersPage() {
  return <PageShell><PageIntro eyebrow="SAVLINO partnerships" title="Grow with SAVLINO" intro="For brands, manufacturers and authorized suppliers: tell us about your business and how we could work together."/>
    <section className="mx-auto grid max-w-[1200px] gap-7 px-5 py-10 md:px-10 md:py-14 lg:grid-cols-[1.5fr_1fr]">
      <div className="border border-gold/20 bg-noir-soft p-5 sm:p-8"><h2 className="font-display text-3xl text-ivory">Partner application</h2><p className="mb-6 mt-2 text-sm text-ivory/70">A few business details are all we need to start.</p><PartnerForm configured={isBackendConfigured()}/></div>
      <aside className="space-y-4"><div className="border border-gold/20 p-6"><p className="eyebrow">How it works</p><ol className="mt-4 space-y-4 text-sm leading-relaxed text-ivory/80"><li><strong className="text-gold">01 · Apply</strong><br/>Share business contact and your product category.</li><li><strong className="text-gold">02 · Review</strong><br/>Our team reviews suitability and discusses terms, product rights and fulfillment.</li><li><strong className="text-gold">03 · Onboard</strong><br/>Only mutually agreed and verified partnerships advance to catalogue review.</li></ol></div><p className="border border-gold/20 p-5 text-sm leading-relaxed text-ivory/70">Application does not guarantee approval or authorize listing any product. No bank details, identity documents or fees are requested here.</p></aside>
    </section></PageShell>;
}
