/* All network requests are loopback synthetic fixtures. No production application or vendor writes. */
import assert from "node:assert/strict";
import http from "node:http";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const site="http://127.0.0.1:43138",backend="http://127.0.0.1:43139";
const uid="11111111-2222-4333-8444-555555555555", appId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", vendorId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const user={id:uid,aud:"authenticated",role:"authenticated",email:"fixture@example.invalid",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const jwt=(r)=>["eyJhbGciOiJub25lIn0",Buffer.from(JSON.stringify({sub:uid,role:"authenticated",fixtureRole:r,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url"),"fixture"].join(".");
const session=r=>"base64-"+Buffer.from(JSON.stringify({access_token:jwt(r),refresh_token:"fixture",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user})).toString("base64url");
let app=null,vendor=null;
const records=[];
const mock=http.createServer(async(req,res)=>{
  const u=new URL(req.url,backend);
  res.setHeader("Content-Type","application/json");res.setHeader("Access-Control-Allow-Origin",site);res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info,x-supabase-api-version");
  if(req.method==="OPTIONS")return res.end();
  if(req.method==="HEAD"){res.setHeader("Content-Range","*/0");return res.end();}
  let role=null;try{role=JSON.parse(Buffer.from(req.headers.authorization.replace("Bearer ","").split(".")[1],"base64url").toString()).fixtureRole;}catch{}
  if(req.method==="POST"){
    let body="";for await(const chunk of req)body+=chunk;
    const data=JSON.parse(body);records.push(u.pathname);
    if(u.pathname.endsWith("/submit_partner_application")){
      const p=data.payload;assert.equal(p.business_name,"Fixture Partner");assert.equal(p.consent,true);assert.equal(p.trap,"");
      app={...p,id:appId,status:"new",review_note:"",vendor_id:null,created_at:new Date().toISOString(),consent_at:new Date().toISOString()};return res.end("true");
    }
    if(u.pathname.endsWith("/review_partner_application")&&role==="admin"){
      assert.equal(data.application_id,appId);
      if(data.decision==="review"&&app.status==="new"){app={...app,status:"reviewed",review_note:data.note};return res.end("null");}
      if(data.decision==="convert"&&app.status==="reviewed"){app={...app,status:"converted",vendor_id:vendorId,review_note:data.note};vendor={id:vendorId,name:app.business_name,model:app.relationship,status:"draft",agreement_ref:"",media_permission:false,approved_at:null};return res.end(JSON.stringify(vendorId));}
    }
    res.statusCode=405;return res.end('{"message":"Unexpected synthetic mutation"}');
  }
  if(req.method!=="GET"){res.statusCode=405;return res.end('{"message":"Unsupported"}');}
  if(u.pathname.endsWith("/user")){if(!role){res.statusCode=401;return res.end('{"message":"No authenticated fixture"}');}return res.end(JSON.stringify(user));}
  if(u.pathname.endsWith("/profiles"))return res.end(JSON.stringify({role:role??"none",full_name:"Fixture admin"}));
  const data=u.pathname.endsWith("/settings")?[{data:{}}]:u.pathname.endsWith("/partner_applications")&&role==="admin"&&app?[app]:u.pathname.endsWith("/vendor_partners")&&role==="admin"&&vendor?[vendor]:[];
  res.end(JSON.stringify(req.headers.accept==="application/vnd.pgrst.object+json"?data[0]??null:data));
});
await new Promise((resolve,reject)=>{mock.once("error",reject);mock.listen(43139,"127.0.0.1",resolve);});
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","43138"], {env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public-anon",NEXT_PUBLIC_SITE_URL:site,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
for(const stream of [next.stdout,next.stderr])stream.on("data",d=>process.stdout.write(d));
let browser;
try{
  for(let i=0;i<90;i++){try{if((await fetch(site+"/become-a-partner")).ok)break;}catch{}if(i===89)throw Error("Fixture route not ready");await new Promise(r=>setTimeout(r,1000));}
  browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-background-networking"]});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)?r.continue():r.abort();});
  const page=await context.newPage();await page.goto(site+"/become-a-partner");
  await page.getByRole("heading",{name:"Partner application",exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
  const preview=process.env.PREVIEW_SCREENSHOTS;if(preview){await mkdir(preview,{recursive:true});await page.screenshot({path:preview+"/01-partner-mobile.png",fullPage:true});}
  await page.getByLabel("Business / brand name").fill("Fixture Partner");
  await page.getByLabel("Contact person").fill("Fixture Contact");
  await page.getByLabel("Business email").fill("fixture@example.invalid");
  await page.getByLabel("Business mobile").fill("+91 9999990001");
  await page.getByLabel("Product category").selectOption("sarees");
  await page.getByLabel("City",{exact:true}).fill("Bhopal");
  await page.getByLabel("Relationship").selectOption("wholesale");
  await page.getByLabel("Fulfillment preference").selectOption("discuss");
  await page.getByLabel("Website (optional)").fill("https://example.invalid");
  await page.getByRole("checkbox").check();
  await page.getByRole("button",{name:"Submit application"}).click();
  await page.getByRole("heading",{name:"Thank you for applying."}).waitFor();
  assert.equal(records.length,1);assert.equal(app.status,"new");
  await page.setViewportSize({width:1440,height:1000});
  await context.addCookies([{name:"sb-127-auth-token",value:session("admin"),url:site}]);
  await page.goto(site+"/admin/vendors");
  await page.getByRole("button",{name:"Partner applications"}).click();
  await page.getByRole("button",{name:/Fixture Partner/}).click();
  await page.locator("dl").getByText("fixture@example.invalid",{exact:true}).waitFor();
  if(preview)await page.screenshot({path:preview+"/02-partner-admin-inbox.png",fullPage:true});
  await page.getByLabel("Internal review note (required)").fill("Fixture review");
  await page.getByRole("button",{name:"Mark reviewed"}).click();
  await page.getByRole("button",{name:"Create vendor draft"}).waitFor();
  await page.getByLabel("Internal review note (required)").fill("Fixture conversion");
  page.once("dialog",d=>d.accept());
  await page.getByRole("button",{name:"Create vendor draft"}).click();
  await page.getByRole("button",{name:/Fixture Partner.*Wholesale/i}).waitFor();
  assert.equal(vendor.status,"draft");assert.equal(vendor.media_permission,false);assert.equal(app.vendor_id,vendorId);
  assert.equal(records.length,3);
  if(preview)await page.screenshot({path:preview+"/03-linked-vendor-draft.png",fullPage:true});
  await context.clearCookies();await context.addCookies([{name:"sb-127-auth-token",value:session("staff"),url:site}]);
  await page.goto(site+"/admin/vendors");assert.equal(await page.getByRole("button",{name:"Partner applications"}).count(),0);
  console.log("PASS mobile public partner form, explicit consent receipt, admin application inbox, reviewed and linked vendor draft only, staff inaccessible; synthetic loopback records.");
}finally{await browser?.close();next.kill("SIGTERM");await new Promise(r=>mock.close(r));}
