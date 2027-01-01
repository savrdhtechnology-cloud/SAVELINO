"use client";
import { useState } from "react";
import { orderedSizes } from "@/lib/designlab/worker-card";
import type { TailorOrder } from "./data";

/** Per-size printable view of the exact existing order line; no new order created. */
export function OrderWorkerCardLinks({order}:{order:TailorOrder}) {
  const items=order.designlab_order_items??[];
  const sorted=orderedSizes(items.map(i=>i.size_label)).flatMap(size=>items.filter(i=>i.size_label===size));
  const [selected,setSelected]=useState("");
  const item=sorted.find(i=>i.id===selected)??sorted[0];
  if(!item)return null;
  const url=`/admin/print/designlab/worker/${order.design_id}?order=${encodeURIComponent(order.id)}&item=${encodeURIComponent(item.id)}`;
  return <div className="flex flex-wrap items-center gap-1">
    {sorted.length>1&&<select aria-label="Worker card size" className="crm-input !w-auto !py-1.5" value={item.id} onChange={e=>setSelected(e.target.value)}>{sorted.map(i=><option key={i.id} value={i.id}>{i.size_label} · {i.quantity} pcs</option>)}</select>}
    <a href={url} className="crm-btn" target="_blank" rel="noreferrer">Worker card · {item.size_label}</a>
  </div>
}
