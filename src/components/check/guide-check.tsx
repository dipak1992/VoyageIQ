"use client";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { emptyDraft } from "@/experience/adapters/trip-input";
import { read, scope, write } from "@/lib/tools/tab";
import { Button } from "@/experience/ui/button";
import { note } from "@/lib/measurement/browser";
export function GuideCheck({country,label}:{country:string;label?:string}) {
  const router=useRouter();
  const {user,verifiedSession}=useAuth();
  return <Button disabled={!verifiedSession} onClick={async()=>{
    const owner=await scope(user?.id);
    if(read("check",owner) && !confirm("Replace this tab’s current budget check?")) return;
    write("check",owner,{data:JSON.stringify({draft:{...emptyDraft,partyUnclear:true,country}})});
    write("planner",owner);
    note("planning_cta_selected");
    router.push("/plan/check");
  }}>{label??"Check the cost of this trip"}</Button>;
}
