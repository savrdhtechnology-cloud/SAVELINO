import test from "node:test";
import assert from "node:assert/strict";
import { workerReadiness, validQuantity, orderedSizes, isDefaultSize, masterReferenceId, setMasterReference, referencePhoto, hasMaterialEstimate, REQUIRED_FINISHED, REQUIRED_CUTTING } from "../src/lib/designlab/worker-card.ts";
const design={id:"d",status:"approved",archived:false};
const order={id:"o",design_id:"d",status:"assigned",tailor_name:"Fixture tailor"};
const item={id:"i",order_id:"o",revision_id:"r",size_label:"M",quantity:10};
const revision={id:"r",pattern_id:"p",size_label:"M",status:"approved",sample_verified:true,unit:"in" as const,garment:Object.fromEntries(REQUIRED_FINISHED.map(k=>[k,"10"])),body:{},cutting:Object.fromEntries(REQUIRED_CUTTING.map(k=>[k,"11"])),seam_allowance:1};
test("only the exact approved physical-sample verified revision on an active assigned job is production ready",()=>{
 assert(workerReadiness(design,"p",revision,order,item).ready);
 for(const status of ["draft","pattern_approved","cancelled","completed"])assert(!workerReadiness(design,"p",revision,{...order,status},item).ready);
 for(const bad of [{...revision,id:"other"},{...revision,pattern_id:"other"},{...revision,size_label:"L"},{...revision,status:"superseded"},{...revision,sample_verified:false},{...revision,garment:{}},{...revision,cutting:{bust:"bad"}},{...revision,seam_allowance:null}])assert(!workerReadiness(design,"p",bad,order,item).ready);
 assert(!workerReadiness({...design,archived:true},"p",revision,order,item).ready);
 assert(!workerReadiness({...design,status:"new"},"p",revision,order,item).ready);
 assert(!workerReadiness(design,"p",revision,{...order,design_id:"forged"},item).ready);
 assert(!workerReadiness(design,"p",revision,order,{...item,order_id:"forged"}).ready);
 assert(!workerReadiness(design,"p",revision,order,{...item,quantity:10001}).ready);
 assert(!workerReadiness(design,"p",revision).ready);
 assert(!workerReadiness(design,"p",undefined,order,item).ready);
});
test("S M L standard; XL and historic custom sizes kept as optional",()=>{
 assert.deepEqual(orderedSizes(["XL","L","M","S","XXL","S"]),["S","M","L","XL","XXL"]);
 assert(isDefaultSize("S"));assert(!isDefaultSize("XL"));
 assert(validQuantity(1));assert(validQuantity(10000));assert(!validQuantity(1.2));assert(!validQuantity(-1));
});
test("explicit master reference may only link an existing Detail image, never a guessed photo or URL",()=>{
 const id="11111111-2222-4333-8444-555555555555";
 const notes=setMasterReference("Keep grain aligned",id);assert.equal(masterReferenceId(notes),id);
 assert.equal(referencePhoto([{id,angle:"detail"}],notes)?.id,id);
 assert.equal(referencePhoto([{id,angle:"front"}],notes),undefined);
 assert.equal(referencePhoto([],notes),undefined);
 assert.equal(setMasterReference(notes,"https://invalid.example"),"Keep grain aligned");
 assert.equal(setMasterReference(notes,""),"Keep grain aligned");
});
test("material estimate requires actual garment bust/length and explicit seam, not fallback defaults",()=>{
 assert(hasMaterialEstimate({garment:{bust:"38",front_length:"13",back_length:"13"},seam:1}));
 assert(!hasMaterialEstimate({garment:{bust:"38"},seam:1}));assert(!hasMaterialEstimate({garment:{bust:"",front_length:"13",back_length:"13"},seam:1}));
});
