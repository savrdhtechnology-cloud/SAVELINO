/* Synthetic, read-only end-to-end fixture: no production database or order submission. */
import assert from "node:assert/strict";
import http from "node:http";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const site = "http://127.0.0.1:43118";
const backend = "http://127.0.0.1:43119";
const category = { id:"44444444-4444-4444-8444-444444444444",slug:"designer-blouses",name:"Designer blouses",kicker:"Designer blouses",description:"Fixture collection",image_url:"",is_visible:true,is_featured:true,sort_order:0 };
const base = { category_id:category.id, subtitle:"Fixture blouse", description:"Fixture blouse", compare_at_price:null, colors:[], sizes:["S","M"], features:[], sort_order:0, created_at:"2026-11-01T00:00:00Z", images:[{id:"fixture-image",url:"/products/catalog-review/rani-pink-pearl-scallop-blouse/01-front.webp",position:0,width:627,height:382}], creative:null };
const futureDate=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
const futureLabel=new Date(futureDate+"T00:00:00+05:30").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kolkata"});
const products = [
  {...base,id:"11111111-1111-4111-8111-111111111111",slug:"fixture-ready",sku:"FIX-READY",name:"Fixture Ready",price:1199,status:"live",stock:5,images:[...base.images,{id:"fixture-image-2",url:"/products/catalog-review/rani-pink-pearl-scallop-blouse/02-back.webp",position:1,width:450,height:550}]},
  {...base,id:"22222222-2222-4222-8222-222222222222",slug:"fixture-preorder",sku:"FIX-PRE",name:"Fixture Preorder",price:899,status:"upcoming",stock:10,expected_at:"2020-11-10"},
  {...base,id:"33333333-3333-4333-8333-333333333333",slug:"fixture-confirmed-preorder",sku:"FIX-DATED",name:"Fixture Confirmed Preorder",price:899,status:"upcoming",stock:10,expected_at:futureDate},
];
const showcaseSlugs=["peacock-blue-gold-tassel-blouse","rani-pink-pearl-scallop-blouse","mirror-work-multicolour-blouse","sunshine-bloom","lavender-designer-blouse"];
const showcasePrices=[3299,2699,2699,999,799];
const hiddenCategory={...category,id:"55555555-5555-4555-8555-555555555555",slug:"sarees"};
products.push(...[...showcaseSlugs].reverse().map((slug,index)=>({
 ...base,id:`66666666-6666-4666-8666-66666666666${index}`,slug,sku:"EDIT-"+index,name:slug,price:showcasePrices[showcaseSlugs.indexOf(slug)],status:"live",stock:3,
 images:[...base.images,{id:"fixture-alternate",url:"/products/catalog-review/rani-pink-pearl-scallop-blouse/02-back.webp",position:1,width:450,height:550}]
})), {...base,id:"77777777-7777-4777-8777-777777777777",slug:"out-of-stock",name:"Out of Stock",price:9999,status:"live",stock:0},
 {...base,id:"88888888-8888-4888-8888-888888888888",category_id:hiddenCategory.id,slug:"hidden-category",name:"Hidden Category",price:9999,status:"live",stock:99});
const requests=[];
const mock = http.createServer((req,res) => {
  const url=new URL(req.url,backend);
  res.setHeader("Content-Type","application/json");
  res.setHeader("Access-Control-Allow-Origin",site);
  res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info");
  if(req.method==="OPTIONS") return res.end();
  requests.push(req.method+" "+url.pathname);
  if(req.method!=="GET"){res.statusCode=405;return res.end('{"message":"No mutations in fixture"}');}
  let data=[];
  if(url.pathname.endsWith("/settings")) data=[{data:{layout:{theme:"cinema"},commerce:{shippingFee:0,freeShippingAbove:0,returnWindowDays:7}}}];
  else if(url.pathname.endsWith("/products")) data=products.filter(p=>["status","slug"].every(k=>!url.searchParams.has(k)||url.searchParams.get(k)==="eq."+p[k]));
  else if(url.pathname.endsWith("/categories")) data=[category,hiddenCategory];
  else if(url.pathname.endsWith("/user")){res.statusCode=401;return res.end('{"message":"No fixture login"}');}
  res.end(JSON.stringify(req.headers.accept==="application/vnd.pgrst.object+json"?data[0]??null:data));
});
await new Promise((resolve,reject)=>{mock.once("error",reject);mock.listen(43119,"127.0.0.1",resolve);});
const buildFixture=process.env.BUILD_FIXTURE==="1";
const useBuilt=buildFixture||process.env.TEST_BUILT==="1";
const fixtureEnv={...process.env,NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public-anon",NEXT_TELEMETRY_DISABLED:"1"};
if(!useBuilt||buildFixture)fixtureEnv.NEXT_PUBLIC_SITE_URL=site;
// Next dev can recompile the client manifest during a second viewport navigation.
// Exercise a fresh production build against the very same isolated HTTP backend in CI.
if(buildFixture){
 const build=spawn(process.execPath,["node_modules/next/dist/bin/next","build"],{env:fixtureEnv,stdio:"inherit"});
 const exit=await new Promise((resolve,reject)=>{build.once("error",reject);build.once("exit",resolve)});
 if(exit!==0){mock.close();throw Error("Fixture production build failed: "+exit);}
}
const next=spawn(process.execPath,["node_modules/next/dist/bin/next",useBuilt?"start":"dev","--hostname","127.0.0.1","--port","43118"],{
 env:fixtureEnv,stdio:["ignore","pipe","pipe"]
});
for(const stream of [next.stdout,next.stderr]) stream.on("data",d=>process.stdout.write(d));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
try{
 for(let i=0;i<90;i++){try{if((await fetch(site+"/shipping-returns")).ok)break;}catch{}if(i===89)throw Error("Fixture Next route not ready");await wait(1000)}
 if(process.env.SSR_ONLY==="1"){
  const read=async path=>{const response=await fetch(site+path);assert.equal(response.status,200);return response.text();};
  const ld=html=>JSON.parse(html.match(/<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  const body=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,"").replace(/<[^>]*>/g,"");
  const policyHtml=await read("/shipping-returns"),policy=ld(policyHtml);
  for(const fact of ["free (₹0)","2–3 working days","3–7 working days","within 7 days","5–7 working days","legal rights"])assert(body(policyHtml).includes(fact),fact);
  assert.equal(policy.hasMerchantReturnPolicy.merchantReturnDays,7);assert(!body(policyHtml).includes("working draft"));
  const readyHtml=await read("/shop/fixture-ready"),ready=ld(readyHtml);
  assert.equal(ready.sku,"FIX-READY");assert.equal(ready.offers.price,1199);assert.equal(ready.offers.shippingDetails.shippingRate.value,0);assert.equal(ready.offers.shippingDetails.deliveryTime.transitTime.maxValue,7);
  assert.equal(ready.offers.hasMerchantReturnPolicy["@id"],policy.hasMerchantReturnPolicy["@id"]);
  const preorderHtml=await read("/shop/fixture-preorder"),preorder=ld(preorderHtml);
  assert.equal(preorder.sku,"FIX-PRE");assert.equal(preorder.offers.price,899);assert.equal(preorder.offers.availability,"https://schema.org/PreOrder");assert.equal(preorder.offers.shippingDetails,undefined);
  assert.equal(preorder.offers.hasMerchantReturnPolicy["@id"],policy.hasMerchantReturnPolicy["@id"]);
  assert(body(preorderHtml).includes("dispatch date to be confirmed"));assert(!body(preorderHtml).includes("10 November 2020"));
  assert(!("review" in preorder)&&!("aggregateRating" in preorder));
  const datedHtml=await read("/shop/fixture-confirmed-preorder"),dated=ld(datedHtml);
  assert.equal(dated.offers.availability,"https://schema.org/PreOrder");
  assert.equal(dated.offers.shippingDetails.shippingDestination.addressCountry,"IN");
  assert.equal(dated.offers.shippingDetails.shippingRate.value,0);
  assert.deepEqual(dated.offers.shippingDetails.deliveryTime.transitTime,{"@type":"QuantitativeValue",minValue:3,maxValue:7,unitCode:"DAY"});
  assert(!("handlingTime" in dated.offers.shippingDetails.deliveryTime));assert(!("availabilityStarts" in dated.offers));
  assert(body(datedHtml).includes("estimated dispatch starts "+futureLabel));assert(body(datedHtml).includes("3–7 working days after dispatch"));
  const checkout=await read("/checkout");assert(checkout.includes('shippingFee\\":0'));assert(body(checkout).includes("Almost yours"));
  assert(requests.every(r=>r.startsWith("GET ")));
  console.log("PASS actual server-rendered policy, ready product, unknown and dated preorder products, checkout initial configuration; browser interaction not exercised in SSR_ONLY mode");
 }else{
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox","--disable-background-networking"]});
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const previewDir=process.env.PREVIEW_SCREENSHOTS;
 if(previewDir)await mkdir(previewDir,{recursive:true});
 await context.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)?r.continue():r.abort();});
 const page=await context.newPage();
 const getLd=async()=>JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent());
 assert.equal((await page.goto(site+"/")).status(),200);
 const showcase=page.getByRole("region",{name:"Shop our edit"});
 await showcase.waitFor();
 const cards=showcase.locator("li a");
 assert.deepEqual(await cards.evaluateAll(els=>els.map(el=>el.getAttribute("href"))),showcaseSlugs.map(s=>"/shop/"+s));
 assert.deepEqual(await cards.evaluateAll(els=>els.map(el=>Number(el.textContent.match(/₹([\d,]+)/)?.[1].replaceAll(",","")))),showcasePrices);
 const desktopBounds=await cards.evaluateAll(els=>els.map(el=>({top:el.getBoundingClientRect().top,width:el.getBoundingClientRect().width})));
 assert(desktopBounds.every(rect=>Math.abs(rect.top-desktopBounds[0].top)<1&&Math.abs(rect.width-desktopBounds[0].width)<1));
 assert((await cards.first().locator("img").first().getAttribute("src")).includes("model-cover.webp"));
 const hover=cards.first().locator(".product-tile-secondary");
 assert.equal(await hover.evaluate(el=>getComputedStyle(el).opacity),"0");
 await cards.first().hover();
 await page.waitForFunction(el=>Number(getComputedStyle(el).opacity)>0.99,await hover.elementHandle());
 await page.mouse.move(0,0);
 if(previewDir)await showcase.screenshot({path:previewDir+"/04-homepage-edit.png"});
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await mobile.route("**/*",r=>{const u=r.request().url();return u.startsWith(site)||u.startsWith(backend)?r.continue():r.abort();});
 const mobilePage=await mobile.newPage();
 assert.equal((await mobilePage.goto(site+"/")).status(),200);
 const mobileShowcase=mobilePage.getByRole("region",{name:"Shop our edit"});
 await mobileShowcase.waitFor();
 const rail=mobileShowcase.locator("ul");
 assert(await rail.evaluate(el=>el.scrollWidth>el.clientWidth));
 assert(await mobilePage.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 assert.equal(await mobileShowcase.locator(".product-tile-secondary").first().evaluate(el=>getComputedStyle(el).opacity),"0");
 if(previewDir)await mobileShowcase.screenshot({path:previewDir+"/05-homepage-edit-mobile.png"});
 await rail.evaluate(el=>{el.scrollLeft=el.scrollWidth});
 await mobilePage.waitForFunction(el=>el.scrollLeft>0,await rail.elementHandle());
 await mobileShowcase.getByRole("link",{name:/lavender-designer-blouse/}).tap();
 await mobilePage.waitForURL("**/shop/lavender-designer-blouse",{waitUntil:"commit"});
 await mobile.close();
 console.log("PASS curated five ready-stock homepage cards, correct amounts and model cover, desktop hover, mobile rail and product link");
 assert.equal((await page.goto(site+"/shipping-returns")).status(),200);
 const policy=await getLd();
 assert.equal(policy.hasMerchantReturnPolicy.merchantReturnDays,7);
 assert.equal(policy.hasMerchantReturnPolicy.customerRemorseReturnFees,"https://schema.org/ReturnFeesCustomerResponsibility");
 assert.equal(policy.hasMerchantReturnPolicy.itemDefectReturnFees,"https://schema.org/FreeReturn");
 const policyText=await page.locator("main").innerText();
 for(const phrase of ["free (₹0)","2–3 working days","3–7 working days","within 7 days","5–7 working days","original payment method","wrong, damaged or defective","legal rights"])assert(policyText.includes(phrase),phrase);
 assert(!policyText.includes("working draft"));
 console.log("PASS public policy route and Organization MerchantReturnPolicy");
 assert.equal((await page.goto(site+"/shop/fixture-ready")).status(),200);
 let product=await getLd();assert.equal(product.sku,"FIX-READY");assert.equal(product.offers.price,1199);
 assert.equal(product.offers.shippingDetails.shippingRate.value,0);
 assert.equal(product.offers.shippingDetails.deliveryTime.handlingTime.minValue,2);
 assert.equal(product.offers.hasMerchantReturnPolicy["@id"],policy.hasMerchantReturnPolicy["@id"]);
 assert(!("review" in product)&&!("aggregateRating" in product));
 await page.getByRole("button",{name:"Photo 2"}).click();
 await page.getByRole("button",{name:"Photo 2"}).getAttribute("aria-current").then(v=>assert.equal(v,"true"));
 await page.getByRole("button",{name:"Next photo"}).click();
 await page.getByRole("button",{name:"Photo 1"}).getAttribute("aria-current").then(v=>assert.equal(v,"true"));
 await page.getByRole("button",{name:"Open photo full screen"}).focus();
 await page.keyboard.press("ArrowRight");
 await page.getByRole("button",{name:"Photo 2"}).getAttribute("aria-current").then(v=>assert.equal(v,"true"));
 await page.getByRole("button",{name:"Open photo full screen"}).click();
 await page.getByRole("dialog").waitFor();
 await page.keyboard.press("Escape");
 await page.getByRole("dialog").waitFor({state:"hidden"});
 await page.getByText("No published reviews yet.",{exact:true}).waitFor();
 if(previewDir){await page.locator("#customer-reviews").screenshot({path:previewDir+"/03-customer-reviews.png"});await page.locator("[aria-label=\"Fixture Ready photo gallery\"]").screenshot({path:previewDir+"/02-product-gallery.png"});}
 await page.getByRole("link",{name:"Share feedback"}).click();
 await page.waitForURL("**/contact?topic=feedback&product=fixture-ready",{waitUntil:"commit"});
 assert.equal(await page.locator("select[name=topic]").inputValue(),"Product feedback");
 await page.getByText("Feedback for: fixture-ready").waitFor();
 await page.goto(site+"/shop");
 const card=page.locator("a[href=\"/shop/fixture-ready\"]").filter({has:page.locator(".product-tile-secondary")}).first();
 await card.waitFor();
 const alternate=card.locator(".product-tile-secondary");
 assert.equal(await alternate.evaluate(el=>getComputedStyle(el).opacity),"0");
 if(previewDir) await card.screenshot({path:previewDir+"/01a-product-card-cover.png"});
 await card.hover();
 await page.waitForFunction(el=>Number(getComputedStyle(el).opacity)>0.99,await alternate.elementHandle());
 if(previewDir) await card.screenshot({path:previewDir+"/01b-product-card-hover.png"});
 await page.goto(site+"/shop/fixture-ready");
 await page.getByRole("button",{name:"S",exact:true}).click();
 await page.getByRole("button",{name:/Buy now/}).click();
 await page.waitForURL("**/checkout",{waitUntil:"commit"});
 await page.getByText("Ready-stock dispatch: 2–3 working days; delivery: another 3–7 working days.",{exact:true}).waitFor();
 await page.getByText("Free standard shipping to serviceable Indian PIN codes.",{exact:true}).waitFor();
 console.log("PASS ready product JSON-LD, Buy Now to checkout, shipping rate/timing");
 assert.equal((await page.goto(site+"/shop/fixture-preorder")).status(),200);
 product=await getLd();assert.equal(product.sku,"FIX-PRE");assert.equal(product.offers.price,899);assert.equal(product.offers.availability,"https://schema.org/PreOrder");
 assert.equal(product.offers.shippingDetails,undefined);assert.equal(product.offers.hasMerchantReturnPolicy["@id"],policy.hasMerchantReturnPolicy["@id"]);
 const productText=await page.locator("main").innerText();
 assert(productText.includes("dispatch date to be confirmed"));assert(!productText.includes("10 November 2020"));assert(!productText.includes("Ready-stock dispatch"));
 await page.getByRole("button",{name:"M",exact:true}).click();
 await page.getByRole("button",{name:/Pre-order now/}).click();
 await page.waitForURL("**/checkout",{waitUntil:"commit"});
 await page.getByText("Pre-order dispatch timing is item-specific and must be confirmed; ready-stock estimates do not apply.",{exact:true}).waitFor();
 await page.getByText("Free standard shipping to serviceable Indian PIN codes.",{exact:true}).waitFor();
 assert(requests.every(r=>r.startsWith("GET ")));
 console.log("PASS actual preorder route, no stale date, no invented shipping timeline, pre-order checkout and zero mutations");
 assert.equal((await page.goto(site+"/shop/fixture-confirmed-preorder")).status(),200);
 product=await getLd();assert.equal(product.offers.shippingDetails.shippingRate.value,0);assert.equal(product.offers.shippingDetails.deliveryTime.transitTime.maxValue,7);
 assert(!("handlingTime" in product.offers.shippingDetails.deliveryTime));
 await page.getByRole("button",{name:"M",exact:true}).click();await page.getByRole("button",{name:/Pre-order now/}).click();await page.waitForURL("**/checkout",{waitUntil:"commit"});
 await page.getByText(new RegExp("estimated dispatch starts "+futureLabel)).waitFor();
 assert(requests.every(r=>r.startsWith("GET ")));
 console.log("PASS confirmed future preorder JSON-LD and current catalog date read in checkout");
 }
}finally{
 await browser?.close();
 next.kill("SIGTERM");
 mock.close();
}
