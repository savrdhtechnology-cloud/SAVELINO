export const ROLE_KEYS = ["marketing", "designer", "inquiries", "social"] as const;
export type RoleKey = typeof ROLE_KEYS[number];
export const ROLES: Record<RoleKey, {name:string; purpose:string; guidance:string}> = {
  marketing: {name:"Marketing Analyst",purpose:"Market watch · campaigns · sales",guidance:"Record verified market signals, catalog opportunities and a measurable sales plan."},
  designer: {name:"Graphic Designer",purpose:"Shared main designer · SAVLINO",guidance:"Use the existing shared Graphic Designer for SAVLINO-owned assets. Upload genuine design outputs for owner review; do not create a duplicate autonomous agent."},
  inquiries: {name:"Website Inquiry Manager",purpose:"Website inbox · CRM follow-up",guidance:"Work from the actual website inbox and link its reference. No customer record duplication or automatic contact."},
  social: {name:"Social Media Handler",purpose:"Content queue · performance",guidance:"Prepare and review captions, check verified platform results, and let the owner post manually."},
};
export type TaskStatus = "draft"|"queued"|"in_progress"|"blocked"|"review"|"complete"|"archived";
export type TaskAction = "queue"|"start"|"progress"|"block"|"submit_review"|"approve"|"revise"|"archive";
export const STATUS_TEXT:Record<TaskStatus,string> = {draft:"Draft",queued:"Queued",in_progress:"In progress",blocked:"Blocked",review:"Needs review",complete:"Completed",archived:"Archived"};
export const ACTION_TEXT:Record<TaskAction,string> = {queue:"Queue assignment",start:"Record work started",progress:"Record progress",block:"Record blocker",submit_review:"Submit for review",approve:"Approve completion",revise:"Request revision",archive:"Archive"};
export const SOURCE_TEXT = {admin:"Manual / authorized admin",dot_run:"Actual Dot / agent run",market_watch:"Verified market source",website_inbox:"Existing website inbox",design_artifact:"Actual design output",social_check:"Verified social check"} as const;
export type Source = keyof typeof SOURCE_TEXT;
export const STATUS_KEYS = Object.keys(STATUS_TEXT) as TaskStatus[];
export function taskActions(status:TaskStatus,canArchive=true):TaskAction[]{
  if(status==="draft")return canArchive?["queue","archive"]:["queue"];
  if(status==="queued")return ["start","block"];
  if(status==="in_progress")return ["progress","block","submit_review"];
  if(status==="blocked")return ["queue"];
  if(status==="review")return ["approve","revise"];
  if(status==="complete"&&canArchive)return ["archive"];
  return [];
}
export const isWorkAction=(a:TaskAction)=>["start","progress","block","submit_review"].includes(a);
export const EVENT_TEXT:Record<string,string>={created:"Assignment drafted",queued:"Queued",started:"Work start recorded",progress:"Progress recorded",blocked:"Blocker recorded",submitted:"Submitted for review",approved:"Completion approved",revised:"Revision requested",archived:"Archived",artifact_uploaded:"Private output uploaded",artifact_approved:"Output approved",artifact_rejected:"Output rejected",inquiry_handled:"Inquiry marked handled"};
export const FILE_TYPES:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf","video/mp4":"mp4","text/csv":"csv"};
export const FILE_LIMIT=20*1024*1024;
export function artifactPath(taskId:string,uuid:string,mime:string,size:number){
  const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  if(!id.test(taskId)||!id.test(uuid)||!Object.hasOwn(FILE_TYPES,mime)||!Number.isInteger(size)||size<1||size>FILE_LIMIT) throw Error("Choose a JPG, PNG, WebP, PDF, MP4 or CSV file up to 20 MB.");
  return taskId+"/"+uuid+"."+FILE_TYPES[mime];
}
export function formatTime(s:string|null|undefined){
  if(!s)return "No receipt yet";
  const t=new Date(s);
  if(!Number.isFinite(t.getTime()))return "Time unavailable";
  return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(t)+" IST";
}
export function recentReceipt(s:string|null|undefined,now=Date.now()){
  const t=s?Date.parse(s):NaN;
  return Number.isFinite(t)&&t<=now&&now-t<=90*60*1000;
}
export type Task={id:string;role_key:RoleKey;title:string;brief:string;inquiry_id:string|null;status:TaskStatus;version:number;due_date:string|null;created_at:string;updated_at:string;last_work_at:string|null;completed_at:string|null};
export type Receipt={id:string;task_id:string;event_type:string;task_status:TaskStatus;source:Source;evidence_ref:string;note:string;actor:string;recorded_at:string;workforce_tasks?:{title:string;role_key:RoleKey}|null};
export type Artifact={id:string;task_id:string;title:string;storage_path:string;media_type:string;file_size:number;caption:string;source_ref:string;status:"review"|"approved"|"rejected";created_at:string;reviewed_at:string|null;review_note:string;workforce_tasks?:{title:string;role_key:RoleKey}|null};
export type RoleTotal={role_key:RoleKey;open_count:number;blocked_count:number;review_count:number;completed_count:number;last_work_at:string|null};
export type Inquiry={id:string;topic:string;handled:boolean;created_at:string;name?:string;email?:string;phone?:string;message?:string};
