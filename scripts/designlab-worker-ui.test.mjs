/* Synthetic loopback-only fixture; no real production orders, images, approvals, or messages. */
import assert from "node:assert/strict";
import http from "node:http";
import {mkdir} from "node:fs/promises";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
const site="http://127.0.0.1:43158",backend="http://127.0.0.1:43159";
const uid="11111111-2222-4333-8444-555555555555",did="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",pid="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",rid="cccccccc-cccc-4ccc-8ccc-cccccccccccc",oid="dddddddd-dddd-4ddd-8ddd-dddddddddddd",iid="eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const xlrev="f1111111-1111-4111-8111-111111111111",xlitem="f2222222-2222-4222-8222-222222222222";
const user={id:uid,aud:"authenticated",role:"authenticated",email:"fixture@example.invalid",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const jwt=r=>["eyJhbGciOiJub25lIn0",Buffer.from(JSON.stringify({sub:uid,role:"authenticated",fixtureRole:r,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url"),"fixture"].join(".");
const session=r=>"base64-"+Buffer.from(JSON.stringify({access_token:jwt(r),refresh_token:"fixture",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user})).toString("base64url");
const urls=["model-cover","01-front","02-back","03-angle","model-cover","01-front"].map((f,i)=>"/products/catalog-review/"+(i<4?"rani-pink-pearl-scallop-blouse":"mirror-work-multicolour-blouse")+"/"+f+".webp");
const images=urls.map((url,i)=>({id:`a0000000-0000-4000-8000-00000000000${i}`,design_id:did,url,position:i,angle:["front","side","back","detail","unlabeled","detail"][i],file_name:"fixture-"+i+".webp"}));
const master=images[3].id;
let design={id:did,design_code:"SV-FIXTURE",name:"Synthetic worker design",category:"Blouse",color:"Black",fabric:"Cotton",lining:"Cotton lining",neckline:"Square",sleeve:"Sleeveless",closure:"Hooks",stitching_notes:"Fixture note",status:"approved",archived:false,designlab_images:images};
const body={bust:"36",waist:"28",shoulder:"14",front_length:"13",back_length:"13",armhole:"7",front_neck_depth:"8.5",back_neck_depth:"2.5",neck_width:"3"};
const garment={...body,bust:"38",waist:"30"},cutting={...garment,bust:"42",front_length:"16",back_length:"16",shoulder:"16",hem_allowance:"1"};
const baseRev={pattern_id:pid,status:"approved",sample_verified:true,revision:2,unit:"in",body,garment,cutting,ease:{},seam_allowance:1,cutting_notes:"Fixture approved note\n[Master reference image ID: "+master+"]",stitching_notes:"Fixture stitch",sample_verified_by:"Fixture tailor",approved_at:"2026-01-01T00:00:00Z"};
let revs=[{...baseRev,id:rid,size_label:"M"},{...baseRev,id:xlrev,size_label:"XL",revision:1}];
const items=[{id:iid,order_id:oid,revision_id:rid,size_label:"M",quantity:10,produced_qty:0,accepted_qty:0,rejected_qty:0,rework_qty:0},{id:xlitem,order_id:oid,revision_id:xlrev,size_label:"XL",quantity:2,produced_qty:0,accepted_qty:0,rejected_qty:0,rework_qty:0}];
let order={id:oid,order_no:"FIX-JOB",design_id:did,status:"assigned",tailor_name:"Fixture tailor",tailor_phone:"",delivery_date:"2027-01-12",fabric:"Cotton",lining:"Cotton lining",color:"Black",instructions:"Fixture job only",notes:"",designlab_order_items:items,designlab_designs:design};
let writes=0;
const mock=http.createServer((req,res)=>{
 const u=new URL(req.url,backend);res.setHeader("Content-Type","application/json");res.setHeader("Access-Control-Allow-Origin",site);res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info,x-supabase-api-version");
 if(req.method==="OPTIONS")return res.end();if(req.method==="HEAD"){res.setHeader("Content-Range","*/0");return res.end();}
 if(req.method!=="GET"){writes++;res.statusCode=405;return res.end('{"message":"No fixture mutations"}');}
 let role;try{role=JSON.parse(Buffer.from(req.headers.authorization.replace("Bearer ","").split(".")[1],"base64url").toString()).fixtureRole;}catch{}
 if(u.pathname.endsWith("/user")){if(!role){res.statusCode=401;return res.end('{"message":"No fixture login"}');}return res.end(JSON.stringify(user));}
 let data=[];
 if(u.pathname.endsWith("/profiles"))data=[{id:uid,role:role??"customer",full_name:"Fixture staff"}];
 if(u.pathname.endsWith("/settings"))data=[{data:{}}];
 if(["admin","staff"].includes(role)){
  if(u.pathname.endsWith("/designlab_designs"))data=[design];
  if(u.pathname.endsWith("/designlab_patterns"))data=[{id:pid,design_id:did,pattern_code:"PT-FIX"}];
  if(u.pathname.endsWith("/designlab_pattern_revisions"))data=revs;
  if(u.pathname.endsWith("/designlab_size_templates"))data=["S","M","L","XL"].map((size_label,i)=>({...baseRev,id:"template-"+i,size_label,sort_order:i,verified:false}));
  if(u.pathname.endsWith("/designlab_tailor_orders"))data=[order];
  for(const key of ["id","design_id","design_code","pattern_id"]){const value=u.searchParams.get(key);if(value?.startsWith("eq."))data=data.filter(row=>row[key]===value.slice(3));}
 }
 res.end(JSON.stringify(req.headers.accept==="application/vnd.pgrst.object+json"?data[0]??null:data));
});
await new Promise((resolve,reject)=>{mock.once("error",reject);mock.listen(43159,"127.0.0.1",resolve);});
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public-anon",NEXT_PUBLIC_SITE_URL:site,NEXT_TELEMETRY_DISABLED:"1"};
const buildFixture=process.env.BUILD_FIXTURE==="1";
const built=buildFixture||process.env.TEST_BUILT==="1";
if(buildFixture){const p=spawn(process.execPath,["node_modules/next/dist/bin/next","build"],{env,stdio:"inherit"});const code=await new Promise((res,rej)=>{p.once("exit",res);p.once("error",rej)});if(code!==0){mock.close();throw Error("Fixture build failed");}}
const next=spawn(process.execPath,["node_modules/next/dist/bin/next",built?"start":"dev","--hostname","127.0.0.1","--port","43158"],{env,stdio:["ignore","pipe","pipe"]});
for(const s of [next.stdout,next.stderr])s.on("data",d=>process.stdout.write(d));
let browser;
try {
 for(let i=0;i<90;i++){try{if((await fetch(site+"/admin/login")).ok)break;}catch{}if(i===89)throw Error("Fixture route not ready");await new Promise(r=>setTimeout(r,1000));}
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox","--disable-background-networking"]});
 const ctx=await browser.newContext({viewport:{width:1000,height:1250},permissions:["clipboard-read","clipboard-write"]});
 await ctx.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)?r.continue():r.abort();});
 const path="/admin/print/designlab/worker/"+did;
 const anon=await ctx.request.get(site+path+"?size=M",{maxRedirects:0});assert([302,307,308].includes(anon.status()));
 await ctx.addCookies([{name:"sb-127-auth-token",value:session("admin"),url:site}]);
 const page=await ctx.newPage();
 const preview=process.env.PREVIEW_SCREENSHOTS;if(preview)await mkdir(preview,{recursive:true});
 assert.equal((await page.goto(site+path+"?size=M&quantity=999")).status(),200);
 await page.locator(".worker-alert").waitFor();assert.match(await page.locator(".worker-alert").innerText(),/SAMPLE ONLY · NOT FOR CUTTING/);
 assert.equal(await page.getByText("Verified measurements / मंजूर नाप",{exact:false}).count(),0);
 assert.equal(await page.locator(".worker-reference-grid figure").count(),6);
 assert.deepEqual(await page.locator(".worker-reference-grid figcaption").allTextContents(),["Photo 1 · front","Photo 2 · side","Photo 3 · back","Photo 4 · detail","Photo 5 · Unlabeled reference","Photo 6 · detail"]);
 await page.getByRole("button",{name:/Copy WhatsApp message/}).click();await page.getByRole("status").filter({hasText:"Copied."}).waitFor();
 assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/SAMPLE ONLY/);
 assert.doesNotMatch(await page.evaluate(()=>navigator.clipboard.readText()),/999|Qty:/);
 if(preview){await page.locator(".worker-paper").screenshot({path:preview+"/01-sample-draft.png"});}
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await page.setViewportSize({width:1000,height:1250});
 assert.equal((await page.goto(site+path+"?order="+oid+"&item="+iid+"&size=XL&quantity=999")).status(),200);
 await page.locator(".worker-alert.ready").waitFor();assert.match(await page.locator(".worker-alert").innerText(),/RELEASED JOB · APPROVED REVISION/);
 assert.match(await page.locator(".worker-paper").innerText(),/10 pcs/);
 assert.match(await page.locator(".worker-paper").innerText(),/Pattern PT-FIX · rev 2/);
 assert.equal(await page.locator(".worker-reference-grid figure").count(),6);
 assert.match(await page.locator(".worker-reference-grid figcaption").nth(3).innerText(),/APPROVED REVISION MASTER REFERENCE/);
 assert.match(await page.locator(".worker-paper").innerText(),/Verified measurements/);
 await page.getByRole("button",{name:/Copy WhatsApp message/}).click();await page.getByRole("status").filter({hasText:"Copied."}).waitFor();
 assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Size: M · Qty: 10 pcs · Rev: 2/);
 assert.doesNotMatch(await page.evaluate(()=>navigator.clipboard.readText()),/999|https?:\/\//);
 await page.evaluate(()=>{window.__workerPrinted=false;window.print=()=>{window.__workerPrinted=true;};});
 await page.getByRole("button",{name:"Print / Save as PDF"}).click();
 await page.waitForFunction(()=>window.__workerPrinted===true);
 if(preview){await page.locator(".worker-paper").screenshot({path:preview+"/02-verified-card.png"});await page.pdf({path:preview+"/02-verified-card.pdf",format:"A4",printBackground:true});}
 await page.locator(".worker-reference-grid img").last().evaluate(img=>{img.src="/missing-worker-photo.webp";});
 await page.evaluate(()=>{window.__workerPrinted=false;});
 await page.getByRole("button",{name:"Print / Save as PDF"}).click();
 await page.getByRole("status").filter({hasText:"failed to load"}).waitFor();
 assert.equal(await page.evaluate(()=>window.__workerPrinted),false);
 order={...order,status:"draft"};
 assert.equal((await page.goto(site+path+"?order="+oid+"&item="+iid)).status(),200);
 await page.locator(".worker-alert").waitFor();assert.match(await page.locator(".worker-alert").innerText(),/SAMPLE ONLY · NOT FOR CUTTING/);
 assert.equal(await page.getByText("Verified measurements / मंजूर नाप",{exact:false}).count(),0);
 order={...order,status:"assigned"};revs=revs.map(r=>r.id===rid?{...r,sample_verified:false}:r);
 await page.goto(site+path+"?order="+oid+"&item="+iid);
 await page.locator(".worker-alert").waitFor();assert.match(await page.locator(".worker-alert").innerText(),/SAMPLE ONLY · NOT FOR CUTTING/);
 revs=revs.map(r=>r.id===rid?{...r,sample_verified:true}:r);
 assert.equal((await page.goto(site+path+"?order="+oid+"&item=bad")).status(),404);
 assert.equal((await page.goto(site+"/admin/designlab/orders")).status(),200);
 await page.getByLabel("Design",{exact:true}).selectOption(did);
 await page.getByLabel("Quantity size M").waitFor();
 assert.equal(await page.getByLabel("Quantity size XL").count(),0);
 await page.getByRole("checkbox",{name:"Include additional approved sizes (XL etc.)"}).check();
 await page.getByLabel("Quantity size XL").waitFor();
 assert(await page.getByRole("link",{name:/Worker card · M/}).count()>0);
 assert.equal(writes,0);
 console.log("PASS worker card staff guard, exact linked size/quantity/revision, draft and revoked verification masking, all six ordered photo references, approved uploaded master, manual clipboard only, default S/M/L and optional XL, forged item denial; no writes.");
}finally{await browser?.close();next.kill("SIGTERM");await new Promise(r=>mock.close(r));}
