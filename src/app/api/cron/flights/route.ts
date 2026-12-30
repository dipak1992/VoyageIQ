import {timingSafeEqual} from "node:crypto";
import {enabled,bounded} from "@/lib/flights/config";
import {observe} from "@/lib/flights/provider";
import {usd} from "@/lib/flights/model";
import {tick} from "@/lib/flights/service";
import {prisma} from "@/lib/prisma";
import {environment} from "@/lib/environment";
import {deliver} from "@/lib/mail-transport";

export const maxDuration=60;
export async function GET(request:Request){
  if(!enabled())return new Response(null,{status:404});
  const env=environment(), key=Buffer.from("Bearer "+env.cron), provided=Buffer.from(request.headers.get("authorization")??"");
  if(key.length!==provided.length || !timingSafeEqual(key,provided))return new Response(null,{status:401});
  try{
    await tick(prisma,{
      lookup:t=>observe(t,process.env.AVIASALES_DATA_TOKEN!),
      calls:bounded(process.env.FLIGHT_DAILY_REQUESTS,0,500),
      emails:bounded(process.env.FLIGHT_DAILY_EMAILS,0,100),
      cooldownHours:bounded(process.env.FLIGHT_COOLDOWN_HOURS,24,168),
      send:async(to,w,a)=>{
        const link=env.origin+"/flights#watch-"+w.id;
        const result=await deliver({from:env.sender,to,subject:"SnapTrip · "+a.reason,
          text:[w.trip.origin+" to "+w.trip.destination+" · "+w.trip.depart,
            "Cached observation "+usd(a.cents)+" USD. Check availability and final price before booking.",
            "View, pause or unsubscribe from this watch at "+link].join("\n")},"flight-"+a.id);
        if(result.error)throw Error("Delivery failed");
      }
    });
    return new Response(null,{status:204,headers:{"Cache-Control":"no-store"}});
  }catch{return new Response(null,{status:503});}
}

// Deliberately unscheduled until the provider, volume cap and email allowance are verified.
