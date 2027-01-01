"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect,useState,type FormEvent } from "react";
import { db,must,useLoad } from "./data";
import { Area,Empty,Field,Icon,ICONS,PageHeader,Panel,Select,Tabs } from "./ui";
import { ACTION_TEXT,EVENT_TEXT,FILE_TYPES,ROLE_KEYS,ROLES,SOURCE_TEXT,STATUS_KEYS,STATUS_TEXT,artifactPath,formatTime,isWorkAction,recentReceipt,taskActions,type Artifact,type Inquiry,type Receipt,type RoleKey,type RoleTotal,type Source,type Task,type TaskAction,type TaskStatus } from "@/lib/workforce";

type Tab="tasks"|"creative"|"inbox"|"history";
const btn="crm-btn crm-btn-primary rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-40";
const ghost="crm-btn rounded-lg border border-[var(--crm-border)] px-3 py-2 text-sm disabled:opacity-40";
const box="rounded-xl border border-[var(--crm-border)] p-3";
const pageSize=30;
const val=(f:FormData,key:string)=>String(f.get(key)??"").trim();
const colors:Record<string,string>={draft:"#a39389",queued:"#c7a35f",in_progress:"#7197be",blocked:"#d67b75",review:"#d5b177",complete:"#6ab38b",archived:"#a39389",approved:"#6ab38b",rejected:"#d67b75"};
function Status({status}:{status:string}){return <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium" style={{color:colors[status]??"var(--crm-accent)",background:`color-mix(in srgb,${colors[status]??"#c7a35f"} 13%,transparent)`}}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{STATUS_TEXT[status as TaskStatus]??(status==="approved"?"Approved for manual use":status==="rejected"?"Rejected":status)}</span>}
function Pager({page,count,onPage}:{page:number;count:number;onPage:(n:number)=>void}){
  return <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs crm-muted"><span>{count?Math.min(page*pageSize+1,count):0}–{Math.min((page+1)*pageSize,count)} of {count} records</span><div className="flex gap-2"><button className={ghost} disabled={page===0} onClick={()=>onPage(page-1)}>Previous</button><button className={ghost} disabled={(page+1)*pageSize>=count} onClick={()=>onPage(page+1)}>Next</button></div></div>
}
function Loading(){return <p role="status" className="py-8 text-center crm-muted">Loading verified records…</p>}
function LoadError({reload}:{reload:()=>void}){return <Empty title="Records unavailable">The private Workforce migration or signed-in admin access is required. No activity can be confirmed.<button className={ghost} onClick={reload}>Retry</button></Empty>}
async function loadStats(){
  const c=db();
  const [roles,inbox]=await Promise.all([c.rpc("workforce_role_totals"),c.from("contact_messages").select("id",{head:true,count:"exact"}).eq("handled",false)]);
  const totals=must(roles) as RoleTotal[];
  if(!Array.isArray(totals)||totals.length!==ROLE_KEYS.length||ROLE_KEYS.some(key=>!totals.some(r=>r.role_key===key)))throw Error("Role totals could not be confirmed");
  return {roles:totals,pending:inbox.error?null:inbox.count};
}

export function Workforce(){
  const [tab,setTab]=useState<Tab>("tasks");
  const [role,setRole]=useState<RoleKey|"all">("all");
  const [taskId,setTaskId]=useState("");
  const [scope,setScope]=useState("");
  const [refresh,setRefresh]=useState(0);
  // The inline callback must change identity with the refresh dependency.
  const stats=useLoad(()=>loadStats(),[refresh]);
  const changed=()=>setRefresh(v=>v+1);
  function openTask(id:string){setTaskId(id);setRole("all");setTab("tasks")}
  function openCreative(id:string){setScope(id);setTab("creative")}
  return <div className="space-y-5" data-testid="workforce-root">
    <PageHeader section="AI Workforce" subtitle="SAVLINO · Four responsibility desks" actions={<button className={ghost} disabled={stats.loading} onClick={changed}>{stats.loading?"Refreshing records…":"Refresh records"}</button>}/>
    <div className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-panel)] p-4 text-sm"><strong className="crm-accent">Controlled work register · scheduled execution is external</strong><p className="crm-muted mt-1">Assignments, genuine operator or Dot receipts and reviewed outputs are saved here. A queued job does not start itself. No heartbeat, AI connection, automated messages, publishing or spend is claimed; record the actual run only after it happens.</p></div>
    {stats.loading&&!stats.data?<Loading/>:stats.error||!stats.data?<Panel><LoadError reload={()=>void stats.reload()}/></Panel>:<>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Four responsibility desks">{ROLE_KEYS.map((key,i)=>{
        const total=stats.data?.roles.find(r=>r.role_key===key);
        return <button key={key} data-testid={`role-${key}`} onClick={()=>{setRole(key);setTaskId("");setTab("tasks")}} className="crm-panel min-w-0 p-4 text-left hover:border-[var(--crm-accent)]">
          <div className="flex items-center gap-2"><Icon d={[ICONS.dashboard,ICONS.image,ICONS.orders,ICONS.website][i]} className="h-5 w-5 shrink-0 crm-accent"/><span className="crm-serif text-lg leading-tight"><strong>{ROLES[key].name}</strong></span></div>
          <p className="mt-1 text-xs crm-muted">{ROLES[key].purpose}</p>
          <div className="mt-4 grid grid-cols-3 gap-1.5 text-center text-xs"><div><strong data-testid="role-open-count" className="block text-2xl crm-serif">{total?.open_count??0}</strong>Open</div><div><strong data-testid="role-review-count" className="block text-2xl crm-serif">{total?.review_count??0}</strong>Review</div><div><strong data-testid="role-done-count" className="block text-2xl crm-serif">{total?.completed_count??0}</strong>Done</div></div>
          <p className="mt-3 text-xs crm-muted">{total?.blocked_count??0} blocked · Last actual receipt</p><p className="mt-0.5 text-xs font-medium break-words">{formatTime(total?.last_work_at)}</p>
        </button>
      })}</div>
      <Tabs<Tab> value={tab} onChange={next=>{if(next==="creative")setScope("");setTab(next)}} options={[{value:"tasks",label:"Assignments"},{value:"creative",label:"Creative & outputs"},{value:"inbox",label:`Website inbox (${stats.data.pending??"—"})`},{value:"history",label:"Work history"}]}/>
      {tab==="tasks"&&<TaskBoard role={role} setRole={setRole} selected={taskId} selectTask={setTaskId} refresh={refresh} changed={changed} openCreative={openCreative} openInbox={()=>setTab("inbox")}/>}
      {tab==="creative"&&<CreativeQueue scope={scope} openTask={openTask} refresh={refresh} changed={changed} clearScope={()=>setScope("")}/>}
      {tab==="inbox"&&<Inbox refresh={refresh} changed={changed} openTask={openTask}/>}
      {tab==="history"&&<History refresh={refresh} openTask={openTask}/>}
    </>}
  </div>
}
function TaskBoard({role,setRole,selected,selectTask,refresh,changed,openCreative,openInbox}:{role:RoleKey|"all";setRole:(r:RoleKey|"all")=>void;selected:string;selectTask:(s:string)=>void;refresh:number;changed:()=>void;openCreative:(s:string)=>void;openInbox:()=>void}){
  const [status,setStatus]=useState<TaskStatus|"all">("all"),[page,setPage]=useState(0),[create,setCreate]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [newRole,setNewRole]=useState<RoleKey>(role==="all"?"marketing":role);
  useEffect(()=>{setPage(0);if(role!=="all")setNewRole(role)},[role]);
  const tasks=useLoad(async()=>{
    let q=db().from("workforce_tasks").select("*",{count:"exact"}).order("updated_at",{ascending:false}).order("id").range(page*pageSize,(page+1)*pageSize-1);
    if(role!=="all")q=q.eq("role_key",role);
    if(status!=="all")q=q.eq("status",status);
    const res=await q;return {rows:must(res) as Task[],count:res.count??0};
  },[page,role,status,refresh]);
  async function make(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;setBusy(true);setNotice("");
    const f=new FormData(e.currentTarget),id=crypto.randomUUID();
    try{must(await db().rpc("workforce_create_task",{p_id:id,p_role:newRole,p_title:val(f,"title"),p_brief:val(f,"brief"),p_due:val(f,"due")||null,p_inquiry:null}));setCreate(false);setRole("all");setPage(0);setStatus("all");selectTask(id);setNotice("Draft saved. Queue it when ready; no work was started automatically.");changed();}
    catch(e){setNotice(e instanceof Error?e.message:"Assignment not confirmed.");}
    finally{setBusy(false)}
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-[150px] flex-1"><Select label="Responsibility desk" value={role} onChange={e=>{setRole(e.target.value as RoleKey|"all");selectTask("");setPage(0)}}><option value="all">All roles</option>{ROLE_KEYS.map(k=><option key={k} value={k}>{ROLES[k].name}</option>)}</Select></div>
      <div className="min-w-[135px] flex-1"><Select label="Assignment status" value={status} onChange={e=>{setStatus(e.target.value as TaskStatus|"all");selectTask("");setPage(0)}}><option value="all">Any status</option>{STATUS_KEYS.map(s=><option key={s} value={s}>{STATUS_TEXT[s]}</option>)}</Select></div>
      <button className={btn} onClick={()=>setCreate(v=>!v)}>{create?"Close form":"+ Create role assignment"}</button>
    </div>
    {notice&&<p role="status" className={box}>{notice}</p>}
    {create&&<Panel title="Draft an assignment" subtitle="Assign the role and describe an exact outcome. Never paste private customer or employee details here.">
      <form onSubmit={make} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Select label="Assigned role" value={newRole} onChange={e=>setNewRole(e.target.value as RoleKey)}>{ROLE_KEYS.map(k=><option key={k} value={k}>{ROLES[k].name}</option>)}</Select>
          <Field label="Due date (optional)" name="due" type="date"/>
        </div>
        <p className="text-sm crm-muted">{ROLES[newRole].guidance}</p>
        <Field label="Task title" name="title" required minLength={3} maxLength={150} placeholder="e.g. Plan seven-day catalog campaign"/>
        <Area label="Task brief / expected output" name="brief" rows={3} required minLength={3} maxLength={2500}/>
        <button className={btn} disabled={busy}>{busy?"Saving…":"Save assignment draft"}</button>
      </form>
    </Panel>}
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(260px,0.9fr)_minmax(0,1.4fr)]">
      <Panel title="Assignments" subtitle={role==="all"?"All responsibility desks":ROLES[role].name}>
        {tasks.loading&&!tasks.data?<Loading/>:tasks.error||!tasks.data?<LoadError reload={()=>void tasks.reload()}/>:<>
          {tasks.data.rows.length===0?<Empty title="No assignments in this view">Create the first assignment or choose another filter.</Empty>:<div className="space-y-2">{tasks.data.rows.map(t=><button key={t.id} className={`${box} flex w-full min-w-0 flex-col gap-2 text-left hover:bg-[var(--crm-panel-2)] ${selected===t.id?"!border-[var(--crm-accent)]":""}`} onClick={()=>selectTask(t.id)}><span className="break-words font-semibold">{t.title}</span><span className="flex flex-wrap items-center justify-between gap-1"><span className="text-xs crm-muted">{ROLES[t.role_key].name}</span><Status status={t.status}/></span><small className="crm-muted">{formatTime(t.updated_at)}</small></button>)}</div>}
          <Pager page={page} count={tasks.data.count} onPage={setPage}/>
        </>}
      </Panel>
      <Panel title="Task details">
        {selected?<TaskDetail key={selected} id={selected} refresh={refresh} changed={changed} openCreative={openCreative} openInbox={openInbox}/>:<Empty title="Choose an assignment">Review brief, record verified work, attach output and view history here.</Empty>}
      </Panel>
    </div>
  </div>
}
function TaskDetail({id,refresh,changed,openCreative,openInbox}:{id:string;refresh:number;changed:()=>void;openCreative:(s:string)=>void;openInbox:()=>void}){
  const [action,setAction]=useState<TaskAction| "">(""),[source,setSource]=useState<Source>("admin"),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const data=useLoad(async()=>{
    const c=db();
    const [task,receipts,artifacts]=await Promise.all([c.from("workforce_tasks").select("*").eq("id",id).maybeSingle(),c.from("workforce_receipts").select("*").eq("task_id",id).order("recorded_at",{ascending:false}).order("id").limit(15),c.from("workforce_artifacts").select("id,status",{count:"exact"}).eq("task_id",id)]);
    const t=must(task) as Task|null;if(!t)throw Error("Task unavailable");
    const inquiry=t.inquiry_id?await c.from("contact_messages").select("id,handled").eq("id",t.inquiry_id).maybeSingle():null;
    return {task:t,receipts:must(receipts) as Receipt[],artifacts:must(artifacts) as Pick<Artifact,"id"|"status">[],inquiry:inquiry?must(inquiry) as Pick<Inquiry,"id"|"handled">|null:null}
  },[id,refresh]);
  const t=data.data?.task;
  const actions=t?taskActions(t.status,!t.inquiry_id||data.data?.inquiry?.handled===true):[];
  const currentAction=action&&actions.includes(action)?action:actions[0]??"";
  async function update(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!t||!currentAction||busy)return;setBusy(true);setNotice("");const f=new FormData(e.currentTarget);
    try{
      must(await db().rpc("workforce_transition_task",{p_task:t.id,p_version:t.version,p_action:currentAction,p_note:val(f,"note"),p_source:isWorkAction(currentAction)?source:"admin",p_ref:val(f,"ref")}));
      setAction("");setNotice("Actual update recorded. No external action initiated.");changed();
    }catch(e){setNotice(e instanceof Error?e.message:"Update not confirmed.");}
    finally{setBusy(false)}
  }
  async function closeInquiry(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!t||busy)return;setBusy(true);setNotice("");const f=new FormData(e.currentTarget);
    try { if(!f.has("confirm"))throw Error("Confirm an actual resolution before marking the inbox handled.");
      must(await db().rpc("workforce_handle_inquiry",{p_task:t.id,p_version:t.version,p_note:val(f,"note"),p_ref:val(f,"ref")}));setNotice("Source inquiry marked handled; no customer message was sent.");changed();
    }catch(e){setNotice(e instanceof Error?e.message:"Resolution not confirmed.");}finally{setBusy(false)}
  }
  if(data.loading&&!data.data)return <Loading/>;
  if(data.error||!data.data||!t)return <LoadError reload={()=>void data.reload()}/>;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="crm-serif break-words text-xl font-medium">{t.title}</h3><p className="mt-1 text-sm crm-muted">{ROLES[t.role_key].name} · {t.due_date?`Due ${t.due_date}`:"No due date"}</p></div><Status status={t.status}/></div>
    <div className={box}><p className="text-xs uppercase crm-muted">Expected output</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{t.brief}</p></div>
    <div className="grid gap-2 sm:grid-cols-2 text-sm">
      <div className={box}><small className="crm-muted">Last actual work receipt</small><p className="mt-1 font-medium">{formatTime(t.last_work_at)}</p>{t.status==="in_progress"&&<small className="crm-muted">{recentReceipt(t.last_work_at)?"Recent reported activity; live connection not verified.":"No recent receipt; active execution unconfirmed."}</small>}</div>
      <div className={box}><small className="crm-muted">Private outputs</small><p className="mt-1 font-medium">{data.data.artifacts.length} files · {data.data.artifacts.filter(a=>a.status==="approved").length} approved</p><button className={ghost+" mt-2"} onClick={()=>openCreative(t.id)}>Open output library</button></div>
    </div>
    {t.inquiry_id&&<div className={box}><b>Linked existing website inquiry</b><p className="mt-1 text-xs crm-muted break-all">Reference {t.inquiry_id} · {data.data.inquiry?.handled?"Handled":data.data.inquiry?"Not handled":"Source unavailable"}</p><button className={ghost+" mt-2"} onClick={openInbox}>Open original website inbox</button></div>}
    {notice&&<p role="status" className={box}>{notice}</p>}
    {actions.length>0&&<form key={t.version} onSubmit={update} className={box+" space-y-3"}>
      <Select label="Record action" value={currentAction} onChange={e=>setAction(e.target.value as TaskAction)}>{actions.map(a=><option key={a} value={a}>{ACTION_TEXT[a]}</option>)}</Select>
      {currentAction&&isWorkAction(currentAction)&&<><Select label="Actual work source" value={source} onChange={e=>setSource(e.target.value as Source)}>{Object.entries(SOURCE_TEXT).map(([k,label])=><option value={k} key={k}>{label}</option>)}</Select><Field label="Actual evidence / run reference" name="ref" minLength={3} maxLength={350} required placeholder="Actual run ID, source URL, or blocker reference"/><p className="text-xs crm-muted">Only record an action or blocker that really occurred. The signed-in admin reports the source; this is not an autonomous heartbeat.</p></>}
      <Area label={currentAction==="approve"?"Review and approval note":"Actual progress / decision note"} name="note" rows={3} minLength={3} maxLength={1000} required placeholder="What actually happened or was approved? No personal details."/>
      <button className={btn} disabled={busy}>{busy?"Saving…":currentAction?ACTION_TEXT[currentAction]:"Save"}</button>
    </form>}
    {t.inquiry_id&&data.data.inquiry&&!data.data.inquiry.handled&&t.status==="complete"&&<form className={box+" space-y-2"} onSubmit={closeInquiry}><strong>Resolve the existing inbox record</strong><p className="text-xs crm-muted">Only after actual resolution; does not send a reply or publish feedback.</p><Field label="Resolution evidence reference" name="ref" required minLength={3} maxLength={350}/><Area label="Actual resolution note" name="note" required minLength={3} maxLength={1000} rows={2}/><label className="flex items-start gap-2 text-sm"><input name="confirm" required type="checkbox"/>Confirmed actual resolution</label><button className={btn} disabled={busy}>Mark source inquiry handled</button></form>}
    <div><h4 className="crm-serif font-medium">Latest task history</h4><ReceiptList rows={data.data.receipts} compact/></div>
  </div>
}
function ReceiptList({rows,compact=false,openTask}:{rows:Receipt[];compact?:boolean;openTask?:(id:string)=>void}){
  if(!rows.length)return <Empty title="No recorded events">No execution or completion has been verified.</Empty>;
  return <div className="mt-2 space-y-2">{rows.map(r=><div className={box+" text-sm"} key={r.id}><div className="flex flex-wrap items-center justify-between gap-2"><strong>{EVENT_TEXT[r.event_type]??r.event_type}</strong><time className="text-xs crm-muted">{formatTime(r.recorded_at)}</time></div>{!compact&&<button className="crm-accent mt-1 text-left break-words underline underline-offset-2" onClick={()=>openTask?.(r.task_id)}>{r.workforce_tasks?.title??"Open linked task"}</button>}<p className="mt-1 whitespace-pre-wrap break-words">{r.note}</p><p className="mt-1 text-xs crm-muted break-words">{SOURCE_TEXT[r.source]}{r.evidence_ref?` · Reference: ${r.evidence_ref}`:""}</p></div>)}</div>
}
function History({refresh,openTask}:{refresh:number;openTask:(id:string)=>void}){
  const [page,setPage]=useState(0);
  const data=useLoad(async()=>{
    const res=await db().from("workforce_receipts").select("*,workforce_tasks(title,role_key)",{count:"exact"}).order("recorded_at",{ascending:false}).order("id").range(page*pageSize,(page+1)*pageSize-1);
    return{rows:must(res) as Receipt[],count:res.count??0};
  },[page,refresh]);
  return <Panel title="Auditable history" subtitle="All recorded assignments, verified-work reports, reviews and closures.">{data.loading&&!data.data?<Loading/>:data.error||!data.data?<LoadError reload={()=>void data.reload()}/>:<><ReceiptList rows={data.data.rows} openTask={openTask}/><Pager count={data.data.count} page={page} onPage={setPage}/></>}</Panel>
}

type PendingUpload={task:string;title:string;path:string;caption:string;ref:string};
function UploadOutput({task,changed}:{task:Task;changed:()=>void}){
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[pending,setPending]=useState<PendingUpload|null>(null);
  async function register(p:PendingUpload){
    const c=db();
    const lookup=await c.from("workforce_artifacts").select("id").eq("storage_path",p.path).maybeSingle();
    if(!must(lookup)){must(await c.rpc("workforce_register_artifact",{p_task:p.task,p_title:p.title,p_path:p.path,p_caption:p.caption,p_source_ref:p.ref}));}
    setPending(null);setNotice("Private output registered for review. Not published.");changed();
  }
  async function retry(){
    if(!pending||busy)return;setBusy(true);setNotice("");
    try{await register(pending)}catch(e){setNotice(e instanceof Error?e.message:"Registration pending; no duplicate upload was made.")}finally{setBusy(false)}
  }
  async function upload(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy||pending)return;setBusy(true);setNotice("");
    const form=e.currentTarget,f=new FormData(form),file=f.get("file");
    try{
      if(!(file instanceof File))throw Error("Choose an actual output file.");
      if(!f.has("rights"))throw Error("Confirm owned or authorized original content.");
      const path=artifactPath(task.id,crypto.randomUUID(),file.type,file.size);
      const p={task:task.id,title:val(f,"title"),path,caption:val(f,"caption"),ref:val(f,"source")};
      must(await db().storage.from("workforce-private").upload(path,file,{contentType:file.type,upsert:false,cacheControl:"0"}));
      setPending(p);await register(p);form.reset();
    }catch(e){setNotice(e instanceof Error?e.message:"Output not confirmed. Retry only after checking the existing file.")}
    finally{setBusy(false)}
  }
  return <div className="space-y-2">{notice&&<p role="status" className={box}>{notice}</p>}{pending?<div className={box}><p className="text-sm">A private upload already succeeded. Retry registration only; do not upload another copy.</p><button className={btn+" mt-2"} disabled={busy} onClick={()=>void retry()}>{busy?"Registering…":"Retry registration"}</button></div>:<form onSubmit={upload} className="space-y-3">
    <Field label="Output title" name="title" required minLength={3} maxLength={150}/>
    <label className="block text-sm">Actual output file (max. 20 MB)<input className="crm-input" type="file" name="file" required accept={Object.keys(FILE_TYPES).join(",")}/></label>
    <Field label="Owned design / source reference" name="source" required minLength={3} maxLength={350} placeholder="Actual SAVLINO product/design or verified source"/>
    <Area label="Proposed caption (optional)" name="caption" rows={3} maxLength={2200}/>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="rights" required/>This is an actual owned or authorized work product, not a fabricated claim.</label>
    <button className={btn} disabled={busy}>{busy?"Saving private output…":"Save private draft output"}</button>
  </form>}</div>
}
function CreativeQueue({scope,openTask,refresh,changed,clearScope}:{scope:string;openTask:(id:string)=>void;refresh:number;changed:()=>void;clearScope:()=>void}){
  const [page,setPage]=useState(0),[filter,setFilter]=useState("all");
  useEffect(()=>setPage(0),[scope]);
  const data=useLoad(async()=>{
    const c=db();let q=c.from("workforce_artifacts").select("*,workforce_tasks(title,role_key)",{count:"exact"}).order("created_at",{ascending:false}).order("id").range(page*pageSize,(page+1)*pageSize-1);
    if(scope)q=q.eq("task_id",scope);if(filter!=="all")q=q.eq("status",filter);
    const [res,task]=await Promise.all([q,scope?c.from("workforce_tasks").select("*").eq("id",scope).maybeSingle():Promise.resolve(null)]);
    return {rows:must(res) as Artifact[],count:res.count??0,task:task?must(task) as Task|null:null};
  },[scope,page,filter,refresh]);
  if(data.loading&&!data.data)return <Loading/>;
  if(data.error||!data.data)return <Panel><LoadError reload={()=>void data.reload()}/></Panel>;
  return <div className="space-y-4">
    <Panel title="Private creative & work outputs" subtitle="Review actual files before downloading for manual publication. No public storage or platform publishing.">
      {scope&&<div className="mb-3 flex flex-wrap items-center justify-between gap-2"><strong>{data.data.task?.title??"Selected assignment"}</strong><button className={ghost} onClick={clearScope}>Show every output</button></div>}
      {data.data.task&&["in_progress","review"].includes(data.data.task.status)?<UploadOutput task={data.data.task} changed={changed}/>:<p className="text-sm crm-muted">Open an active assignment → Open output library to attach an actual file.</p>}
      {scope&&<button className={ghost+" mt-3"} onClick={()=>openTask(scope)}>Return to assignment</button>}
    </Panel>
    <Panel title="Review library" action={<Select label="Review status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}><option value="all">All outputs</option><option value="review">Needs review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></Select>}>
      {!data.data.rows.length?<Empty title="No saved outputs">Actual files will appear after the designer or operator registers them.</Empty>:<div className="grid min-w-0 gap-3 md:grid-cols-2">{data.data.rows.map(a=><ArtifactCard key={a.id} a={a} openTask={openTask} changed={changed}/>)}</div>}
      <Pager count={data.data.count} page={page} onPage={setPage}/>
    </Panel>
  </div>
}
function ArtifactCard({a,openTask,changed}:{a:Artifact;openTask:(id:string)=>void;changed:()=>void}){
  const [objectUrl,setObjectUrl]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>()=>{if(objectUrl)URL.revokeObjectURL(objectUrl)},[objectUrl]);
  async function file(download:boolean){
    if(busy)return;setBusy(true);setNotice("");
    try{const blob=must(await db().storage.from("workforce-private").download(a.storage_path));
      if(!blob)throw Error("Private file unavailable.");
      const url=URL.createObjectURL(blob);
      if(download){const link=document.createElement("a");link.href=url;link.download=a.title.replace(/[^A-Za-z0-9_-]+/g,"-").slice(0,100)+"."+FILE_TYPES[a.media_type];link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
      else setObjectUrl(url);
    }catch(e){setNotice(e instanceof Error?e.message:"Unable to open private file.")}finally{setBusy(false)}
  }
  async function review(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;setBusy(true);setNotice("");const f=new FormData(e.currentTarget);
    try{must(await db().rpc("workforce_review_artifact",{p_artifact:a.id,p_decision:val(f,"decision"),p_note:val(f,"note")}));setNotice("Review saved; nothing posted.");changed();}
    catch(e){setNotice(e instanceof Error?e.message:"Review not confirmed.")}finally{setBusy(false)}
  }
  async function copy(){try{await navigator.clipboard.writeText(a.caption);setNotice("Approved caption copied. Share manually when ready.");}catch{setNotice("Clipboard unavailable; select and copy the caption manually.")}}
  return <article className={box+" min-w-0 space-y-3"}>
    <div className="flex flex-wrap items-start justify-between gap-1"><h3 className="crm-serif break-words text-lg font-medium">{a.title}</h3><Status status={a.status}/></div>
    <p className="text-xs crm-muted break-words">{a.media_type} · {(a.file_size/1024/1024).toFixed(2)} MB · {formatTime(a.created_at)}<br/>Source: {a.source_ref}</p>
    <button className="text-xs crm-accent underline underline-offset-2 text-left break-words" onClick={()=>openTask(a.task_id)}>{a.workforce_tasks?.title??"Open linked task"}</button>
    {objectUrl&&(a.media_type.startsWith("image/")?<Image src={objectUrl} alt={a.title} width={1000} height={1000} unoptimized className="max-h-80 w-full rounded-lg object-contain"/>:a.media_type==="video/mp4"?<video controls preload="metadata" src={objectUrl} className="max-h-80 w-full rounded-lg"/>:null)}
    <div className="flex flex-wrap gap-2">{(a.media_type.startsWith("image/")||a.media_type==="video/mp4")&&<button className={ghost} disabled={busy} onClick={()=>void file(false)}>Preview private file</button>}<button className={ghost} disabled={busy} onClick={()=>void file(true)}>{a.status==="approved"?"Download for manual use":"Download for internal review"}</button></div>
    {a.media_type==="text/csv"&&<p className="text-xs crm-muted">Download only. Open trusted CSV as text; review formulas before spreadsheet import.</p>}
    {a.caption&&<div className={box}><h4 className="text-xs crm-muted">Proposed caption</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm">{a.caption}</p>{a.status==="approved"&&<button className={ghost+" mt-2"} onClick={()=>void copy()}>Copy approved caption</button>}</div>}
    {notice&&<p role="status" className="text-sm">{notice}</p>}
    {a.status==="review"?<form onSubmit={review} className="space-y-2 border-t border-[var(--crm-border)] pt-2"><Select label="Review decision" name="decision"><option value="approved">Approve for manual use</option><option value="rejected">Reject / revise</option></Select><Area label="Review note" name="note" rows={2} minLength={3} maxLength={1000} required/><button className={btn} disabled={busy}>Save output review</button></form>:<p className="text-xs crm-muted break-words">Review: {a.review_note} · {formatTime(a.reviewed_at)}</p>}
  </article>
}
function Inbox({refresh,changed,openTask}:{refresh:number;changed:()=>void;openTask:(id:string)=>void}){
  const [filter,setFilter]=useState("open"),[page,setPage]=useState(0),[selected,setSelected]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const inbox=useLoad(async()=>{
    let q=db().from("contact_messages").select("id,topic,handled,created_at",{count:"exact"}).order("created_at",{ascending:false}).order("id").range(page*pageSize,(page+1)*pageSize-1);
    if(filter!=="all")q=q.eq("handled",filter==="handled");
    const res=await q;return {rows:must(res) as Inquiry[],count:res.count??0};
  },[filter,page,refresh]);
  const detail=useLoad(async()=>{
    if(!selected)return null;
    const c=db();const [msg,assignment]=await Promise.all([c.from("contact_messages").select("id,topic,handled,created_at,name,email,phone,message").eq("id",selected).maybeSingle(),c.from("workforce_tasks").select("id,title,status").eq("inquiry_id",selected).maybeSingle()]);
    return {msg:must(msg) as Inquiry|null,assignment:must(assignment) as Pick<Task,"id"|"title"|"status">|null};
  },[selected,refresh]);
  async function create(){
    if(busy||!detail.data?.msg||detail.data.msg.handled||detail.data.assignment)return;setBusy(true);setNotice("");
    const id=crypto.randomUUID();
    try{must(await db().rpc("workforce_create_task",{p_id:id,p_role:"inquiries",p_title:"Website inquiry review",p_brief:"Review the linked existing website inbox entry. Record actual follow-up or an access blocker, prepare a response for review, and mark the source handled only after confirmed resolution. No automatic customer communication.",p_due:null,p_inquiry:detail.data.msg.id}));changed();openTask(id);}
    catch(e){setNotice(e instanceof Error?e.message:"Assignment not confirmed.");void detail.reload();}
    finally{setBusy(false)}
  }
  return <div className="space-y-4">
    <Panel title="Website inquiry source" subtitle="Live contact and product feedback entries from the existing website. No duplicate CRM records."><p className="text-sm crm-muted">Customer messages stay in this private inbox; the assignment stores only its reference. Partner business applications remain in the existing <Link className="crm-accent underline" href="/admin/vendors">Vendors &amp; Brands</Link> workflow. Product reviews require normal owner review and consent.</p></Panel>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(240px,0.9fr)_minmax(0,1.4fr)]">
      <Panel title="Website inbox" action={<Select label="Inbox filter" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);setSelected("");setNotice("")}}><option value="open">Unhandled</option><option value="handled">Handled</option><option value="all">All inquiries</option></Select>}>
        {inbox.loading&&!inbox.data?<Loading/>:inbox.error||!inbox.data?<LoadError reload={()=>void inbox.reload()}/>:<>
          {!inbox.data.rows.length?<Empty title="No inquiries in this view">New genuine submissions will appear here.</Empty>:<div className="space-y-2">{inbox.data.rows.map(m=><button className={box+` w-full text-left text-sm ${selected===m.id?"!border-[var(--crm-accent)]":""}`} key={m.id} onClick={()=>{setSelected(m.id);setNotice("")}}><strong className="break-words">{m.topic||"Website message"}</strong><small className="mt-1 block crm-muted">{m.handled?"Handled":"Unhandled"} · {formatTime(m.created_at)}</small><small className="block break-all crm-muted">Ref {m.id.slice(0,8)}</small></button>)}</div>}
          <Pager page={page} count={inbox.data.count} onPage={setPage}/>
        </>}
      </Panel>
      <Panel title="Original inquiry">
        {!selected?<Empty title="Select a website inquiry">Private customer information appears only when you open the source entry.</Empty>:detail.loading?<Loading/>:detail.error||!detail.data?.msg?<LoadError reload={()=>void detail.reload()}/>:<div className="space-y-3">
          <div className={box}><p className="text-xs crm-muted">Original customer contact (private)</p><p className="mt-1 font-medium break-words">{detail.data.msg.name}</p><p className="text-sm break-all">{detail.data.msg.email||"Email not provided"}</p><p className="text-sm break-all">{detail.data.msg.phone||"No phone provided"}</p></div>
          <div className={box}><p className="font-semibold break-words">{detail.data.msg.topic||"Website message"}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{detail.data.msg.message}</p></div>
          <p className="text-xs crm-muted break-all">Existing source ID: {detail.data.msg.id}</p>
          {notice&&<p role="status">{notice}</p>}
          {detail.data.assignment?<div className={box}><p className="text-sm">Already assigned · <Status status={detail.data.assignment.status}/></p><button className={ghost+" mt-2"} onClick={()=>openTask(detail.data!.assignment!.id)}>Open linked assignment</button></div>:detail.data.msg.handled?<p className="crm-muted text-sm">Already handled in the original inbox.</p>:<button className={btn} disabled={busy} onClick={()=>void create()}>{busy?"Assigning…":"Create linked inquiry assignment"}</button>}
          <p className="text-xs crm-muted">No email, call, WhatsApp or review publication is sent or started by this module.</p>
        </div>}
      </Panel>
    </div>
  </div>
}
