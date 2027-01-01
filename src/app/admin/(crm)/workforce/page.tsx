import { notFound } from "next/navigation";
import { getSessionContext } from "@/lib/supabase/server";
import { Workforce } from "@/components/crm/Workforce";

export default async function WorkforcePage() {
  const session = await getSessionContext();
  if (!("role" in session) || session.role !== "admin") notFound();
  return <Workforce />;
}
