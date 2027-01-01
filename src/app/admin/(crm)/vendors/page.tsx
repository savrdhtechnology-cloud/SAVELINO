import { notFound } from "next/navigation";
import { getSessionContext } from "@/lib/supabase/server";
import { VendorWorkspace } from "@/components/crm/VendorWorkspace";

export default async function VendorsPage() {
  const session = await getSessionContext();
  if (!("role" in session) || session.role !== "admin") notFound();
  return <VendorWorkspace />;
}
