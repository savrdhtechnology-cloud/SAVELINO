// Emit the exact repository merchant checkout and stock RPC definitions into a disposable test schema.
import { readFileSync } from "node:fs";
function extract(path,name){
  const sql=readFileSync(path,"utf8"), start=sql.indexOf("create or replace function public."+name+"(");
  if(start<0)throw Error("Function not found "+name);
  const body=sql.indexOf("$$",start), end=sql.indexOf("$$;",body+2);
  if(body<0||end<0)throw Error("Function boundary not found "+name);
  process.stdout.write(sql.slice(start,end+3)+"\n");
}
extract("supabase/migrations/006_customer_accounts.sql","place_order");
extract("supabase/migrations/005_designlab_upcoming.sql","order_stock");
