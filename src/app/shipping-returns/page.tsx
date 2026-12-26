import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, PageShell } from "@/components/layout/PageShell";
import { Prose } from "@/components/layout/Prose";
import { COMMERCE_POLICY as policy, organizationPolicy, safeJsonLd } from "@/lib/commerce-policy";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shipping & returns",
  description: "Free standard shipping to serviceable Indian PIN codes, dispatch, returns, exchanges and refunds at SAVLINO.",
  alternates: { canonical: "/shipping-returns" },
};

export default function ShippingReturnsPage() {
  return (
    <PageShell>
      <PageIntro eyebrow="Help" title="Shipping & returns" />
      <Prose sections={[
        {
          heading: "Shipping and delivery",
          body: (
            <>
              <p>Standard shipping is free (₹{policy.standardShippingFee}) to serviceable PIN codes in India. Each order is quality-checked and packed before dispatch.</p>
              <ul>
                <li>Ready-stock orders: dispatch in {policy.dispatchMin}–{policy.dispatchMax} working days after order and payment confirmation, as applicable. Delivery normally takes another {policy.transitMin}–{policy.transitMax} working days after dispatch.</li>
                <li>Pre-orders and custom stitching: timing depends on the individual piece. We confirm an item-specific dispatch estimate; where a date has not been confirmed, the dispatch date is to be confirmed. Ready-stock timelines do not apply to these pieces.</li>
                <li>If there is a delay, we will notify you and explain the applicable cancellation or refund options. Courier tracking is shared after dispatch.</li>
              </ul>
            </>
          ),
        },
        {
          heading: "Returns and exchanges",
          body: (
            <>
              <p id="standard-returns">For standard-size ready-made items, including standard-size pre-orders, request a return or exchange within {policy.returnDays} days of receipt. Items must be unused, unwashed and have original tags and packaging.</p>
              <ul>
                <li>For a size or choice change, the customer arranges and pays for return shipping.</li>
                <li>SAVLINO pays for return shipping if the item is wrong, damaged or defective.</li>
                <li>Custom-stitched and personalised pieces are not eligible for change-of-mind returns. Nothing in this policy limits your legal rights for wrong, defective or late-delivered items.</li>
              </ul>
            </>
          ),
        },
        {
          heading: "Refunds",
          body: <p>Once an accepted return is received and inspected, we initiate the refund to the original payment method within {policy.refundMin}–{policy.refundMax} working days. Bank or payment-provider processing can take additional time.</p>,
        },
        {
          heading: "Request help",
          body: <p>To request a return, exchange, cancellation or refund, <Link href="/contact" className="text-gold underline-offset-4 hover:underline">contact us</Link> with your order ID and the reason for the request.</p>,
        },
      ]} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationPolicy(site.url, site.name)) }} />
    </PageShell>
  );
}
