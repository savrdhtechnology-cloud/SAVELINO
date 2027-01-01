import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { staffClient, pickSizes, type TemplateRow, type RevisionRow } from "@/lib/designlab/server";
import { MEASURE_FIELDS } from "@/lib/designlab/fields";
import { cutPieces, fabricNeed, fmtNum, fromInches, spools, type SpecInput } from "@/lib/designlab/requirements";
import { workerReadiness, hasMaterialEstimate, PRODUCTION_SIZES, referencePhoto, visibleWorkerNotes, type WorkerRevision, type WorkerItem, type WorkerOrder } from "@/lib/designlab/worker-card";
import { WorkerPhoto } from "./WorkerPhoto";
import { WorkerActions } from "./WorkerActions";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Worker job card · SAVLINO",robots:{index:false,follow:false}};
type Revision=WorkerRevision & RevisionRow & {cutting_notes?:string;stitching_notes?:string;sample_verified_by?:string};
type Order=WorkerOrder & {order_no:string;delivery_date:string|null;color:string;fabric:string;lining:string;instructions:string;designlab_order_items:WorkerItem[]};
type ImageRow={id:string;url:string;angle:string;position:number;file_name?:string};
const HINDI:Record<string,string>={bust:"छाती",underbust:"छाती के नीचे",waist:"कमर",shoulder:"कंधा",front_length:"आगे लंबाई",back_length:"पीछे लंबाई",armhole:"बाँह का घेरा",front_neck_depth:"आगे गला",back_neck_depth:"पीछे गला",neck_width:"गले की चौड़ाई",sleeve_length:"बाँह लंबाई",sleeve_opening:"बाँह मुहाना",closure_allowance:"बंद करने की जगह",hem_allowance:"हेम की जगह"};
const PIECE_HINDI:Record<string,string>={"Front panel":"आगे का पैनल","Back panel":"पीछे का पैनल","Sleeve":"बाँह","Neck & armhole binding (bias strip)":"गला/बाँह पट्टी","Lining — front":"आगे का अस्तर","Lining — back":"पीछे का अस्तर","Fusing strips (neck, closure)":"फ्यूजिंग पट्टी"};
const fmt=(v:unknown)=>typeof v==="string"&&v.trim()?v:"—";
const amount=(n:number)=>fmtNum(n,2);
export default async function WorkerCard({params,searchParams}:{params:Promise<{designId:string}>;searchParams:Promise<{size?:string;order?:string;item?:string}>}) {
  const {designId}=await params;
  const q=await searchParams;
  const sb=await staffClient();
  const col=/^[0-9a-f-]{36}$/i.test(designId)?"id":"design_code";
  const designResult=await sb.from("designlab_designs").select("*, designlab_images(id,url,angle,position,file_name)").eq(col,designId).maybeSingle();
  if(designResult.error||!designResult.data)notFound();
  const design=designResult.data;
  const patternResult=await sb.from("designlab_patterns").select("id,pattern_code").eq("design_id",design.id).maybeSingle();
  if(patternResult.error)notFound();
  const pattern=patternResult.data;
  let order:Order|undefined,item:WorkerItem|undefined,revision:Revision|undefined;
  let size=q.size||"M";
  let sampleSpec:SpecInput|undefined;
  if(q.order||q.item){
    if(!q.order||!q.item)notFound();
    const r=await sb.from("designlab_tailor_orders").select("*, designlab_order_items(*)").eq("id",q.order).eq("design_id",design.id).maybeSingle();
    if(r.error||!r.data)notFound();
    order=r.data as Order;
    item=order.designlab_order_items?.find(i=>i.id===q.item&&i.order_id===order?.id);
    if(!item)notFound();
    size=item.size_label;
    if(pattern){
      const rev=await sb.from("designlab_pattern_revisions").select("*").eq("id",item.revision_id).eq("pattern_id",pattern.id).maybeSingle();
      if(rev.error)notFound();
      revision=rev.data as Revision|undefined;
    }
  }else{
    // An intentional sample-only request; no order qty or approval can be supplied in the URL.
    const tpl=await sb.from("designlab_size_templates").select("*").order("sort_order");
    if(tpl.error)notFound();
    const rs=pattern?await sb.from("designlab_pattern_revisions").select("*").eq("pattern_id",pattern.id):{data:[],error:null};
    if(rs.error)notFound();
    const available=[...PRODUCTION_SIZES,...(tpl.data??[]).map(t=>t.size_label),...(rs.data??[]).map(r=>r.size_label)];
    if(!available.includes(size))notFound();
    const picked=pickSizes((tpl.data??[]) as TemplateRow[],(rs.data??[]) as RevisionRow[],[size])[0];
    if(picked?.source!=="none")sampleSpec=picked.spec;
  }
  const {ready,problems}=workerReadiness(design,pattern?.id,revision,order,item);
  // Material details are estimates; unready jobs only show a ONE-SAMPLE estimate, never batch quantities.
  const spec=revision?{unit:revision.unit,garment:revision.garment,body:revision.body,cutting:revision.cutting,seam:revision.seam_allowance==null?null:Number(revision.seam_allowance)}:sampleSpec;
  const qty=ready&&item?item.quantity:1;
  const color=order?.color||design.color;
  const fabric=order?.fabric||design.fabric;
  const lining=order?.lining||design.lining;
  const unlined=/^(no lining|unlined|none|बिना अस्तर)$/i.test(lining?.trim()||"");
  const need=spec&&hasMaterialEstimate(spec)?fabricNeed(spec,{widthIn:44,lined:!unlined}):undefined;
  const pieces=ready&&spec&&hasMaterialEstimate(spec)?cutPieces(spec,{lined:!unlined}):[];
  const images=[...(design.designlab_images??[])].sort((a:ImageRow,b:ImageRow)=>a.position-b.position) as ImageRow[];
  const front=images.find(x=>x.angle==="front")??images[0];
  const back=images.find(x=>x.angle==="back"&&x.url!==front?.url)??images.find(x=>x.url!==front?.url);
  const approvedSketch=ready&&revision?referencePhoto(images,revision.cutting_notes):undefined;
  const photoPages=Array.from({length:Math.ceil(images.length/6)},(_,i)=>images.slice(i*6,(i+1)*6));
  const orderRef=order?.order_no||"No job · केवल sample";
  const due=order?.delivery_date||"Not set / तय नहीं";
  const label=ready?"RELEASED JOB · APPROVED REVISION":"SAMPLE ONLY · NOT FOR CUTTING";
  const message=ready
    ?`SAVLINO worker job / काम: ${orderRef}\nDesign: ${design.design_code} · ${design.name}\nSize: ${size} · Qty: ${qty} pcs · Rev: ${revision?.revision}\nDue: ${due}\nApproved physical master pattern and attached selected-size worker card with ALL design photos follow करें। PDF / images manually attach करें। Cut dimensions पर allowance दोबारा न जोड़ें। पहले 1 piece का match check करें; bundle count और QC report करें।`
    :`SAVLINO SAMPLE ONLY / अभी कपड़ा नहीं काटें\nDesign: ${design.design_code} · ${design.name}\nSize: ${size} · Physical sample / नाप verify first.\nPattern approval और job assignment के बिना batch cutting नहीं करें। सभी design photos वाला PDF / images manually attach करें; attachment केवल verification के लिए है।`;
  const rows=MEASURE_FIELDS.filter(m=>m.body||m.garment||m.cutting);
  return <div className="worker-sheet" lang="hi">
    <style>{`
      .worker-sheet{min-height:100vh;background:#f3eee6;color:#281b1c;padding:16px;font-family:Arial,"Noto Sans Devanagari","Devanagari Sangam MN",sans-serif}
      .worker-wrap{max-width:790px;margin:auto}.worker-paper{background:#fffdf9;border:1px solid #ddc8a6;border-radius:12px;padding:20px}
      .worker-header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #7a1f2b;padding-bottom:8px;gap:8px}
      .worker-header h1{font:30px Georgia,serif;color:#7a1f2b;letter-spacing:2px;margin:0}
      .worker-title{color:#7a1f2b;font-size:21px;margin:0}.worker-small{font-size:11px;color:#735e51}
      .worker-badge{background:#f6ead8;border-radius:20px;padding:7px 10px;font-weight:bold;font-size:12px}
      .worker-alert{border:2px solid #a62626;background:#fff0ed;color:#981c1c;margin:12px 0;padding:9px;border-radius:8px;font-weight:bold;font-size:13px}
      .worker-alert.ready{border-color:#37754a;background:#eef8ed;color:#245e35}
      .worker-top{display:grid;grid-template-columns:160px 1fr;gap:12px;margin-bottom:12px}.worker-photos{display:flex;gap:6px}
      .worker-photos img{width:77px;height:100px;object-fit:contain;border-radius:6px;border:1px solid #ddc8a6}
      .worker-meta{display:flex;flex-wrap:wrap;gap:7px;margin-top:7px}.worker-meta>div{flex:1;min-width:90px;border-radius:7px;padding:6px 9px;background:#f6eadb}.worker-meta b{display:block;font-size:16px}
      .worker-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.worker-h3{font-size:13px;font-weight:bold;color:#7a1f2b;margin:10px 0 5px}
      .worker-sheet table{border-collapse:collapse;width:100%;font-size:12px;background:transparent}.worker-sheet th,.worker-sheet td{padding:4px 6px;border-bottom:1px solid #e7dbc9;text-align:left}.worker-sheet th{background:#f6ead8;color:#694c39}.worker-sheet td:not(:first-child){text-align:center}
      .worker-sheet ol{font-size:12px;margin:4px 0;padding-left:20px;line-height:1.5}.worker-note{font-size:11px;margin-top:5px;color:#735e51}
      .worker-box{border:1px solid #dfcfb5;border-radius:6px;padding:8px;font-size:12px;margin-top:8px;white-space:pre-wrap;overflow-wrap:anywhere}
      .worker-reference-page{margin-top:18px;border-top:2px solid #7a1f2b;padding-top:10px}
      .worker-reference-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      .worker-reference-grid figure{margin:0;border:1px solid #ddc8a6;border-radius:7px;padding:4px;break-inside:avoid;overflow-wrap:anywhere}
      .worker-reference-grid img{width:100%;height:235px;object-fit:contain;background:#f8f3ea;display:block}
      .worker-reference-grid figcaption{font-size:11px;color:#735e51;padding:5px}
      .worker-reference-grid img:not([src]),.worker-reference-grid img[src=""]{background:#ffe9e7}
      .worker-footer{border-top:1px solid #ddc8a6;padding:8px 0 0;margin-top:10px;font-size:11px;color:#735e51}
      @media(max-width:560px){.worker-sheet{padding:8px}.worker-paper{padding:12px}.worker-grid{grid-template-columns:1fr}.worker-top{grid-template-columns:1fr}.worker-sheet table{font-size:11px}.worker-header h1{font-size:24px}.worker-reference-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.worker-reference-grid img{height:175px}}
      @page{size:A4;margin:9mm}@media print{html,body{background:#fff!important}.worker-sheet{padding:0;background:#fff;min-height:0;line-height:1.22}.worker-paper{border:0;padding:0;max-width:none;background:#fff}.worker-wrap{max-width:none}.worker-no-print{display:none!important}.worker-grid{grid-template-columns:1fr 1fr}.worker-top{grid-template-columns:160px 1fr}.worker-reference-page{break-inside:avoid;margin-top:10px;border-top:0}.worker-reference-page + .worker-reference-page{break-before:page;page-break-before:always}.worker-notes p{display:inline;margin:0!important}.worker-notes p+p:before{content:" · "}.worker-reference-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.worker-reference-grid img{height:66mm}.worker-header{padding-bottom:5px}.worker-alert{margin:6px 0;padding:6px}.worker-top{margin-bottom:5px;gap:8px}.worker-photos img{height:72px}.worker-meta{margin-top:3px;gap:4px}.worker-meta>div{padding:4px 6px}.worker-box{padding:5px;margin-top:5px}.worker-h3{margin:6px 0 3px}.worker-sheet th,.worker-sheet td{padding:2px 4px}.worker-note{margin-top:3px}.worker-sheet ol{line-height:1.3;margin:2px 0}.worker-footer{margin-top:5px;padding-top:4px}.worker-sheet table{break-inside:auto}.worker-sheet tr{break-inside:avoid}.worker-sheet{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
    `}</style>
    <div className="worker-wrap">
      <div className="worker-no-print" style={{marginBottom:8,display:"flex",flexWrap:"wrap",gap:12}}><a style={{color:"#7a1f2b",fontSize:13}} href={order?`/admin/designlab/tracker?order=${order.id}`:`/admin/designlab/designs/${design.design_code}`}>← Back to DesignLab</a><a style={{color:"#7a1f2b",fontSize:13}} href={`/admin/print/designlab/sheet/${design.design_code}`}>Full technical cutting sheet</a></div>
      <WorkerActions message={message}/>
      <article className="worker-paper" aria-label="Selected size worker job card">
        <header className="worker-header"><div><h1>SAVLINO</h1><span className="worker-small">WORKER JOB CARD · कारीगर का काम</span></div><span className="worker-badge">SIZE {size}</span></header>
        <div className={`worker-alert ${ready?"ready":""}`}>{label}<p style={{fontWeight:400,margin:"4px 0 0"}}>{ready?"Approved physical master pattern governs / मंजूर master pattern के अनुसार काम करें।":"अभी कपड़ा नहीं काटें। Physical sample और सही नाप verify करें; approval और job release के बाद ही batch."}</p></div>
        <div className="worker-top">
          <div className="worker-photos">{[front,back].filter((x):x is ImageRow=>Boolean(x)).map((im,i)=>
            <WorkerPhoto key={i} src={im.url} alt={`${design.name} ${im.angle==="unlabeled"?"reference":im.angle}`}/>)}
            {!front&&<span className="worker-small">No reference photo · फोटो जोड़ें</span>}
          </div>
          <div><h2 className="worker-title">{design.name}</h2><p className="worker-small" style={{margin:"3px 0"}}>{design.design_code} · {color||"Colour to verify"} · {design.category}</p>
            <div className="worker-meta"><div><span className="worker-small">Job / काम</span><b>{orderRef}</b></div><div><span className="worker-small">{ready?"Quantity / संख्या":"Sample estimate"}</span><b>{qty} pc{qty!==1?"s":""}</b></div><div><span className="worker-small">Due / तारीख</span><b>{due}</b></div></div>
            {ready&&revision&&<p className="worker-small" style={{margin:"5px 0"}}>Pattern {pattern?.pattern_code} · rev {revision.revision} · physical sample verified · Tailor: {order?.tailor_name}</p>}
          </div>
        </div>
        <p className="worker-small">Fabric / कपड़ा: {fabric||"Confirm"} · Lining / अस्तर: {lining||"Confirm"} · Neck / गला: {design.neckline||"Confirm"} · Sleeve / बाँह: {design.sleeve||"Confirm"} · Closure: {design.closure||"Confirm"}</p>
        <div className="worker-box"><b>Design-aware reference / असली डिजाइन</b><br/>{approvedSketch?"Approved revision links an uploaded master/detail reference; see marked reference in the photo pages.":"No approved master sketch linked. Use the actual design reference photos and physical master pattern; do not infer exact neck, sleeve, dart or armhole geometry from photos."} {design.neckline&&`Neck: ${design.neckline}. `}{design.sleeve&&`Sleeve: ${design.sleeve}. `}{design.closure&&`Closure: ${design.closure}.`}</div>
        <div className="worker-grid">
          <section><h3 className="worker-h3">Material estimate / सामग्री · 44″ fabric width</h3>
            {need?<><table><thead><tr><th>Material / सामग्री</th><th>Per pc</th>{ready&&<th>Batch ×{qty}</th>}</tr></thead><tbody>
              {([["Main fabric / कपड़ा",need.fabricM],["Lining / अस्तर",need.liningM],["Fusing / फ्यूजिंग",need.fusingM]] as const).map(([name,n])=><tr key={name}><td>{name}</td><td>{amount(n)} m</td>{ready&&<td>{amount(n*qty)} m</td>}</tr>)}
              {/hook/i.test(design.closure||"")||!design.closure?<tr><td>Hook &amp; eye*</td><td>{need.hooks} sets</td>{ready&&<td>{need.hooks*qty} sets</td>}</tr>:<tr><td>Closure / बंद</td><td>Confirm</td>{ready&&<td>Confirm</td>}</tr>}
              <tr><td>Thread / धागा</td><td>1 spool / 8 pcs</td>{ready&&<td>{spools(qty)} spools</td>}</tr>
            </tbody></table><p className="worker-note">Estimate only; confirm actual width/lay plan, wastage, trims. {!lining?"Assumes lining; confirm. ":""}{!design.closure?"*Assumes hook closure; confirm.":""}</p></>:<p className="worker-note">No reliable estimate yet. Enter garment length, bust and seam before estimating.</p>}
          </section>
          <section><h3 className="worker-h3">{ready?"Work steps / काम का क्रम":"Verification first / पहले यह करें"}</h3>
            <ol>{(ready?["Check fabric, colour and flaws; press if appropriate / कपड़ा जाँचें।","Match grain and markings with approved physical master / मंजूर पैटर्न मिलाएँ।","First piece check before batch / पहले एक पीस सही मिलाएँ।","Bundle size-wise and check piece counts / साइज़ अनुसार गिनें।","Stitch, finish, QC and report counts / सिलाई, फिनिशिंग, जाँच।"]:["Identify design and colour from reference photo / फोटो से डिजाइन पहचानें।","Verify physical sample and selected size measurements / sample और नाप जाँचें।","Confirm fabric, lining, neckline, sleeve and closure / सामग्री तय करें।","Record sample verification and get pattern approval / मंजूरी लें।","Assign/release the job in Production Tracker before batch / job release के बाद काम।"]).map(t=><li key={t}>{t}</li>)}</ol>
          </section>
        </div>
        {ready&&revision&&spec?<><h3 className="worker-h3">Verified measurements / मंजूर नाप · {revision.unit==="in"?"inches / इंच":"cm / सेंटीमीटर"}</h3>
          <table><thead><tr><th>Measurement / नाप</th><th>Body / शरीर</th><th>Finished / तैयार</th><th>Cut / कटिंग</th></tr></thead><tbody>{rows.filter(r=>[revision.body?.[r.key],revision.garment?.[r.key],revision.cutting?.[r.key]].some(v=>typeof v==="string"&&v.trim())).map(r=><tr key={r.key}><td>{r.label} / {HINDI[r.key]}</td><td>{fmt(revision.body?.[r.key])}</td><td>{fmt(revision.garment?.[r.key])}</td><td>{fmt(revision.cutting?.[r.key])}</td></tr>)}</tbody></table>
          <p className="worker-note"><b>Seam / सिलाई मार्जिन:</b> {revision.seam_allowance} {revision.unit}. Approved cutting dimensions already include specified allowances where recorded; do not double-add / कटिंग नाप पर मार्जिन दोबारा नहीं जोड़ें। Master pattern governs.</p>
          {pieces.length>0&&<><h3 className="worker-h3">Piece count &amp; estimated rectangular blanks / अनुमानित टुकड़े</h3><table><thead><tr><th>Piece / टुकड़ा</th><th>Each</th><th>Estimate W × L ({revision.unit})</th><th>Batch count</th></tr></thead><tbody>{pieces.map(p=><tr key={p.name}><td>{p.name} / {PIECE_HINDI[p.name]}</td><td>{p.qty}</td><td>{fmtNum(fromInches(p.w,revision.unit))} × {fmtNum(fromInches(p.l,revision.unit))}</td><td>{p.qty*qty}</td></tr>)}</tbody></table><p className="worker-note">Rule-of-thumb rectangles only, NOT a certified pattern or curved dimensions. Seam + hem included; use approved physical pattern for actual cutting.</p></>}
          {[visibleWorkerNotes(revision.cutting_notes),revision.stitching_notes,design.stitching_notes,order?.instructions].some(Boolean)&&<div className="worker-box worker-notes"><b>Approved revision &amp; job notes / खास निर्देश</b><br/>{[visibleWorkerNotes(revision.cutting_notes),revision.stitching_notes,design.stitching_notes,order?.instructions].filter(Boolean).map((t,i)=><p key={i} style={{margin:"3px 0"}}>{t}</p>)}</div>}
          <div className="worker-box">Produced / बने ___ / {qty}　Accepted / सही ___　Rework / सुधार ___　Rejected / खराब ___　QC ☐</div>
        </>:<><div className="worker-box" style={{color:"#981c1c"}}><b>Cutting dimensions hidden / कटिंग नाप नहीं दिखेंगे।</b><br/>{problems.join(" · ")}<br/>This card is not a production job. No batch quantity or cutting measurements are issued. केवल sample verification.</div><p className="worker-note">☐ Physical sample verified　☐ Exact pattern approved　☐ Assigned job released</p></>}
        <footer className="worker-footer">SAVLINO · {orderRef} · {design.design_code} · Size {size}. Manual PDF attachment / WhatsApp copy only. No automatic message. {ready?"Use current approved master pattern.":"NOT FOR CUTTING / अभी कटिंग नहीं।"}</footer>
        {photoPages.map((page,index)=><section className="worker-reference-page" key={index} aria-label={`Design reference photos page ${index+1}`}>
          <h3 className="worker-h3">SAVLINO · {design.design_code} · {design.name} · All design references / सभी असली फोटो ({index+1}/{photoPages.length})</h3><p className="worker-note">{ready?"Reference only, not a cutting pattern.":"NOT FOR CUTTING — design photos only; sample verification required."} Stored photo order preserved.</p>
          <div className="worker-reference-grid">{page.map((im,i)=><figure key={im.id}>
            <WorkerPhoto src={im.url} alt={`Design photo ${index*6+i+1} · ${im.angle==="unlabeled"?"unlabeled reference":im.angle}`}/><figcaption>Photo {index*6+i+1} · {im.angle==="unlabeled"?"Unlabeled reference":im.angle}{approvedSketch?.id===im.id?" · APPROVED REVISION MASTER REFERENCE":""}</figcaption>
          </figure>)}</div>
        </section>)}
      </article>
    </div>
  </div>;
}
