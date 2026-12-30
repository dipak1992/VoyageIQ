import {baseCheck} from "@/lib/st4b/base-check";
import {mode,prefix,previewReceipt} from "@/lib/st4b/mode";
import {run,selection} from "@/lib/st4b/run";
import {write} from "@/lib/st4b/store";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { Conflict, failure, withAccount } from "@/lib/commerce/core";
import { operation, replay } from "@/lib/commerce/operations";
import { readCheck } from "@/lib/decision/check-request";
import { getCountryByCodeOrName } from "@/lib/countries";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyToken(req.cookies.get("token")?.value ?? "");
    if (!user) throw new Conflict("Sign in to save this check.",401);
    if (!rateLimit("check-save:"+user.id,60,3600000).success) throw new Conflict("Try again later.",429);
    const data = await readCheck(req);
    if ("error" in data) throw new Conflict(data.error ?? "Review this trip.",400);
    const {body, snapshot} = data;
    const base=await baseCheck(req,snapshot,data.receipt);
    if(base.reason || base.imported) throw new Conflict(base.reason ?? "This imported check is read-only.");
    const active=mode(req,user.id);
    const preview=active==="PREVIEW";
    const selected=active==="OFF" ? undefined : selection(data.receipt);
    if(selected?.invalid || (selected?.required && !preview)) throw new Conflict("Recheck the reservation evidence before saving.");
    const receipt=preview?previewReceipt(data.receipt):data.receipt;
    if(body.confirm !== true || body.owner !== user.id || typeof body.operationId !== "string" ||
       !/^[a-f0-9-]{36}$/.test(body.operationId) || body.receipt !== receipt)
      throw new Conflict("This check changed. Review it again before saving.");
    const op = operation(user.id,"check-save","check:"+body.operationId,preview?[receipt,"preview"]:receipt);
    const tripId = await withAccount(user.id, async tx => {
      const prior = await replay(op,tx);
      if (prior) return prior;
      const id = preview ? prefix+crypto.randomUUID() : (body.sample === true ? "check-example-" : "check-")+crypto.randomUUID();
      const {input:i, decision} = snapshot;
      const country = getCountryByCodeOrName(i.destinationCountry!)!;
      await tx.tripSeries.create({data:{id,userId:user.id,headId:id}});
      await tx.trip.create({data:{
        id, seriesId:id, userId:user.id, decisionSnapshot:JSON.parse(JSON.stringify(snapshot)),
        savedBy:{create:{userId:user.id}},
        input:{create:{
          budget: Math.round(i.budget), currency:i.currency, days:i.days, travelerType:i.travelerType,
          travelers:i.travelers, interests:i.interests, travelPace:i.travelPace, season:i.season,
          departureCity:i.departureCity, destinationCountry:country.name, flexibility:i.flexibility,
          dietaryNeeds:i.dietaryNeeds, accessibility:i.accessibility,
        }},
        destinations:{create:decision.allocations.map((stop,index)=>({
          rank:index+1, daysAllocated:stop.days,
          destination:{create:{slug:id+"-"+index,name:stop.name,country:country.name,continent:country.continent}},
          // No generated itinerary or ranking. The snapshot is the sole cost source.
          tripFitScore:0,budgetFitScore:0,travelEaseScore:0,interestMatchScore:0,groupCompatScore:0,confidenceScore:0,
          estimatedTotalMin:0,estimatedTotalReal:0,estimatedTotalPrem:0,
          explanation:"Saved budget check",whyThisDestination:"Selected for a budget check",
        }))},
      }});
      if(preview){
        const result=await run({snapshot,facts:selected?.facts,series:id,revision:id,now:new Date().toISOString()});
        if (receipt!==previewReceipt(data.receipt) || (selected?.required && result.summary.financialHold) || result.routeBlocked || (result.view.hold && !snapshot.decision.incomplete)) throw new Conflict("Review the route before saving.");
        await write(tx,user.id,snapshot,result.ledger,op.id,{save:true,receipt});
        req.signal.throwIfAborted();
      }
      await tx.tripOperation.create({data:{...op,seriesId:id,resultId:id,benefit:"check"}});
      return id;
    });
    return NextResponse.json({tripId},{headers:{"Cache-Control":"private, no-store"}});
  } catch(error) { return failure(error); }
}
