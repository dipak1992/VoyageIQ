"use client";
import {useState} from "react";
import {Button,buttonStyle} from "@/experience/ui/button";
import {search,trip,usd,type Watch,type prefill} from "@/lib/flights/model";
import type {Dashboard} from "@/lib/flights/service";

const stamp=(at:number)=>new Date(at).toISOString().slice(0,16).replace("T"," ")+" UTC";
type Props={initial?:ReturnType<typeof prefill>,fromTrip:boolean,data:Dashboard};
const fields="grid min-w-0 gap-1 text-sm font-medium [&_input]:min-h-11 [&_input]:w-full [&_input]:rounded-control [&_input]:border [&_input]:border-line-strong [&_input]:p-2 [&_select]:min-h-11 [&_select]:rounded-control [&_select]:border [&_select]:border-line-strong [&_select]:p-2";
const airport=(value?:string)=>value?.match(/^(?:[A-Z]{3})$|\(([A-Z]{3})\)$/)?.[1]??(/^[A-Z]{3}$/.test(value??"")?value:"");
export function FlightDesk({initial,fromTrip,data}:Props){
  const [board,set]=useState(data),[editing,edit]=useState<Watch>(),[busy,wait]=useState(false);
  const [message,say]=useState(""),[error,fail]=useState(""),[version,reset]=useState(0);
  const {watches,plan,today}=board, f=editing?.trip??initial;
  const [round,change]=useState(initial?initial.back!==null:true);
  function form(w?:Watch){
    edit(w);change(w?!!w.trip.back:initial?initial.back!==null:true);reset(v=>v+1);
    document.getElementById("flight-form")?.focus();
  }
  async function update(action:string,id?:string,settings?:unknown){
    if(busy)return;
    fail("");say("");wait(true);
    try{
      const r=await fetch("/api/flights",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,id,settings})});
      const body=await r.json();
      if(!r.ok){fail(body.error??"Please try again.");return;}
      set(body);
      if(action==="save" || editing?.id===id)form();
      say(action==="delete"?"Watch deleted.":action==="unsubscribe"?"Email alerts turned off.":"Watches updated.");
    }catch{fail("Could not confirm your changes. Reload to check before retrying.");}
    finally{wait(false);}
  }
  return <div className="st-wrap my-8 space-y-6">
    <header><p className="font-semibold text-sea">Flights · {plan.premium?"Premium":"Free"}</p>
      <h1 className="st-display">Watch a fare</h1>
      <p className="mt-2 max-w-2xl text-ink-2">Search for your whole party. Cached monitoring covers one adult with any cabin. Prices can change or be unavailable. Only a seller can confirm a booking.</p>
    </header>
    <form key={version} className="space-y-5 rounded-2xl border border-line bg-surface p-4 sm:p-6" onSubmit={e=>{
      e.preventDefault();const d=new FormData(e.currentTarget),number=(k:string)=>Number(d.get(k));
      const result=trip.safeParse({origin:d.get("origin"),destination:d.get("destination"),depart:d.get("depart"),back:d.get("back")||null,
        adults:number("adults"),children:number("children"),infants:number("infants"),cabin:d.get("cabin"),stops:number("stops")});
      if(!result.success){fail("Check the airport codes and date order. Choose up to nine seats and at most one infant per adult.");return;}
      if((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="search"){
        window.open(search(result.data),"_blank","noopener,noreferrer");return;
      }
      if(!d.get("confirm")){fail("Confirm the route, party and target before tracking.");return;}
      void update("save",editing?.id,{trip:result.data,email:!!d.get("email"),drop:plan.premium?number("drop"):5,
        target:d.get("target")?Math.round(number("target")*100):null});
    }}>
      <h2 id="flight-form" tabIndex={-1} className="st-heading">{editing?"Edit watch":fromTrip?"Review saved trip details":"Flight details"}</h2>
      {!editing && fromTrip && <p>{initial?initial.origin+" → "+initial.destination+". Check the three-letter airport codes and dates.":"Enter your flight details below."} Your saved costs won’t change.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={fields}>From<input required name="origin" placeholder="ORD" pattern="[A-Za-z]{3}" maxLength={3} defaultValue={airport(f?.origin)}/></label>
        <label className={fields}>To<input required name="destination" placeholder="LIS" pattern="[A-Za-z]{3}" maxLength={3} defaultValue={airport(f?.destination)}/></label>
        <label className={fields}>Journey<select value={round?"return":"one"} onChange={e=>change(e.target.value==="return")}><option value="return">Round trip</option><option value="one">One way</option></select></label>
        <label className={fields}>Depart<input required name="depart" type="date" min={new Date(Date.parse(today)+86400000).toISOString().slice(0,10)} defaultValue={f?.depart}/></label>
        {round && <label className={fields}>Return<input required name="back" type="date" min={today} defaultValue={f?.back??""}/></label>}
        {(["adults","children","infants"] as const).map(k=><label key={k} className={fields}>{k[0].toUpperCase()+k.slice(1)}<input required name={k} type="number" min={k==="adults"?1:0} max="9" defaultValue={f?.[k]??(k==="adults"?1:0)}/></label>)}
        <label className={fields}>Cabin<select name="cabin" defaultValue={f?.cabin==="premium_economy"?"premium economy":f?.cabin??"any"}>{["any","economy","premium economy","business","first"].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
        <label className={fields}>Maximum stops<select name="stops" defaultValue={editing?.trip.stops??1}>{[0,1,2,3].map(x=><option key={x} value={x}>{x||"Nonstop"}</option>)}</select></label>
        <label className={fields}>Target total (USD, optional)<input name="target" type="number" step=".01" min=".01" max="1000000" defaultValue={editing?.target?editing.target/100:""}/></label>
        {plan.premium && <label className={fields}>Alert drop (%)<input required name="drop" type="number" min="2" max="50" defaultValue={editing?.drop??5}/></label>}
      </div>
      {!editing && !!initial?.target && <Button kind="quiet" onClick={e=>{const input=e.currentTarget.form?.elements.namedItem("target") as HTMLInputElement;input.value=String(initial.target!/100);}}>Use {usd(initial.target)} left after confirmed costs</Button>}
      <label className="block"><input type="checkbox" name="email" disabled={!board.verified} defaultChecked={editing?.email}/> {board.verified?"Email me about price changes":"Verify your email to receive email alerts"}</label>
      <label className="block"><input type="checkbox" name="confirm"/> I’ve checked these details and want to track this fare.{editing?" Changing the search starts a new price history.":""}</label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{editing?"Save changes":"Track fare"}</Button>
        <Button type="submit" value="search" kind="secondary">Search Google Flights ↗</Button>
        {editing && <Button kind="text" onClick={()=>form()}>Cancel</Button>}
      </div>
    </form>
    <div role="status" className="font-medium">{busy?"Updating…":message}</div>
    {error && <p role="alert" className="text-over">{error} <button className="underline" onClick={()=>location.reload()}>Reload</button></p>}
    <section className="space-y-4"><h2 className="st-title">My Flight Watches</h2>
      <p>{watches.filter(w=>!w.paused).length} of {plan.limit} active · Checks every {plan.hours} hours · {plan.days} days of price history</p>
      {!plan.premium && <p>Premium includes up to ten watches, six-hour checks where supported and 90 days of history.</p>}
      {!watches.length && <p className="rounded-xl bg-sunk p-6">No watches yet. Track a fare to see changes here.</p>}
      {watches.map(w=>{
        const t=w.trip,old=w.original?.cents,latest=w.latest?.cents,expired=t.depart<=today;
        const delta=old&&latest?latest-old:0;
        return <article key={w.id} id={"watch-"+w.id} className="scroll-mt-24 space-y-3 rounded-2xl border border-line bg-surface p-5">
          <h3 className="st-heading">{t.origin} → {t.destination} · {expired?"Expired":w.paused?"Paused":"Active"}</h3>
          <p>{t.depart}{t.back?" – "+t.back:" · One way"} · Travelers {t.adults+t.children+t.infants} · {t.cabin} cabin · Max stops {t.stops}</p>
          {w.alert && <p className="rounded-control bg-sea-tint p-3">{w.alert.reason} · {usd(w.alert.cents)} · {stamp(w.alert.at)}</p>}
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[["Original",old?usd(old):"—"],[w.latest?.kind==="verified"?"Last verified":"Last cached",latest?usd(latest):"—"],["Change",old&&latest?usd(delta)+" ("+(100*delta/old).toFixed(1)+"%)":"—"],["Target",w.target?usd(w.target):"None"]].map(([key,value])=><div key={key}><dt className="st-small">{key}</dt><dd className="st-heading">{value}</dd></div>)}
          </dl>
          <p>Last successful check · {w.lastCheck?stamp(w.lastCheck):"Pending"}</p>
          {w.empty && <p>No matching cached price on the last check.</p>}
          {w.retrying && !w.paused && <p>Check or delivery delayed. We’ll retry automatically.</p>}
          {w.history.length>0 && <details><summary className="cursor-pointer text-sea">Price history</summary><ol>{w.history.map(p=><li key={p.at}>{stamp(p.at)} · {usd(p.cents)} · {p.kind}</li>)}</ol></details>}
          <div className="flex flex-wrap gap-2">
            {!expired && <a href={search(t)} target="_blank" rel="noreferrer" className={buttonStyle({kind:"secondary"})}>Search flights ↗</a>}
            <Button disabled={busy} kind="secondary" onClick={()=>form(w)}>Edit</Button>
            {!expired && <Button disabled={busy} kind="secondary" onClick={()=>update(w.paused?"resume":"pause",w.id)}>{w.paused?"Resume":"Pause"}</Button>}
            {w.email && <Button disabled={busy} kind="text" onClick={()=>update("unsubscribe",w.id)}>Unsubscribe email</Button>}
            <Button disabled={busy} kind="text" onClick={()=>{if(confirm("Delete this watch and its history?"))void update("delete",w.id);}}>Delete</Button>
          </div>
        </article>;
      })}
    </section>
  </div>;
}
