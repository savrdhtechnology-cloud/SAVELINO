/* Isolated admin route fixture — synthetic only; no production connections or writes. */
import assert from "node:assert/strict";
import http from "node:http";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const site="http://127.0.0.1:43128", backend="http://127.0.0.1:43129";
const uid="11111111-2222-4333-8444-555555555555";
const user={id:uid,aud:"authenticated",role:"authenticated",email:"fixture@example.invalid",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const jwt=(role)=>["eyJhbGciOiJub25lIn0",Buffer.from(JSON.stringify({sub:uid,role:"authenticated",fixtureRole:role,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url"),"fixture"].join(".");
const session=(role)=>"base64-"+Buffer.from(JSON.stringify({access_token:jwt(role),refresh_token:"fixture",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user})).toString("base64url");
let approvedFixture=false;
const mock=http.createServer((req,res)=>{
  const url=new URL(req.url,backend);
  res.setHeader("Content-Type","application/json");
  res.setHeader("Access-Control-Allow-Origin",site);
  res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info,x-supabase-api-version");
  if(req.method==="OPTIONS")return res.end();
  if(req.method==="HEAD"){res.setHeader("Content-Range","*/0");return res.end();}
  if(req.method!=="GET"){res.statusCode=405;return res.end('{"message":"No mutations in fixture"}');}
  const bearer=req.headers.authorization?.replace("Bearer ","");
  const role=bearer===jwt("admin")?"admin":bearer===jwt("staff")?"staff":null;
  // Tokens generated at different seconds are read only in this loopback fixture.
  let parsedRole=role;try{parsedRole=JSON.parse(Buffer.from(bearer.split(".")[1],"base64url").toString()).fixtureRole;}catch{}
  if(url.pathname.endsWith("/user")){if(!parsedRole){res.statusCode=401;return res.end('{"message":"No authenticated fixture"}');}return res.end(JSON.stringify(user));}
  if(url.pathname.endsWith("/profiles"))return res.end(JSON.stringify({role:parsedRole??"none",full_name:"Fixture admin"}));
  let data=url.pathname.endsWith("/settings")?[{data:{}}]:[];
  if(approvedFixture && url.pathname.includes("/vendor_")) console.log("Fixture vendor read",url.pathname,"role",parsedRole);
  if(approvedFixture && parsedRole==="admin"){
    if(url.pathname.endsWith("/vendor_partners"))data=[{id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",name:"Fixture supplier",model:"reseller",status:"approved",agreement_ref:"Fixture agreement",media_permission:true,approved_at:new Date().toISOString()}];
    if(url.pathname.endsWith("/vendor_brands"))data=[{id:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",vendor_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",name:"Fixture brand"}];
    if(url.pathname.endsWith("/products"))data=[{sku:"FIXTURE-STORE"}];
  }
  res.end(JSON.stringify(req.headers.accept==="application/vnd.pgrst.object+json"?data[0]??null:data));
});
await new Promise((resolve,reject)=>{mock.once("error",reject);mock.listen(43129,"127.0.0.1",resolve);});
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","43128"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public-anon",NEXT_PUBLIC_SITE_URL:site,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
for(const stream of [next.stdout,next.stderr])stream.on("data",d=>process.stdout.write(d));
let browser;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
  for(let i=0;i<90;i++){try{if((await fetch(site+"/admin/login")).ok)break;}catch{}if(i===89)throw Error("Fixture not ready");await wait(1000);}
  const anonymous=await fetch(site+"/admin/vendors",{redirect:"manual"});
  assert.equal(anonymous.status,307);assert(anonymous.headers.get("location").includes("/admin/login"));
  browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-background-networking"]});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)?r.continue():r.abort();});
  await context.addCookies([{name:"sb-127-auth-token",value:session("admin"),url:site}]);
  const page=await context.newPage();
  await page.goto(site+"/admin/vendors");
  await page.getByText("Private, manual mode",{exact:true}).waitFor();
  await page.getByText("No vendors yet",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Catalogue & inventory"}).click();
  await page.getByText("No staged catalogue",{exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Save draft batch"}).isEnabled(),false);
  const preview=process.env.PREVIEW_SCREENSHOTS;
  if(preview){await mkdir(preview,{recursive:true});await page.screenshot({path:preview+"/04-vendor-catalog.png",fullPage:true});}
  await page.getByRole("button",{name:"Vendors & brands",exact:true}).click();
  if(preview)await page.screenshot({path:preview+"/05-vendor-onboarding.png",fullPage:true});
  approvedFixture=true;
  await page.reload();
  await page.getByRole("button",{name:/Fixture supplier.*Authorized reseller/i}).waitFor();
  await page.getByRole("button",{name:"Catalogue & inventory"}).click();
  await page.getByLabel("Destination brand").selectOption("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  const headers="sku,name,cost,selling_price,fees,logistics,returns_allowance,stock";
  await page.getByLabel("CSV contents").fill(headers+"\nFIXTURE-STORE,Duplicate,500,1000,20,50,30,3");
  await page.getByRole("button",{name:"Validate & preview"}).click();
  await page.getByText("Duplicate SKU: FIXTURE-STORE",{exact:false}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Save draft batch"}).isEnabled(),false);
  await page.getByLabel("CSV contents").fill(headers+"\nFIXTURE-NEW,Fixture garment,500,1000,20,50,30,3");
  await page.getByRole("button",{name:"Validate & preview"}).click();
  await page.getByText("margin 40.0%",{exact:false}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Save draft batch"}).isEnabled(),true);
  if(preview)await page.screenshot({path:preview+"/06-vendor-approved-price-preview.png",fullPage:true});
  await context.clearCookies();await context.addCookies([{name:"sb-127-auth-token",value:session("staff"),url:site}]);
  await page.goto(site+"/admin/vendors");
  assert.equal(await page.getByText("Private, manual mode",{exact:true}).count(),0);
  console.log("PASS unauthenticated route redirect, admin tabs/empty states and disabled unapproved import, valid and duplicate CSV/price previews, staff blocked; synthetic loopback fixture only.");
}finally{await browser?.close();next.kill("SIGTERM");await new Promise(r=>mock.close(r));}
