"use client";
import { useState } from "react";
export function WorkerPhoto({src,alt}:{src:string;alt:string}) {
  const [failed,setFailed]=useState(false);
  return <div style={{position:"relative",minWidth:0}}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img data-worker-photo src={src} alt={alt} onError={()=>setFailed(true)} onLoad={()=>setFailed(false)} />
    {failed&&<p role="alert" style={{fontSize:12,color:"#981c1c",background:"#fff0ed",padding:5,margin:0}}>Photo failed to load / फोटो नहीं खुली — fix before print.</p>}
  </div>;
}
