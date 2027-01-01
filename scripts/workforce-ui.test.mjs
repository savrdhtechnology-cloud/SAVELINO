/* Disposable loopback-only mock for the real authenticated UI. No live database, messages, publication, or external APIs. */
import assert from "node:assert/strict";
import http from "node:http";
import {deflateSync} from "node:zlib";
import {mkdir} from "node:fs/promises";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
const site="http://127.0.0.1:43168",backend="http://127.0.0.1:43169";
const uid="11111111-2222-4333-8444-555555555555",iid="33333333-3333-4333-8333-333333333333",aid="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const user={id:uid,aud:"authenticated",role:"authenticated",email:"fixture@example.invalid",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const jwt=r=>["eyJhbGciOiJub25lIn0",Buffer.from(JSON.stringify({sub:uid,role:"authenticated",fixtureRole:r,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url"),"fixture"].join(".");
const session=r=>"base64-"+Buffer.from(JSON.stringify({access_token:jwt(r),refresh_token:"fixture",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user})).toString("base64url");
// Actual decodable synthetic artwork (128×96; three colored regions), not a placeholder pixel.
function chunk(type,data){const b=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const octet of b){crc^=octet;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}const head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([head,b,tail]);}
const header=Buffer.alloc(13);header.writeUInt32BE(128,0);header.writeUInt32BE(96,4);header[8]=8;header[9]=2;
const pixels=Buffer.alloc(96*(1+128*3));for(let y=0;y<96;y++)for(let x=0;x<128;x++){const at=y*385+1+x*3;const color=x<43?[111,17,42]:x<86?[235,196,113]:[247,237,224];pixels.set(color,at);}
const png=Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",header),chunk("IDAT",deflateSync(pixels)),chunk("IEND",Buffer.alloc(0))]);
let tasks=[],receipts=[],artifacts=[],uploads=[],writes=[],readMessages=[],previewGets=[];
let denyPreview=false,wrongPreviewMime=false;
let msg={id:iid,topic:"Ready-made sizing",handled:false,created_at:"2027-01-01T00:00:00Z",name:"Synthetic Visitor",email:"fixture@example.invalid",phone:"",message:"Fixture inquiry about sizing, never a real customer."};
const event=(t,type,note,source="admin",ref="")=>receipts.unshift({id:crypto.randomUUID(),task_id:t.id,event_type:type,task_status:t.status,source,note,evidence_ref:ref,actor:uid,recorded_at:new Date().toISOString(),workforce_tasks:{title:t.title,role_key:t.role_key}});
const mock=http.createServer(async(req,res)=>{
 try{
 const u=new URL(req.url,backend);res.setHeader("Content-Type","application/json");res.setHeader("Access-Control-Allow-Origin",site);res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info,x-supabase-api-version,x-upsert,cache-control,prefer,range,range-unit");res.setHeader("Access-Control-Expose-Headers","Content-Range");
 if(req.method==="OPTIONS")return res.end();
 let role;try{role=JSON.parse(Buffer.from(req.headers.authorization.replace("Bearer ","").split(".")[1],"base64url").toString()).fixtureRole}catch{}
 const admin=role==="admin";
 if(u.pathname.endsWith("/auth/v1/user")){if(!role){res.statusCode=401;return res.end('{"message":"No fixture login"}');}return res.end(JSON.stringify(user));}
 if(req.method==="POST"){
   let body=[];for await(const c of req)body.push(c);
   if(admin&&u.pathname.includes("/storage/v1/object/workforce-private/")){const path=decodeURIComponent(u.pathname.split("/workforce-private/")[1]);assert.match(path,/^[0-9a-f-]+\/[0-9a-f-]+\.png$/);uploads.push(path);writes.push("private_upload");return res.end(JSON.stringify({Key:"workforce-private/"+path}));}
   const p=JSON.parse(Buffer.concat(body).toString()||"{}"),kind=u.pathname.split("/").at(-1);
   if(kind==="contact_messages"&&!admin){assert.equal(p.phone,"");assert.equal(p.name,"New Fixture");writes.push("fixture_contact");res.statusCode=201;return res.end();}
   if(!admin){res.statusCode=403;return res.end('{"message":"Denied"}');}
   if(kind==="workforce_role_totals")return res.end(JSON.stringify(["marketing","designer","inquiries","social"].map(role_key=>({role_key,open_count:tasks.filter(t=>t.role_key===role_key&&!["complete","archived"].includes(t.status)).length,blocked_count:tasks.filter(t=>t.role_key===role_key&&t.status==="blocked").length,review_count:tasks.filter(t=>t.role_key===role_key&&t.status==="review").length,completed_count:tasks.filter(t=>t.role_key===role_key&&t.completed_at).length,last_work_at:tasks.find(t=>t.role_key===role_key&&t.last_work_at)?.last_work_at??null}))));
   writes.push(kind);
   if(kind==="workforce_create_task"){
     assert(!tasks.some(t=>t.inquiry_id&&t.inquiry_id===p.p_inquiry));if(p.p_inquiry){assert.equal(p.p_inquiry,iid);assert.doesNotMatch(p.p_brief,/Synthetic Visitor|fixture@example/);}
     const t={id:p.p_id,role_key:p.p_role,title:p.p_title,brief:p.p_brief,inquiry_id:p.p_inquiry,status:"draft",version:1,due_date:p.p_due,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),last_work_at:null,completed_at:null};tasks.unshift(t);event(t,"created","Assignment drafted; not executed");return res.end(JSON.stringify(t.id));
   }
   if(kind==="workforce_transition_task"){
     const t=tasks.find(t=>t.id===p.p_task);assert.equal(p.p_version,t.version);
     const next={queue:["queued","queued"],start:["in_progress","started"],progress:["in_progress","progress"],block:["blocked","blocked"],submit_review:["review","submitted"],approve:["complete","approved"],revise:["queued","revised"],archive:["archived","archived"]}[p.p_action];
     if(["start","progress","block","submit_review"].includes(p.p_action)){assert(p.p_ref.length>=3);t.last_work_at=new Date().toISOString();}
     if(t.role_key==="designer"&&p.p_action==="approve")assert(artifacts.some(a=>a.task_id===t.id&&a.status==="approved"));
     t.status=next[0];t.version++;if(t.status==="complete")t.completed_at=new Date().toISOString();event(t,next[1],p.p_note,p.p_source,p.p_ref);return res.end(JSON.stringify(t.version));
   }
   if(kind==="workforce_register_artifact"){
     assert(uploads.includes(p.p_path));const t=tasks.find(t=>t.id===p.p_task);assert.equal(t.status,"in_progress");
     artifacts.unshift({id:aid,task_id:t.id,title:p.p_title,storage_path:p.p_path,caption:p.p_caption,source_ref:p.p_source_ref,media_type:"image/png",file_size:png.length,status:"review",created_at:new Date().toISOString(),reviewed_at:null,review_note:"",workforce_tasks:{title:t.title,role_key:t.role_key}});event(t,"artifact_uploaded",p.p_title,"design_artifact",aid);return res.end(JSON.stringify(aid));
   }
   if(kind==="workforce_review_artifact"){const a=artifacts.find(a=>a.id===p.p_artifact);assert.equal(a.status,"review");a.status=p.p_decision;a.review_note=p.p_note;a.reviewed_at=new Date().toISOString();event(tasks.find(t=>t.id===a.task_id),"artifact_"+a.status,p.p_note,"admin",aid);return res.end("true");}
   if(kind==="workforce_handle_inquiry"){const t=tasks.find(t=>t.id===p.p_task);assert.equal(t.status,"complete");assert.equal(t.inquiry_id,iid);assert.equal(p.p_version,t.version);msg.handled=true;t.version++;event(t,"inquiry_handled",p.p_note,"website_inbox",p.p_ref);return res.end("true");}
   res.statusCode=405;return res.end('{"message":"Unexpected fixture mutation"}');
 }
 if(req.method==="GET"&&admin&&u.pathname.includes("/storage/v1/object/")&&u.pathname.includes("/workforce-private/")){previewGets.push(u.pathname);if(denyPreview){res.statusCode=403;return res.end('{"message":"Fixture private access denied"}');}if(wrongPreviewMime){res.setHeader("Content-Type","text/html");return res.end("<p>Unexpected fixture MIME</p>");}res.setHeader("Content-Type","image/png");return res.end(png);}
 if(!["GET","HEAD"].includes(req.method)){res.statusCode=405;return res.end('{"message":"Unsupported method"}');}
 if(u.pathname.endsWith("/profiles"))return res.end(JSON.stringify({role:role??"none",full_name:"Fixture staff"}));
 let data=u.pathname.endsWith("/settings")?[{data:{}}]:[];
 if(admin){
  const kind=u.pathname.split("/").at(-1);
  if(kind==="workforce_tasks")data=tasks;
  if(kind==="workforce_receipts")data=receipts;
  if(kind==="workforce_artifacts")data=artifacts;
  if(kind==="contact_messages"){if(req.method==="GET")readMessages.push(u.searchParams.get("select"));data=[msg];}
 }
 for(const key of ["id","role_key","status","task_id","inquiry_id","storage_path","handled"]){const value=u.searchParams.get(key);if(value?.startsWith("eq."))data=data.filter(row=>String(row[key])===value.slice(3));}
 res.setHeader("Content-Range",data.length?`0-${data.length-1}/${data.length}`:"*/0");
 if(req.method==="HEAD")return res.end();
 return res.end(JSON.stringify(req.headers.accept?.includes("vnd.pgrst.object")?data[0]??null:data));
 }catch(e){console.error("Mock assertion:",e.message);res.statusCode=500;res.end(JSON.stringify({message:e.message}));}
});
await new Promise((resolve,reject)=>{mock.once("error",reject);mock.listen(43169,"127.0.0.1",resolve)});
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public-anon",NEXT_PUBLIC_SITE_URL:site,NEXT_TELEMETRY_DISABLED:"1"};
const buildFixture=process.env.BUILD_FIXTURE==="1",built=buildFixture||process.env.TEST_BUILT==="1";
if(buildFixture){const p=spawn(process.execPath,["node_modules/next/dist/bin/next","build"],{env,stdio:"inherit"});const code=await new Promise((res,rej)=>{p.once("exit",res);p.once("error",rej)});if(code!==0){mock.close();throw Error("Fixture build failed");}}
const next=spawn(process.execPath,["node_modules/next/dist/bin/next",built?"start":"dev","--hostname","127.0.0.1","--port","43168"],{env,stdio:["ignore","pipe","pipe"]});
for(const s of [next.stdout,next.stderr])s.on("data",d=>process.stdout.write(d));
let browser;
try{
 for(let i=0;i<90;i++){try{if((await fetch(site+"/admin/login")).ok)break}catch{}if(i===89)throw Error("Fixture route not ready");await new Promise(r=>setTimeout(r,1000));}
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox","--disable-background-networking"]});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},permissions:["clipboard-read","clipboard-write"],acceptDownloads:true});
 await ctx.addInitScript(()=>{window.__previewRevoked=[];const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=url=>{window.__previewRevoked.push(url);revoke(url);};});
 await ctx.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)||u.startsWith("blob:")?r.continue():r.abort()});
 const anon=await ctx.request.get(site+"/admin/workforce",{maxRedirects:0});assert([302,307,308].includes(anon.status()));
 await ctx.addCookies([{name:"sb-127-auth-token",value:session("staff"),url:site}]);
 const page=await ctx.newPage();await page.goto(site+"/admin/workforce");assert.equal(await page.getByTestId("workforce-root").count(),0);assert.equal(await page.getByRole("link",{name:"AI Workforce"}).count(),0);
 await ctx.clearCookies();await ctx.addCookies([{name:"sb-127-auth-token",value:session("admin"),url:site}]);
 await page.goto(site+"/admin/workforce");
 await page.getByText("Controlled work register · scheduled execution is external").waitFor();
 await page.getByRole("button",{name:/Marketing Analyst/}).waitFor();
 assert.equal(await page.getByRole("button",{name:/Shared main designer/}).count(),1);
 assert.equal(tasks.length,0);
 const preview=process.env.PREVIEW_SCREENSHOTS;if(preview){await mkdir(preview,{recursive:true});await page.screenshot({path:preview+"/01-workforce-empty.png",fullPage:true,animations:"disabled"});}
 await page.getByRole("button",{name:"+ Create role assignment"}).click();
 await page.getByLabel("Assigned role").selectOption("designer");
 await page.getByLabel("Task title").fill("Fixture design task");
 await page.getByLabel("Task brief / expected output").fill("Actual original design output required for review.");
 await page.getByRole("button",{name:"Save assignment draft"}).click();
 await page.getByRole("heading",{name:"Fixture design task"}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-testid="role-designer"] [data-testid="role-open-count"]')?.textContent==="1");
 await page.getByLabel("Actual progress / decision note").fill("Queue real creative work");
 await page.getByRole("button",{name:"Queue assignment"}).click();
 await page.getByRole("button",{name:"Record work started"}).waitFor();
 async function record(action,note,source,ref){await page.getByLabel("Record action").selectOption(action);if(source){await page.getByLabel("Actual work source").selectOption(source);await page.getByLabel("Actual evidence / run reference").fill(ref);}await page.getByLabel("Actual progress / decision note").fill(note);await page.locator("form").filter({has:page.getByLabel("Record action")}).getByRole("button").click();}
 await record("start","Actual fixture work initiated","dot_run","fixture run ID");
 await page.getByRole("button",{name:"Record progress"}).waitFor();
 await page.getByRole("button",{name:"Open output library"}).click();
 await page.getByLabel("Output title").fill("Fixture original creative");
 await page.getByLabel("Actual output file (max. 20 MB)").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:png});
 await page.getByLabel("Owned design / source reference").fill("Synthetic design only");
 await page.getByLabel("Proposed caption (optional)").fill("Fixture caption only");
 await page.getByRole("checkbox",{name:/actual owned or authorized/}).check();
 await page.getByRole("button",{name:"Save private draft output"}).click();
 await page.getByRole("heading",{name:"Fixture original creative"}).waitFor();
 const artwork=page.getByRole("article").filter({has:page.getByRole("heading",{name:"Fixture original creative"})});
 await artwork.scrollIntoViewIfNeeded();
 const inline=artwork.getByRole("img",{name:"Fixture original creative",exact:true});
 await inline.waitFor();await page.waitForFunction(el=>el.naturalWidth===128&&el.naturalHeight===96,await inline.elementHandle());
 assert.match(await inline.getAttribute("src"),/^blob:/);
 assert(previewGets.length>=1,"inline preview must use authenticated private storage");
 await artwork.getByRole("button",{name:"Enlarge Fixture original creative"}).click();
 await page.getByRole("dialog",{name:"Larger artwork: Fixture original creative"}).waitFor();
 assert.match(await page.getByRole("img",{name:"Larger view of Fixture original creative"}).getAttribute("src"),/^blob:/);
 await page.keyboard.press("Escape");
 await page.getByRole("dialog",{name:"Larger artwork: Fixture original creative"}).waitFor({state:"hidden"});
 const firstBlob=await inline.getAttribute("src");
 await page.getByRole("button",{name:"Refresh records"}).scrollIntoViewIfNeeded();
 await page.waitForFunction(url=>window.__previewRevoked.includes(url),firstBlob);
 await artwork.scrollIntoViewIfNeeded();await inline.waitFor();
 await page.waitForFunction(el=>el.naturalWidth===128&&el.naturalHeight===96,await inline.elementHandle());
 assert.notEqual(await inline.getAttribute("src"),firstBlob,"offscreen artwork must revoke and reload privately");
 const download=page.waitForEvent("download");await artwork.getByRole("button",{name:"Download for internal review"}).click();
 assert.match((await download).suggestedFilename(),/\.png$/);
 await page.getByLabel("Review note").fill("Owner reviewed the fixture output");
 await page.getByRole("button",{name:"Save output review"}).click();
 await page.getByRole("button",{name:"Copy approved caption"}).waitFor();
 await page.getByRole("button",{name:"Copy approved caption"}).click();
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),"Fixture caption only");
 await artwork.scrollIntoViewIfNeeded();await inline.waitFor();
 const lastBlob=await inline.getAttribute("src");
 if(preview)await page.screenshot({path:preview+"/02-private-approved-output.png",fullPage:true,animations:"disabled"});
 await page.getByRole("button",{name:"Return to assignment"}).click();
 await page.waitForFunction(url=>window.__previewRevoked.includes(url),lastBlob);
 await page.getByLabel("Record action").waitFor();
 await record("submit_review","Fixture output submitted for human review","design_artifact","fixture private upload ID");
 await page.getByRole("button",{name:"Approve completion"}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-testid="role-designer"] [data-testid="role-review-count"]')?.textContent==="1");
 await page.getByLabel("Review and approval note").fill("Actual reviewed fixture result");
 await page.getByRole("button",{name:"Approve completion"}).click();
 await page.getByRole("button",{name:"Archive",exact:true}).waitFor();
 assert.equal(tasks.find(t=>t.role_key==="designer").status,"complete");
 await page.waitForFunction(()=>document.querySelector('[data-testid="role-designer"] [data-testid="role-done-count"]')?.textContent==="1"&&document.querySelector('[data-testid="role-designer"] [data-testid="role-open-count"]')?.textContent==="0");
 await page.getByRole("button",{name:/Website inbox \(1\)/}).click();
 await page.getByRole("button",{name:/Ready-made sizing/}).click();
 await page.getByText("Synthetic Visitor",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Create linked inquiry assignment"}).click();
 await page.getByRole("heading",{name:"Website inquiry review"}).waitFor();
 assert.equal(tasks.find(t=>t.role_key==="inquiries").inquiry_id,iid);assert.equal(msg.handled,false);
 assert.equal(readMessages.filter(s=>s.includes("name")).length,1);
 await page.getByLabel("Actual progress / decision note").fill("Review original source");
 await page.getByRole("button",{name:"Queue assignment"}).click();
 await page.getByRole("button",{name:"Record work started"}).waitFor();
 await record("start","Actual fixture source checked","website_inbox","fixture source ID");
 await page.getByRole("button",{name:"Record progress"}).waitFor();
 await record("submit_review","Fixture resolution prepared","website_inbox","fixture resolution ID");
 await page.getByRole("button",{name:"Approve completion"}).waitFor();
 await page.getByLabel("Review and approval note").fill("Fixture review complete");
 await page.getByRole("button",{name:"Approve completion"}).click();
 await page.getByRole("button",{name:"Mark source inquiry handled"}).waitFor();
 await page.getByLabel("Resolution evidence reference").fill("fixture confirmed resolution");
 await page.getByLabel("Actual resolution note").fill("Actual synthetic resolution");
 await page.getByRole("checkbox",{name:"Confirmed actual resolution"}).check();
 await page.getByRole("button",{name:"Mark source inquiry handled"}).click();
 await page.getByText("Source inquiry marked handled; no customer message was sent.").waitFor();
 assert.equal(msg.handled,true);
 await page.getByRole("button",{name:"Website inbox (0)"}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-testid="role-inquiries"] [data-testid="role-done-count"]')?.textContent==="1");
 // The visible explicit refresh control must independently re-read backend totals.
 const totalsBefore=tasks.length;
 await page.getByRole("button",{name:"Refresh records"}).click();
 await page.getByRole("button",{name:"Refresh records"}).waitFor();
 assert.equal(tasks.length,totalsBefore);
 await page.getByRole("button",{name:"Work history"}).click();await page.getByText("Auditable history",{exact:true}).waitFor();
 await page.getByText("Inquiry marked handled",{exact:true}).waitFor();
 if(preview)await page.screenshot({path:preview+"/03-work-history.png",fullPage:true,animations:"disabled"});
 await page.setViewportSize({width:390,height:844});await page.getByTestId("workforce-root").waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 if(preview)await page.screenshot({path:preview+"/04-mobile.png",fullPage:true,animations:"disabled"});
 // Return to all outputs: a denied private object must not show a fake image or public URL.
 denyPreview=true;
 await page.getByRole("button",{name:"Creative & outputs"}).click();
 const deniedCard=page.getByRole("article").filter({has:page.getByRole("heading",{name:"Fixture original creative"})});
 await deniedCard.scrollIntoViewIfNeeded();
 await deniedCard.getByText("Private image unavailable.",{exact:true}).waitFor();
 assert.equal(await deniedCard.getByRole("img").count(),0);
 denyPreview=false;wrongPreviewMime=true;
 await deniedCard.getByRole("button",{name:"Retry preview"}).click();
 await deniedCard.getByText("Private image unavailable.",{exact:true}).waitFor();
 assert.equal(await deniedCard.getByRole("img").count(),0);
 wrongPreviewMime=false;
 await deniedCard.getByRole("button",{name:"Retry preview"}).click();
 const retried=deniedCard.getByRole("img",{name:"Fixture original creative",exact:true});await retried.waitFor();
 await page.waitForFunction(el=>el.naturalWidth===128&&el.naturalHeight===96,await retried.elementHandle());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 if(preview)await page.screenshot({path:preview+"/05-inline-artwork-mobile.png",fullPage:true,animations:"disabled"});
 const base=artifacts[0];
 artifacts.push({...base,id:crypto.randomUUID(),title:"Fixture PDF",media_type:"application/pdf",storage_path:base.storage_path.replace(/\.png$/,".pdf")},
 {...base,id:crypto.randomUUID(),title:"Fixture CSV",media_type:"text/csv",storage_path:base.storage_path.replace(/\.png$/,".csv")},
 {...base,id:crypto.randomUUID(),title:"Fixture video",media_type:"video/mp4",storage_path:base.storage_path.replace(/\.png$/,".mp4")});
 await page.getByRole("button",{name:"Refresh records"}).click();
 await page.getByRole("heading",{name:"Fixture PDF"}).waitFor();
 for(const [title,text] of [["Fixture PDF","PDF download only."],["Fixture CSV","Download only."],["Fixture video","Preview private video"]]){
   const c=page.getByRole("article").filter({has:page.getByRole("heading",{name:title})});
   await c.scrollIntoViewIfNeeded();assert(await c.getByText(text,{exact:false}).count()>0);assert.equal(await c.locator("img,video").count(),0);
 }
 assert(previewGets.every(p=>p.endsWith(".png")),"PDF, CSV and MP4 must not fetch automatically");
 await ctx.clearCookies();await page.goto(site+"/contact");
 await page.getByLabel("Name",{exact:true}).fill("New Fixture");await page.getByLabel("Email",{exact:true}).fill("fixture@example.invalid");await page.getByLabel("Message",{exact:true}).fill("Synthetic contact entry with optional phone empty.");await page.getByRole("button",{name:"Send message"}).click();
 await page.getByText("Thank you — your message has reached the SAVLINO team.").waitFor();
 assert.equal(writes.filter(x=>x==="private_upload").length,1);
 assert.equal(writes.filter(x=>x==="fixture_contact").length,1);
 assert(writes.every(x=>["workforce_create_task","workforce_transition_task","workforce_register_artifact","workforce_review_artifact","workforce_handle_inquiry","fixture_contact","private_upload"].includes(x)));
 console.log("PASS real admin UI: anonymous/staff denial, four roles, draft → actual work receipts, private upload/inline real artwork/expand/download/denial/retry/blob cleanup, nonimage gates, review/manual copy, completion, source-linked inbox/explicit handling/history/mobile, optional phone submission. All synthetic, no external writes.");
}finally{await browser?.close();next.kill("SIGTERM");await new Promise(r=>mock.close(r));}
