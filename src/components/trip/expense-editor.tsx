"use client";
import { useState } from "react";
import { attempt, note } from "@/lib/measurement/browser";
import { categories, labels, type Category } from "@/lib/decision/categories";
import { correctCosts, type ExpenseEdit } from "@/lib/decision/correction";
import { currencies, type Currency } from "@/lib/decision/money";
import { totalLabel, verdictLabel, unlikely } from "@/lib/decision/display";
import type { TripResponse } from "@/types/trip";

const field = "mt-1 block w-full min-w-0 rounded-lg border border-slate-500 p-2";
type Draft = {mode:"keep" | ExpenseEdit["mode"]; price:string; paid:string; currency: Currency};

export function ExpenseEditor({ trip }: { trip: TripResponse }) {
  const decision = trip.decision!;
  const [budget,setBudget] = useState(String(trip.input.budget));
  const [rooms,setRooms] = useState(String(decision.party.rooms));
  const [edits,setEdits] = useState<Partial<Record<Category,Draft>>>({});
  const [confirmed,setConfirmed] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [preview,setPreview] = useState<typeof decision>();
  const route = decision.allocations.map(a=>a.name).join(" → ");
  function invalidate() { setPreview(undefined); setError(""); }
  function changes() {
    const changes:ExpenseEdit[]=[];
    for (const category of categories) {
      const d=edits[category];
      if (!d || d.mode==="keep") continue;
      if (d.mode==="total") {
        if (!d.price.trim() || !d.paid.trim()) throw Error("Missing amount");
        changes.push({category,mode:d.mode,price:Number(d.price),paid:Number(d.paid),currency:d.currency});
      } else changes.push({category,mode:d.mode});
    }
    return {budget:Number(budget),rooms:Number(rooms),confirm:confirmed,edits:changes};
  }
  function review() {
    try {
      const result=correctCosts({input:trip.input,decision},changes());
      setPreview(result.decision);
      note("expense_confirmation_started",{},undefined,attempt());
    } catch { setError("Check totals, rooms and amounts paid. Leave a cost unknown if you do not have a price."); }
  }
  async function save() {
    setBusy(true);
    try {
      const correction=changes();
      const res=await fetch("/api/trip/customize",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({tripId:trip.id,sequence:trip.rights?.sequence ?? 0,correction})});
      const data=await res.json();
      if (!res.ok || !data.id) { setError(data.error || "Could not confirm. Review costs again."); return; }
      if (data.id!==trip.id) {
        if (correction.edits.some(e=>e.mode==="total")) await note("expense_confirmed",{},undefined,data.id);
        await note("decision_corrected",{},data.id,data.id);
      }
      window.location.assign("/trips/"+data.id);
    } catch {setError("Save not confirmed. Your original is intact. Retry without changing the amounts.");}
    finally {setBusy(false);}
  }
  return <details id="edit-costs" className="scroll-mt-36 border-t pt-3" onChange={invalidate}>
    <summary className="cursor-pointer font-bold">Edit costs and budget · no credit</summary>
    <fieldset disabled={busy} className="mt-3 min-w-0 space-y-3">
      <p>{route} · {decision.party.travelers} travelers · {decision.days} days. Prices cover everyone and every stop. Missing expenses prevent a complete verdict.</p>
      <label className="block">Revised budget ({decision.currency})<input className={field} type="number" step="any" value={budget} onChange={e=>setBudget(e.target.value)} /></label>
      <label className="block">Rooms<input className={field} type="number" value={rooms} onChange={e=>setRooms(e.target.value)} /></label>
      {categories.map(category=>{
        const line=decision.lines.find(l=>l.category===category);
        const existing=trip.input.details?.costs?.find(c=>c.category===category);
        const draft:Draft=edits[category] ?? {mode:"keep",price:existing?.unit==="trip"?String(existing.price):"",
          paid:String(existing?.paid??0),currency:existing?.currency??decision.currency};
        const update=(values:Partial<Draft>)=>{invalidate(); setEdits({...edits,[category]:{...draft,...values}});};
        const locked=trip.input.details?.locked?.includes(category) || (category==="flights" && decision.scope==="land");
        return <div key={category} className="min-w-0 border-t pt-2">
          <label className="block">{labels[category]} · {line?.status??"outside current estimate"}
            {category==="intercity" && <span> · {route}</span>}
            <select className={field} disabled={locked} value={draft.mode} onChange={e=>update({mode:e.target.value as Draft["mode"]})}>
              <option value="keep">{locked?"Protected by current scope":"Keep existing"}</option>
              <option value="total">Enter group total</option><option value="unknown">Unknown</option>
              <option value="exclude">Exclude from budget</option>
            </select>
          </label>
          {draft.mode==="total" && <>
            <label className="block">{labels[category]} total including paid amounts
              <input type="number" min="0" step="any" className={field} value={draft.price} onChange={e=>update({price:e.target.value})}/></label>
            <label className="block">Currency
              <select className={field} value={draft.currency} onChange={e=>update({currency:e.target.value as Currency})}>
                {currencies.map(c=><option key={c}>{c}</option>)}</select></label>
            <label className="block">Already paid in {draft.currency} (0 if unpaid)
              <input type="number" min="0" step="any" className={field} value={draft.paid} onChange={e=>update({paid:e.target.value})}/></label>
          </>}
        </div>;
      })}
      <label className="block"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I confirm the party, dates or flexibility, rooms, currency, scope and costs above.</label>
      <button type="button" className="rounded-lg border p-2" onClick={review}>Preview costs</button>
      {preview && <div role="status" className="space-y-2">
        <p>{unlikely(preview)?"Unlikely to fit based on estimates":verdictLabel[preview.state]} · {totalLabel(preview)}</p>
        <p>{preview.uncertainty}</p>
        <button className="rounded-lg bg-slate-900 p-2 text-white disabled:opacity-60" type="button" disabled={!confirmed || busy} onClick={save}>Confirm costs and save revision</button>
      </div>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </details>;
}
