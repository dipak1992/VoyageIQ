import {cookies} from "next/headers";
import {notFound,redirect} from "next/navigation";
import {verifyToken} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {snapshot} from "@/lib/decision/snapshot";
import {enabled} from "@/lib/flights/config";
import {prefill} from "@/lib/flights/model";
import {manage} from "@/lib/flights/service";
import {FlightDesk} from "./desk";

export const dynamic="force-dynamic";
export const metadata={title:"Flight watches",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function Flights({searchParams}:{searchParams:Promise<{trip?:string}>}){
  if(!enabled())notFound();
  const user=await verifyToken((await cookies()).get("token")?.value??"");
  if(!user)redirect("/auth/login?redirect=/flights");
  const {trip}=await searchParams;
  let initial;
  if(trip){
    if(typeof trip!=="string" || trip.startsWith("check-st4b-"))notFound();
    const saved=await prisma.trip.findFirst({where:{id:trip,userId:user.id,savedBy:{some:{userId:user.id}},
      OR:[{seriesId:null},{series:{headId:trip}}]},select:{decisionSnapshot:true,seriesId:true,decisionStale:true}});
    if(!saved)notFound();
    const value=snapshot(saved.decisionSnapshot,saved.seriesId);
    if(value && !value.decision.lines.some(l=>l.example) && !saved.seriesId?.startsWith("check-example-"))
      initial={...prefill(value),...(saved.decisionStale?{target:null}:{})};
  }
  return <FlightDesk initial={initial} fromTrip={!!trip} data={await manage(prisma,user.id)}/>;
}
