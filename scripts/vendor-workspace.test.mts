import assert from "node:assert/strict";
import { test } from "node:test";
import { paise, economics, previewCSV, EXAMPLE_CSV, eligible, staleStock } from "../src/lib/vendors.ts";
test("money is integer paise; rejects fractions and ambiguous inputs", () => {
  assert.equal(paise("123.45"), 12345); assert.equal(paise("0.1"),10);
  for (const v of ["-1","1.001","1e3","Infinity","1,000"]) assert.throws(() => paise(v));
});
test("markup differs from estimated contribution margin", () => {
  const e=economics({cost_paise:50000,price_paise:100000,fee_paise:2000,logistics_paise:5000,returns_paise:3000});
  assert.equal(e.markup,100); assert.equal(e.margin,40); assert.equal(e.profit,40000);
});
test("valid CSV, duplicate SKU and invalid economics rejected", () => {
  assert.equal(previewCSV(EXAMPLE_CSV,[]).valid.length,1);
  assert.equal(previewCSV(EXAMPLE_CSV,["example-01"]).errors.length,1);
  assert.equal(previewCSV(EXAMPLE_CSV+"\n"+EXAMPLE_CSV.split("\n")[1],[]).errors.length,1);
  assert.equal(previewCSV(EXAMPLE_CSV.replace("500.00","-1"),[]).errors.length,1);
  assert.equal(previewCSV(EXAMPLE_CSV.replace("Sample garment",'"Sample, garment"'),[]).valid[0].name,"Sample, garment");
});
test("approval and rights gate, stale stock", () => {
  const v={id:"x",name:"Synthetic",model:"reseller" as const,status:"approved" as const,agreement_ref:"",media_permission:false,approved_at:"2026-01-01"};
  assert.equal(eligible(v),false);
  assert.equal(eligible({...v,agreement_ref:"Synthetic ref",media_permission:true}),true);
  assert.equal(eligible({...v,status:"paused",agreement_ref:"Synthetic ref",media_permission:true}),false);
  assert.equal(staleStock({stock_at:"2026-01-01"},Date.parse("2026-01-03")),true);
});
