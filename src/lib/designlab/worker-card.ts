/** Compact worker-card rules: the existing design, revision and order remain authoritative. */
export const PRODUCTION_SIZES = ["S", "M", "L"] as const;
export const ACTIVE_WORKER_STATUSES = ["assigned", "cutting", "stitching", "finishing", "qc"] as const;
export const VERIFIED_DESIGN_STATUSES = ["approved", "in_production", "completed"] as const;
export const REQUIRED_FINISHED = ["bust", "waist", "shoulder", "front_length", "back_length", "armhole", "front_neck_depth", "back_neck_depth", "neck_width"] as const;
export const REQUIRED_CUTTING = ["bust", "front_length", "back_length", "shoulder"] as const;

type Measures = Record<string, string>;
export type WorkerRevision = {
  id: string; pattern_id: string; size_label: string; status: string; sample_verified: boolean;
  unit: "in" | "cm"; garment: Measures; body: Measures; cutting: Measures;
  seam_allowance: number | null;
};
export type WorkerOrder = { id: string; design_id: string; status: string; tailor_name: string };
export type WorkerItem = { id: string; order_id: string; revision_id: string; size_label: string; quantity: number };
export type WorkerDesign = { id: string; status: string; archived: boolean };
const positive=(v:unknown)=> typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) && Number(v)>0;
export const validQuantity=(v:unknown)=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=10000;
export function workerReadiness(design: WorkerDesign, patternId: string | undefined, revision: WorkerRevision | undefined, order?: WorkerOrder, item?: WorkerItem) {
  const problems: string[]=[];
  if(design.archived||!VERIFIED_DESIGN_STATUSES.some(s=>s===design.status))problems.push("Design approval / active design required");
  if(!order || order.design_id!==design.id || !ACTIVE_WORKER_STATUSES.some(s=>s===order.status) || !order.tailor_name?.trim())problems.push("Assigned, active tailor job required");
  if(!item || !order || item.order_id!==order.id || !validQuantity(item.quantity))problems.push("Valid linked job size and quantity required");
  if(!revision || !item || !patternId || revision.id!==item.revision_id || revision.pattern_id!==patternId || revision.size_label!==item.size_label || revision.status!=="approved" || !revision.sample_verified)problems.push("Exact size revision must be approved and physical sample verified");
  if(revision && (!["in","cm"].includes(revision.unit)||!REQUIRED_FINISHED.every(k=>positive(revision.garment?.[k]))||!REQUIRED_CUTTING.every(k=>positive(revision.cutting?.[k]))||revision.seam_allowance==null||!Number.isFinite(Number(revision.seam_allowance))||Number(revision.seam_allowance)<0))problems.push("Complete numeric finished/cutting measurements and seam allowance required");
  return { ready:problems.length===0,problems };
}
/** Default production sizes first; additional recorded sizes are retained and only intentionally selected. */
export function orderedSizes(values: string[]) {
  const distinct=[...new Set(values.filter(s=>s.trim()))];
  return [...PRODUCTION_SIZES.filter(s=>distinct.includes(s)),...distinct.filter(s=>!PRODUCTION_SIZES.some(x=>x===s)).sort()];
}
export const isDefaultSize=(size:string)=>PRODUCTION_SIZES.some(s=>s===size);
export function hasMaterialEstimate(spec:{garment:Measures;seam:number|null}) {
  return ["bust","front_length","back_length"].every(k=>positive(spec.garment?.[k]))&&spec.seam!==null&&Number.isFinite(spec.seam)&&spec.seam>=0;
}

const MASTER_REFERENCE=/\[Master reference image ID: ([0-9a-f-]{36})\]/i;
export const masterReferenceId=(notes:string|undefined)=>notes?.match(MASTER_REFERENCE)?.[1]??"";
/** References an existing design image IN the revision notes. Draft edits require normal re-verification/approval. */
export function setMasterReference(notes:string,id:string) {
  const text=notes.replace(/\[Master reference image ID: [0-9a-f-]{36}\]/ig,"").trim();
  return /^[0-9a-f-]{36}$/i.test(id)?[text,`[Master reference image ID: ${id}]`].filter(Boolean).join("\n"):text;
}
export function referencePhoto<T extends {id:string;angle:string}>(images:T[],notes:string|undefined) {
  const id=masterReferenceId(notes);
  return images.find(im=>im.id===id&&im.angle==="detail");
}
export const visibleWorkerNotes=(notes:string|undefined)=>setMasterReference(notes??"","");
