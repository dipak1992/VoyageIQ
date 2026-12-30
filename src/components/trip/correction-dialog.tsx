import {requestChange} from "@/experience/decision/insight";
import {useState,useRef} from "react";
import type {TripResponse} from "@/types/trip";
import {dates,money,toMinor} from "@/experience/format";
import {validPrice} from "@/experience/adapters/trip-input";
import {calendarToday} from "@/lib/decision/calendar";
import {Dialog,DialogCancel} from "@/experience/ui/dialog";
import {Button} from "@/experience/ui/button";
import {MoneyField,TextField} from "@/experience/ui/field";
import {afterSheets} from "@/experience/ui/sheet-history";
import {costNames} from "@/experience/adapters/decision-view";
import {unitNames} from "@/experience/adapters/tools";
import CurrentVersion from "./current-version";

export default function Correction({trip,mode,onClose}:{trip:TripResponse;mode:"date"|"budget";onClose:()=>void}){
  const {input,decision}=trip;
  const [date,setDate]=useState(input.departureDate??"");
  const [budget,setBudget]=useState<number|null>(input.budget);
  const [confirmed,confirm]=useState(false),[busy,wait]=useState(false),[error,fail]=useState("");
  const pending=useRef(false);
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today=calendarToday(zone), dating=mode==="date";
  const dirty=dating?date!==(input.departureDate??""):budget!==input.budget;
  const valid=dating?date>=today && date.length===10 && confirmed:
    !!decision && !!budget && budget>0 && validPrice(budget,decision.currency);
  async function save(){
    if(!dirty || !valid || pending.current)return;
    pending.current=true;wait(true);fail("");
    try{
      const patch=dating?{dateEdit:{departureDate:date,confirm:true,timeZone:zone}}:
        {correction:{budget,edits:[],confirm:false}};
      const res=await (trip.insight?requestChange:fetch)("/api/trip/customize",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({tripId:trip.id,sequence:trip.rights?.sequence,...patch})});
      const data=await res.json();
      if(!res.ok || !data.id)return fail(data.error||"Save not confirmed.");
      onClose();
      afterSheets(()=>location.assign("/trips/"+data.id+"?view="+(dating?"details":"budget")));
    }catch{fail("Save not confirmed. Retry the same change.");}
    finally{pending.current=false; wait(false);}
  }
  if(!decision)return null;
  return <Dialog title={dating?"Change dates":"Edit budget"} dirty={dirty&&!busy} onClose={()=>{if(!busy)onClose();}}
    footer={<><Button disabled={!valid||!dirty||busy} onClick={save}>{dating?"Save new dates":"Save revision"}</Button><DialogCancel disabled={busy}/></>}>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <p>No credit or monthly plan used. Activities and payments stay in place.</p>
      {dating?<><p>Current · {dates(input.departureDate,input.days)}</p>
        <TextField type="date" label="New start date" min={today} value={date} onChange={e=>{setDate(e.target.value);confirm(false);fail("");}}/>
        {date.length===10 && <p className="font-semibold">Proposed · {dates(date,input.days)}</p>}
        <p>Reservations won’t change. Check availability and fares again. Provider quotes won’t carry over.</p>
        {input.details?.costs?.map(c=><p key={c.category}>{costNames[c.category]} · {money(toMinor(c.price,c.currency),c.currency)}{c.estimateHigh!=null && c.estimateHigh!==c.price && " – "+money(toMinor(c.estimateHigh,c.currency),c.currency)} {c.unit==="trip"?"for the trip":unitNames[c.unit]??"per "+c.unit}{c.estimateHigh!=null?" (estimate)":""}{c.example?" (example)":""}</p>)}
        <label className="block"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> I reviewed the new dates and the prices I want to keep.</label>
      </>:<MoneyField label="Budget" value={budget} currency={decision.currency} onValue={setBudget}/>}
      {error && <p role="alert">{error} <CurrentVersion id={trip.id}/></p>}
    </fieldset>
  </Dialog>;
}
