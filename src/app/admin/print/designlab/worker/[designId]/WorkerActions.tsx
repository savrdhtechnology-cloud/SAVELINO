"use client";
import { useState } from "react";


/** User-controlled copy and browser PDF save only; never sends a message. */
export function WorkerActions({message}:{message:string}) {
  const [status,setStatus]=useState("");
  const print=async()=>{
    setStatus("Checking all design photos…");
    const photos=Array.from(document.querySelectorAll<HTMLImageElement>("img[data-worker-photo]"));
    const results=await Promise.allSettled(photos.map(img=>img.decode()));
    const missing=results.filter((r,i)=>r.status==="rejected"||!photos[i].naturalWidth).length;
    if(missing){setStatus(`${missing} photo(s) failed to load. Reopen the design / fix the image before saving PDF. No incomplete photo set was printed.`);return;}
    setStatus("");window.print();
  };
  const copy=async()=>{
    try { await navigator.clipboard.writeText(message);setStatus("Copied. Attach the PDF yourself and paste into your worker group."); }
    catch { setStatus("Clipboard unavailable. Select and copy the text below manually."); }
  };
  return <div className="worker-no-print" style={{display:"flex",flexDirection:"column",gap:8,marginBottom:12}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:8}}><button type="button" onClick={()=>void print()} style={{background:"#7a1f2b",color:"#fff",border:0,borderRadius:8,padding:"10px 18px",cursor:"pointer"}}>Print / Save as PDF</button><button type="button" onClick={()=>void copy()} style={{border:"1px solid #7a1f2b",color:"#7a1f2b",background:"#fff",borderRadius:8,padding:"10px 14px",cursor:"pointer"}}>Copy WhatsApp message / मैसेज कॉपी</button></div>
    {status&&<p role="status" style={{fontSize:12,color:"#654b41",margin:0}}>{status}</p>}
    <details><summary style={{cursor:"pointer",fontSize:12,color:"#7a1f2b"}}>Manual message preview · manual attachment only</summary><textarea readOnly aria-label="WhatsApp message preview" value={message} rows={6} style={{width:"100%",padding:8,background:"#fff",color:"#251b1b",fontSize:13}}/></details>
  </div>;
}
