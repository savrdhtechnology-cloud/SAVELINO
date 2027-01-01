"use client";
import Image from "next/image";
import {useEffect,useRef,useState} from "react";
import {FILE_LIMIT,type Artifact} from "@/lib/workforce";
import {db,must} from "./data";

const IMAGE_TYPES=["image/png","image/jpeg","image/webp"];
const PREVIEW_LIMIT=3;
type Job={cancelled:boolean;run:()=>Promise<void>};
const pending:Job[]=[];
let running=0;
/** Limit in-flight private downloads even when many cards approach the viewport. */
function pump(){
  while(running<PREVIEW_LIMIT&&pending.length){
    const job=pending.shift()!;
    if(job.cancelled)continue;
    running++;
    void job.run().finally(()=>{running--;pump()});
  }
}
function schedule(run:()=>Promise<void>){
  const job:Job={cancelled:false,run};pending.push(job);pump();
  return()=>{job.cancelled=true;const i=pending.indexOf(job);if(i>=0)pending.splice(i,1)};
}

type PreviewState={url:string;status:"idle"|"loading"|"ready"|"unavailable"};
const blank:PreviewState={url:"",status:"idle"};

/** A preview uses authenticated private download only, never a public or signed remote URL.
 *  Non-visible cards release the blob; cancelled/late fetches cannot set state or allocate a URL. */
function usePrivatePreview(a:Artifact,active:boolean,retry:number){
  const [preview,setPreview]=useState<PreviewState>(blank);
  useEffect(()=>{
    if(!active){setPreview(blank);return;}
    let alive=true,url="";
    setPreview({url:"",status:"loading"});
    const cancel=schedule(async()=>{
      try {
        const registered=Number(a.file_size);
        if(!Number.isInteger(registered)||registered<1||registered>FILE_LIMIT)throw Error("Invalid file size");
        const blob=must(await db().storage.from("workforce-private").download(a.storage_path));
        if(!alive)return;
        if(!blob||blob.type.split(";")[0]!==a.media_type||blob.size!==registered||blob.size>FILE_LIMIT)throw Error("File metadata mismatch");
        url=URL.createObjectURL(blob);
        setPreview({url,status:"ready"});
      }catch{if(alive)setPreview({url:"",status:"unavailable"})}
    });
    return()=>{alive=false;cancel();if(url)URL.revokeObjectURL(url)};
  },[active,a.storage_path,a.media_type,a.file_size,retry]);
  function failed(){
    if(preview.url)URL.revokeObjectURL(preview.url);
    setPreview({url:"",status:"unavailable"});
  }
  return{preview,failed};
}

export function PrivateArtifactPreview({a}:{a:Artifact}){
  const image=IMAGE_TYPES.includes(a.media_type),video=a.media_type==="video/mp4";
  const holder=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null);
  const [near,setNear]=useState(false),[manual,setManual]=useState(false),[expanded,setExpanded]=useState(false),[retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!image||!holder.current||typeof IntersectionObserver==="undefined")return;
    const observer=new IntersectionObserver(([entry])=>setNear(entry.isIntersecting),{rootMargin:"180px 0px"});
    observer.observe(holder.current);
    return()=>observer.disconnect();
  },[image]);
  const active=image?(near||expanded||(manual&&typeof IntersectionObserver==="undefined")):video&&manual;
  const {preview,failed}=usePrivatePreview(a,active,retry);
  const imageFailed=()=>{setExpanded(false);failed()};
  useEffect(()=>{
    const d=dialog.current;
    if(expanded&&preview.url&&d&&!d.open)d.showModal();
    return()=>{if(d?.open)d.close()};
  },[expanded,preview.url]);
  if(!image&&!video)return null;
  return <div ref={holder} className="space-y-2" data-testid="private-artwork-preview">
    {image&&<div className="relative flex h-52 w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--crm-border)] bg-[var(--crm-panel-2)] sm:h-60">
      {active&&preview.url?<button type="button" onClick={()=>setExpanded(true)} className="group relative flex h-full w-full items-center justify-center p-2 focus-visible:outline-2 focus-visible:outline-[var(--crm-accent)]" aria-label={`Enlarge ${a.title}`}>
        <Image src={preview.url} alt={a.title} width={1000} height={1000} unoptimized className="h-full w-full rounded object-contain" onError={imageFailed}/>
        <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-2 py-1 text-xs text-white">Enlarge ↗</span>
      </button>:<div className="px-4 text-center text-sm crm-muted">
        {(preview.status==="loading"||preview.status==="idle")&&active?<span role="status">Loading private artwork…</span>:preview.status==="unavailable"&&active?<><p role="status">Private image unavailable.</p><button type="button" className="crm-btn mt-2" onClick={()=>setRetry(n=>n+1)}>Retry preview</button></>:<><p>Private artwork preview</p><button type="button" className="crm-btn mt-2" onClick={()=>{setManual(true);setRetry(n=>n+1)}}>Load preview</button></>}
      </div>}
    </div>}
    {video&&<div className="space-y-2">
      {active&&preview.url?<video controls preload="metadata" aria-label={`Private video preview: ${a.title}`} src={preview.url} className="max-h-80 w-full rounded-lg" onError={failed}/>:active&&preview.status==="loading"?<p role="status" className="text-sm crm-muted">Loading private video…</p>:active&&preview.status==="unavailable"?<p role="status" className="text-sm crm-muted">Private video unavailable.</p>:null}
      <button type="button" className="crm-btn" onClick={()=>{if(active&&preview.url)setManual(false);else{setManual(true);setRetry(n=>n+1)}}}>{active&&preview.url?"Hide video preview":"Preview private video"}</button>
    </div>}
    {image&&active&&preview.url&&<dialog ref={dialog} onClose={()=>setExpanded(false)} aria-label={`Larger artwork: ${a.title}`} className="m-auto max-h-[94vh] w-[min(94vw,1100px)] max-w-none rounded-xl border border-[var(--crm-border)] bg-[var(--crm-panel)] p-3 text-[var(--crm-text)] backdrop:bg-black/80">
      <div className="mb-2 flex items-start justify-between gap-3"><h3 className="min-w-0 break-words text-lg font-medium">{a.title}</h3><button type="button" className="crm-btn shrink-0" autoFocus onClick={()=>dialog.current?.close()}>Close preview</button></div>
      <Image src={preview.url} alt={`Larger view of ${a.title}`} width={1200} height={1200} unoptimized onError={imageFailed} className="max-h-[80vh] w-full rounded-lg object-contain"/>
    </dialog>}
  </div>
}
