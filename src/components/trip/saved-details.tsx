"use client";

import CurrentVersion from "./current-version";
import { useState } from "react";
import { fromTripInput, toTripInput } from "@/experience/adapters/trip-input";
import { PartyPicker } from "@/experience/check/party-picker";
import { Dialog, DialogCancel } from "@/experience/ui/dialog";
import { Button } from "@/experience/ui/button";
import { TextField } from "@/experience/ui/field";
import { afterSheets } from "@/experience/ui/sheet-history";
import type { TripResponse } from "@/types/trip";

export function SavedDetails({trip, onClose}:{trip:TripResponse; onClose:()=>void}) {
  const [initial] = useState(()=>({...fromTripInput(trip.input),places:trip.destinations.map(d=>d.name)}));
  const [draft,setDraft] = useState(initial);
  const [confirmed,confirm] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const dirty = JSON.stringify(draft)!==JSON.stringify(initial);
  const update = (next:typeof draft) => {setDraft(next); confirm(false);setError("");};
  const save = async () => {
    if (!confirmed || !dirty || busy) return;
    if (!draft.origin.trim() || draft.party.childAges.includes(null) || (trip.decision?.nights && !draft.party.rooms)) {
      setError("Enter your departure city, every child’s age and room count."); return;
    }
    setBusy(true);
    try {
      const {departureCity,travelers,kids,kidAges,details} = toTripInput(draft,trip.input);
      const detailEdit = {departureCity,travelers,kids,kidAges,confirm:true,
        details:{adults:details?.adults,infants:details?.infants,rooms:details?.rooms,destinations:draft.places}};
      const res = await fetch("/api/trip/customize",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({tripId:trip.id,sequence:trip.rights?.sequence,detailEdit})});
      const result = await res.json();
      if (!res.ok || !result.id) return setError(result.error || "Open the current version and try again.");
      onClose();
      afterSheets(()=>window.location.assign("/trips/"+result.id));
    } catch {
      setError("Save not confirmed. Retry these same details or check My Trips.");
    } finally {setBusy(false);}
  };
  return <Dialog title="Edit trip details" onClose={()=>{if(!busy) onClose();}} dirty={dirty && !busy}
    footer={<><Button onClick={save} disabled={!dirty || !confirmed} busy={busy?"Saving":undefined}>Save revision</Button>
      <DialogCancel disabled={busy}/></>}>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <p>Recalculate this trip without a credit. Dates, protected arrangements, currency and earlier versions stay intact.</p>
      <TextField label="Leaving from" value={draft.origin} maxLength={120} data-autofocus=""
        onChange={e=>update({...draft,origin:e.target.value})}/>
      <PartyPicker value={draft.party} nights={trip.decision?.nights} showErrors={!!error}
        onValue={party=>update({...draft,party})}/>
      <h3 className="font-semibold">Stops in travel order</h3>
      <ol>{draft.places.map((place,i)=><li key={place} className="flex flex-wrap items-center justify-between">
        {i+1}. {place}
        {i>0 && <Button kind="text" size="sm" aria-label={"Move "+place+" earlier"} onClick={()=>{
          const places = [...draft.places];
          [places[i-1],places[i]] = [places[i],places[i-1]];
          update({...draft,places});
        }}>Move earlier</Button>}
      </li>)}</ol>
      <p>Each stop keeps its activities and day count. To add or replace places, check a new trip.</p>
      <label className="block"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> I confirm the party and route. My entered costs still apply, including paid amounts.</label>
      {error && <p role="alert" className="text-over">{error} <CurrentVersion id={trip.id}/></p>}
    </fieldset>
  </Dialog>;
}
