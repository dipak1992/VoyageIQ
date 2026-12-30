"use client";
import {InsightPanel,requestChange} from "@/experience/decision/insight";
import {useState,useRef} from "react";
import type {TripResponse} from "@/types/trip";
import { note, attempt } from "@/lib/measurement/browser";
import {toDecisionView,toAdjustmentView} from "@/experience/adapters/decision-view";
import {TripOverview} from "@/experience/trip/overview";
import dynamic from "next/dynamic";
import {dates,party,plural,money,moneyRange} from "@/experience/format";
const AdjustmentDialog=dynamic(()=>import("@/experience/decision/adjustment").then(m=>m.AdjustmentDialog));
const CostEditor=dynamic(()=>import("@/experience/decision/cost-editor").then(m=>m.CostEditor));
const CostBreakdown=dynamic(()=>import("@/experience/decision/cost-breakdown").then(m=>m.CostBreakdown));
const SavedDetails=dynamic(()=>import("./saved-details").then(m=>m.SavedDetails));
const Correction=dynamic(()=>import("./correction-dialog"));
import CurrentVersion from "./current-version";
import {nextStep} from "@/experience/decision/next-step";
import {Button,ButtonLink} from "@/experience/ui/button";

import type {Category,DayView,ActivityView} from "@/experience/contracts";

const toClock=(n:number)=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const part=(time?:string)=> !time ? "Time open" : time<"12:00"?"Morning":time<"17:00"?"Afternoon":"Evening";
export function itineraryDays(trip:TripResponse):DayView[]{
  let count=0;
  return trip.destinations.flatMap(stop=>stop.itinerary.map((day,index)=>{
    const n=++count;
    const items:ActivityView[]=day.items.map(item=>{
      const time=/^([01]\d|2[0-3]):[0-5]\d/.exec(item.timeSlot)?.[0];
      return {id:item.id ?? String(item.orderIndex),time,part:part(time),title:item.title,minutes:item.duration,
        status:"suggested",kind:item.type,note:[item.description,item.location,item.tip].filter(Boolean).join(" · ")};
    });
    for(const [i,b] of (trip.input.details?.bookings??[]).entries()){
      if (b.day!==n) continue;
      const time=toClock(b.start);
      const next=items.findIndex(a=>!!a.time && a.time>time);
      items.splice(next<0?items.length:next,0,{id:"reservation-"+i,title:"Reservation "+(i+1),kind:"activity",time,part:part(time),
        minutes:b.end-b.start,status:"reserved"});
    }
    // Preserve the saved activity order, including deliberate manual moves.
    return {day:n,date:day.date,place:stop.name,title:day.theme,items,note:day.note,
      kind: index===0 && n>1 ? "transfer" as const : undefined};
  }));
}

export function Workspace({trip,days,view}:{trip:TripResponse;days:DayView[];view:string}){
  const [mode,setMode]=useState<"date"|"budget">();
  const [editing,setEditing]=useState(false);
  const [cost,setCost]=useState<Category>();
  const [cheaper,setCheaper]=useState(false);
  const quote=useRef<number | undefined>(undefined), destination=useRef("");
  if(!trip.decision) return null;
  const d=toDecisionView(trip.decision,trip.input.details?.locked);
  const current=trip.rights?.headId===trip.id;
  const step=nextStep(d);
  const go=()=>window.location.assign("/trips/"+destination.current+"?view="+view);
  const revise=(patch:object)=>fetch("/api/trip/regenerate",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({tripId:trip.id,sequence:trip.rights?.sequence,rewriteType:"make_cheaper",quote:quote.current,...patch})});
  const editCost=(category:Category)=>{
    if(d.lines.some(l=>l.category===category && (l.locked))) return;
    setCost(category);
  };
  return <div className="space-y-5">
    {trip.insight && ["overview","budget"].includes(view) && <InsightPanel value={trip.insight} onEdit={current?editCost:undefined}/>}
    {view==="overview" && !trip.insight && <TripOverview id={trip.id} resumeId={trip.rights?.headId} decision={d} days={days}
      reserved={(trip.input.details?.bookings??[]).map((b,i)=>({title:"Reservation "+(i+1),when:"day "+b.day+" · "+toClock(b.start)+"–"+toClock(b.end)}))}
      action={<>
        <h2 className="st-heading">{step.title}</h2>
        <p className="my-2">{step.why}</p>
        {current && step.action.type!=="save" ?
          <Button onClick={()=>step.action.type==="cheaper"?setCheaper(true):step.action.type==="cost"?editCost(step.action.category):setEditing(true)}>{step.label}</Button>
          : <ButtonLink href={"/trips/"+trip.id+"?view=budget"}>Review costs</ButtonLink>}
      </>}/>}
    {view==="details" && <section className="max-[380px]:px-[12px] min-w-0 [overflow-wrap:anywhere] rounded-surface border border-line bg-surface p-5">
      <h2 className="st-heading">Trip details</h2>
      <p className="my-2 font-semibold">{dates(trip.input.departureDate,trip.input.days)} · {plural(trip.input.days,"day")} · {plural(d.nights,"night")}</p>
      <p>{[trip.input.departureCity,...trip.destinations.map(s=>s.name)].join(" → ")}</p>
      <p>{party(d.party)} · {plural(d.party.rooms,"room")}</p>
      {current && <div className="mt-4 flex flex-wrap gap-3 [&>button]:h-auto [&>button]:max-w-full [&>button]:whitespace-normal [&>button]:py-2 max-[380px]:[&>button]:w-full max-[380px]:[&>button]:min-h-[48px] max-[380px]:[&>button]:py-[8px] max-[380px]:[&>button]:px-[8px] max-[380px]:[&>button]:[overflow-wrap:normal]">
        <Button onClick={()=>setMode("date")}>Change dates</Button>
        {!trip.insight && <Button kind="secondary" onClick={()=>setEditing(true)}>Edit trip details</Button>}
      </div>}
    </section>}
    {view==="budget" && <>
      {!trip.insight &&
      <section className="rounded-surface border border-line bg-surface p-5">
        <h2 className="st-heading">{d.incomplete?"Partial cost":d.scope==="land"?"Land costs":"Whole trip"} · {d.total ? moneyRange(d.total,d.currency) : "No comparable prices"}</h2>
        <p className="mt-2">{d.scope==="remaining"?"Remaining budget":"Budget"} {money(d.budget,d.currency)} · Paid {money(d.paid,d.currency)} · Still due {d.remaining?moneyRange(d.remaining,d.currency):"Unknown"}</p>
        <p className="mt-2 font-semibold">{step.title}</p><p>{step.why}</p>
        {current && <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={()=>setCheaper(true)}>Make cheaper</Button>
          <Button kind="secondary" onClick={()=>setMode("budget")}>Edit budget</Button>
        </div>}
      </section>}
      {trip.insight && current && <div className="flex flex-wrap gap-3">
        {!trip.insight.hold && d.lines.some(x=>x.category==="accommodation"&&!x.locked&&!x.paid&&x.status==="estimated")&&<Button onClick={()=>setCheaper(true)}>Make cheaper</Button>}
        <Button kind="secondary" onClick={()=>setMode("budget")}>Edit budget</Button>
      </div>}
      <CostBreakdown decision={d} readOnly={!current} onEdit={editCost}/>
    </>}
    {mode && <Correction mode={mode} trip={trip} onClose={()=>setMode(undefined)}/>}
    {editing && <SavedDetails trip={trip} onClose={()=>setEditing(false)}/>}
    {cost && <CostEditor recovery={<CurrentVersion id={trip.id}/>} canExclude decision={d} category={cost} current={trip.input.details?.costs?.find(c=>c.category===cost)}
      onClose={()=>setCost(undefined)} onSaved={go} onSave={async change=>{
        const edit=change.mode==="unknown"||change.mode==="exclude"?change:{category:cost,mode:"total",price:change.mode==="price"?change.cost.price:0,
          paid:change.mode==="price"?change.cost.paid:0,currency:change.mode==="price"?change.cost.currency:d.currency};
        const res=await (trip.insight?requestChange:fetch)("/api/trip/customize",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({tripId:trip.id,sequence:trip.rights?.sequence,correction:{budget:trip.input.budget,confirm:true,edits:[edit]}})});
        const data=await res.json();
        if (!res.ok || !data.id) return data.error || "Save not confirmed.";
        destination.current=data.id;
        if (data.id!==trip.id) {
          if(edit.mode==="total") await note("expense_confirmed",{},undefined,data.id);
          await note("decision_corrected",{},data.id,data.id);
        }
        return null;
      }}/>}
    {cheaper && <AdjustmentDialog recovery={<CurrentVersion id={trip.id}/>} currency={d.currency} nights={d.nights} onClose={()=>setCheaper(false)} onApplied={go}
      onCompare={async value=>{
        quote.current=value??undefined;
        const key=attempt();
        note("alternative_requested",{},trip.id,key);
        const res=await revise({});
        const data=await res.json();
        if(!res.ok || !data.preview) return data.error || "Please try again.";
        note(data.preview.canApply?"alternative_previewed":"alternative_rejected",{},trip.id,key);
        return toAdjustmentView(data.preview,trip.decision!,{key:data.key,credit:data.credit,canSave:data.canSave});
      }}
      onApply={async option=>{
        if(!option.key) return "Preview this change first.";
        const res=await revise(trip.insight?{approval:option.key}:{apply:option.key});
        const data=await res.json();
        if(!res.ok || !data.tripId) return data.error || "Save not confirmed.";
        destination.current=data.tripId;
        await note("alternative_applied",{},trip.id,data.tripId);
        return null;
      }}/>}
  </div>;
}
