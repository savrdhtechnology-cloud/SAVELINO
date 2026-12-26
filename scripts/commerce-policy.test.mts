import assert from "node:assert/strict";
import { COMMERCE_POLICY, expectedDispatchLabel, organizationPolicy, preorderDispatchDates, preorderShipping, readyStockShipping, safeJsonLd } from "../src/lib/commerce-policy.ts";

const now = new Date("2026-12-29T06:00:00Z");
for (const input of [undefined, null, "", "2026-11-10", "2026-12-28", "2027-02-30", "20226-12-30", "not a date"]) {
  assert.equal(expectedDispatchLabel(input, now), "", "No stale or invalid promise: " + input);
}
assert.match(expectedDispatchLabel("2026-12-29", now), /29 Dec 2026/);
assert.match(expectedDispatchLabel("2027-01-02", now, "long"), /2 January 2027/);
assert.equal(expectedDispatchLabel("2026-12-29", new Date("2026-12-29T19:00:00Z")), "", "Date rolls at IST midnight");
const organization = organizationPolicy("https://www.savlino.in", "SAVLINO");
assert.equal(organization["@type"], "OnlineStore");
assert.equal(organization.hasMerchantReturnPolicy.merchantReturnDays, 7);
assert.equal(organization.hasMerchantReturnPolicy.applicableCountry, "IN");
assert.equal(organization.hasMerchantReturnPolicy.customerRemorseReturnFees, "https://schema.org/ReturnFeesCustomerResponsibility");
assert.equal(organization.hasMerchantReturnPolicy.itemDefectReturnFees, "https://schema.org/FreeReturn");
assert.equal(organization.hasMerchantReturnPolicy["@id"], "https://www.savlino.in/shipping-returns#standard-returns");
const ready = readyStockShipping("live", 5, 0)!;
assert.equal(ready.shippingRate.value, COMMERCE_POLICY.standardShippingFee);
assert.equal(ready.shippingDestination.addressCountry, "IN");
assert.deepEqual(ready.deliveryTime.handlingTime, {"@type":"QuantitativeValue",minValue:2,maxValue:3,unitCode:"DAY"});
assert.deepEqual(ready.deliveryTime.transitTime, {"@type":"QuantitativeValue",minValue:3,maxValue:7,unitCode:"DAY"});
assert.equal(readyStockShipping("upcoming", 10, 0), undefined);
assert.equal(readyStockShipping("live", 0, 0), undefined);
assert.equal(readyStockShipping("live", 5, 99), undefined);
assert.equal(readyStockShipping("draft", 5, 0), undefined);
const preorder = preorderShipping("upcoming", "2027-01-15", 0, now)!;
assert.equal(preorder.shippingDestination.addressCountry, "IN");
assert.equal(preorder.shippingRate.value, 0);
assert.deepEqual(preorder.deliveryTime.transitTime, {"@type":"QuantitativeValue",minValue:3,maxValue:7,unitCode:"DAY"});
assert(!("handlingTime" in preorder.deliveryTime), "Never imply fixed handling for a preorder");
for (const date of [null, undefined, "2026-11-10", "2026-12-29", "2027-02-30", "20226-01-15"]) assert.equal(preorderShipping("upcoming", date, 0, now), undefined);
assert.equal(preorderShipping("live", "2027-01-15", 0, now), undefined);
assert.equal(preorderShipping("upcoming", "2027-01-15", 99, now), undefined);
assert.deepEqual(preorderDispatchDates([
  { id: "known", status: "upcoming", expected_at: "2027-01-15" },
  { id: "stale", status: "upcoming", expected_at: "2026-11-10" },
  { id: "live", status: "live", expected_at: "2027-01-15" },
  { id: "unrequested", status: "upcoming", expected_at: "2027-01-15" },
], ["known","stale","live"], now), { known: "2027-01-15" });
const dangerous = {name:"</script><script>alert(1)</script>"};
assert.equal(safeJsonLd(dangerous).includes("<"), false);
assert.deepEqual(JSON.parse(safeJsonLd(dangerous)), dangerous);
console.log("PASS policy facts, IST date validation, SKU-independent return references, ready and future-preorder shipping details without handling, safe JSON-LD");
