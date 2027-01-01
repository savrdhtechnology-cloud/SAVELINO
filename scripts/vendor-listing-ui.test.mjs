/* Disposable loopback only, no production writes, media or actual orders. */
import assert from "node:assert/strict";
import http from "node:http";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const site="http://127.0.0.1:43148",backend="http://127.0.0.1:43149";
const uid="11111111-2222-4333-8444-555555555555",vid="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",bid="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",iid="cccccccc-cccc-4ccc-8ccc-cccccccccccc",lid="dddddddd-dddd-4ddd-8ddd-dddddddddddd",pid="eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",cat="ffffffff-ffff-4fff-8fff-ffffffffffff";
const user={id:uid,aud:"authenticated",role:"authenticated",email:"fixture@example.invalid",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const jwt=(r)=>["eyJhbGciOiJub25lIn0",Buffer.from(JSON.stringify({sub:uid,role:"authenticated",fixtureRole:r,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url"),"fixture"].join(".");
const session=r=>"base64-"+Buffer.from(JSON.stringify({access_token:jwt(r),refresh_token:"fixture",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user})).toString("base64url");
let listing=null;const requests=[];
const mock=http.createServer(async(req,res)=>{
  const u=new URL(req.url,backend);res.setHeader("Content-Type","application/json");res.setHeader("Access-Control-Allow-Origin",site);res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info,x-supabase-api-version");
  if(req.method==="OPTIONS")return res.end();if(req.method==="HEAD"){res.setHeader("Content-Range","*/0");return res.end();}
  let role=null;try{role=JSON.parse(Buffer.from(req.headers.authorization.replace("Bearer ","").split(".")[1],"base64url").toString()).fixtureRole;}catch{}
  if(req.method==="POST"){
    let body="";for await(const chunk of req)body+=chunk;
    const p=JSON.parse(body);requests.push(u.pathname);
    if(role==="admin"&&u.pathname.endsWith("/create_vendor_product_draft")){assert.equal(p.item,iid);assert.equal(p.category,cat);assert.equal(p.catalogue_ref,"Fixture catalogue");listing={id:lid,vendor_item_id:iid,product_id:pid,state:"draft",catalogue_ref:p.catalogue_ref,photo_rights_ref:p.photo_ref,terms_ref:p.terms_ref,review_note:"",created_at:new Date().toISOString()};return res.end(JSON.stringify(lid));}
    if(role==="admin"&&u.pathname.endsWith("/review_vendor_product_draft")){assert.equal(p.listing,lid);assert.equal(p.decision,"review");listing={...listing,state:"reviewed",review_note:p.note};return res.end("true");}
    if(role==="admin"&&u.pathname.endsWith("/simulate_vendor_quote")){assert.equal(listing.state,"reviewed");assert.equal(p.quantity,2);assert.equal(p.payment_method,"upi");return res.end(JSON.stringify({simulation:true,sku:"FIX-LIST",quantity:2,payment_method:"upi",recipient:"SAVLINO merchant",supplier:"Fixture supplier",gross_paise:200000,estimated_supplier_cost_paise:100000,fees_paise:4000,logistics_paise:10000,returns_allowance_paise:6000,contribution_paise:80000}));}
    if(role==="admin"&&u.pathname.endsWith("/is_vendor_product_held")){assert.equal(p.p_product,pid);return res.end("true");}
    res.statusCode=405;return res.end('{"message":"Unexpected fixture mutation"}');
  }
  if(req.method!=="GET"){res.statusCode=405;return res.end('{"message":"Unsupported"}');}
  if(u.pathname.endsWith("/user")){if(!role){res.statusCode=401;return res.end('{"message":"No authenticated fixture"}');}return res.end(JSON.stringify(user));}
  if(u.pathname.endsWith("/profiles"))return res.end(JSON.stringify({role:role??"none",full_name:"Fixture admin"}));
  let data=u.pathname.endsWith("/settings")?[{data:{}}]:[];
  if(role==="admin"){
    if(u.pathname.endsWith("/vendor_partners"))data=[{id:vid,name:"Fixture supplier",model:"wholesale",status:"approved",agreement_ref:"Fixture terms",media_permission:true,approved_at:new Date().toISOString()}];
    if(u.pathname.endsWith("/vendor_brands"))data=[{id:bid,vendor_id:vid,name:"Fixture brand"}];
    if(u.pathname.endsWith("/vendor_items"))data=[{id:iid,brand_id:bid,sku:"FIX-LIST",name:"Fixture garment",cost_paise:50000,price_paise:100000,fee_paise:2000,logistics_paise:5000,returns_paise:3000,stock:3,stock_at:new Date().toISOString()}];
    if(u.pathname.endsWith("/vendor_listing_drafts"))data=listing?[listing]:[];
    if(u.pathname.endsWith("/categories"))data=[{id:cat,name:"Fixture category",slug:"fixture",sort_order:0,is_visible:true}];
    if(u.pathname.endsWith("/products")&&listing)data=[{id:pid,sku:"FIX-LIST",name:"Fixture garment",slug:"vendor-draft-fixture",category_id:cat,status:"draft",stock:0,price:1000,images:[],sizes:[],colors:[],features:[],creative:{}}];
  }
  res.end(JSON.stringify(req.headers.accept==="application/vnd.pgrst.object+json"?data[0]??null:data));
});
await new Promise((resolve,reject)=>{mock.once("error",reject);mock.listen(43149,"127.0.0.1",resolve);});
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","43148"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public-anon",NEXT_PUBLIC_SITE_URL:site,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
for(const stream of [next.stdout,next.stderr])stream.on("data",d=>process.stdout.write(d));
let browser;
try{
  for(let i=0;i<90;i++){try{if((await fetch(site+"/admin/login")).ok)break;}catch{}if(i===89)throw Error("Fixture route not ready");await new Promise(r=>setTimeout(r,1000));}
  browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-background-networking"]});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)?r.continue():r.abort();});
  await context.addCookies([{name:"sb-127-auth-token",value:session("admin"),url:site}]);
  const page=await context.newPage();await page.goto(site+"/admin/vendors");
  await page.getByRole("button",{name:"Listing staging"}).click();
  await page.getByLabel("Staged vendor SKU").selectOption(iid);
  await page.getByLabel("Existing product category").selectOption(cat);
  await page.getByLabel("Verified catalogue rights reference").fill("Fixture catalogue");
  await page.getByLabel("Verified owned / licensed photo reference (no upload)").fill("Fixture photo rights");
  await page.getByLabel("Verified commercial terms reference").fill("Fixture terms");
  await page.getByRole("checkbox").check();
  await page.getByRole("button",{name:"Create private product draft"}).click();
  await page.getByRole("link",{name:"Open held product draft"}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Calculate simulation"}).isEnabled(),false);
  await page.getByLabel("Internal review note").fill("Fixture review");
  await page.getByRole("button",{name:"Review evidence"}).click();
  await page.getByRole("button",{name:"Calculate simulation"}).waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(b=>b.textContent.includes("Calculate simulation")&&!b.disabled));
  await page.getByLabel("Quantity (1–10)").fill("2");
  await page.getByRole("button",{name:"Calculate simulation"}).click();
  await page.getByText("Estimated supplier cost (not payable)",{exact:true}).waitFor();
  await page.getByText("₹800.00",{exact:true}).waitFor();
  const preview=process.env.PREVIEW_SCREENSHOTS;
  if(preview){await mkdir(preview,{recursive:true});await page.screenshot({path:preview+"/01-private-listing-simulation.png",fullPage:true});}
  await page.getByRole("link",{name:"Open held product draft"}).click();
  await page.getByText("Publication on hold",{exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:/Approve & publish/}).count(),0);
  if(preview)await page.screenshot({path:preview+"/02-held-product-studio.png",fullPage:true});
  assert.equal(requests.filter(x=>/place_order|payments|vendor_operations|product_images/.test(x)).length,0);
  console.log("PASS staged SKU → one private draft → evidence review → simulated merchant/supplier quote → held Product Studio. No order, payment or media requests.");
}finally{await browser?.close();next.kill("SIGTERM");await new Promise(r=>mock.close(r));}
