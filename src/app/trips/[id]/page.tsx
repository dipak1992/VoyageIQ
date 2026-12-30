"use client";
import {requestChange} from "@/experience/decision/insight";
import { note as observe } from "@/lib/measurement/browser";
import { estimateNotice } from "@/lib/estimate";

import { useEffect, useState, use } from "react";
import { TripHeader } from "@/experience/trip/trip-header";
import { TripNav,tripViews } from "@/experience/shell/trip-nav";
import { photoFor } from "@/experience/assets/photos";
import { dates, list, plural } from "@/experience/format";
import { Workspace, itineraryDays } from "@/components/trip/workspace";
import { NepalNotice } from "@/components/trip/nepal-notice";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import dynamic from "next/dynamic";

const Itinerary = dynamic(()=>import("@/experience/trip/itinerary").then(m=>m.Itinerary));
const Management = dynamic(()=>import("@/components/trip/management"));
const ItineraryTimeline = dynamic(()=>import("@/components/trip/itinerary-timeline").then(m=>m.ItineraryTimeline));
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import type { TripResponse } from "@/types/trip";

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {user}=useAuth();
  return <OwnedTrip key={id+":"+user?.id} id={id}/>;
}

function OwnedTrip({id}:{id:string}) {
  const query=useSearchParams();
  const view=tripViews.find(([key])=>key===query.get("view"))?.[0] ?? "overview";
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [trip, setTrip] = useState<TripResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState("");

  const [editor,showEditor]=useState(false);
  useEffect(()=>{
    const follow=()=>{
      const hash=location.hash;
      const tab=hash==="#compare"?"details":hash.startsWith("#day-")?"itinerary":/^#(compare|compare-stay|edit-costs|budget)$/.test(hash)?"budget":null;
      // This is a local view change. Replace search and fragment together so a
      // router redirect cannot append the incoming fragment a second time.
      if (tab && view!==tab) {
        const url = new URL(window.location.href);
        url.searchParams.set("view",tab);
        window.history.replaceState(null,"",url);
      }
    };
    const frame=requestAnimationFrame(follow);
    window.addEventListener("hashchange",follow);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener("hashchange",follow);};
  },[view]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(`/trips/${id}`)}`);
      return;
    }
    if (!user) return;

    async function fetchTrip() {
      try {
        const res = await fetch(`/api/trip/${id}`,{cache:"no-store"});
        if (!res.ok) {
          setError("Trip not found");
          return;
        }
        const data = await res.json();
        setTrip(data);
        if (data.role === "owner" && data.decision) observe("trip_reopened", {}, data.id, new Date().toISOString().slice(0,10));
      } catch {
        setError("Failed to load trip");
      } finally {
        setLoading(false);
      }
    }
    fetchTrip();
  }, [id, user, authLoading, router]);

  const primaryDestination = trip?.destinations[0];
  if (authLoading || loading) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-start st-wrap pt-8">
        <div role="status" className="w-full space-y-4"><span className="st-heading">Opening trip…</span><div className="h-24 rounded-2xl bg-surface"/><div className="aspect-[2/1] rounded-surface bg-line"/></div>
      </div>
    );
  }

  if (error || !trip || !primaryDestination) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center">
        <p className="text-lg text-slate-600">{error || "Trip not found"}</p>
        <Link href="/trips" className="mt-4 inline-block">
          Back to My Trips
        </Link>
      </div>
    );
  }

  const days=itineraryDays(trip);
  const owner=trip.role==="owner";
  const stops=trip.destinations.map(stop=>({name:stop.name,days:stop.daysAllocated,photo:photoFor(stop.name)}));
  const changeVersion = async (undo: boolean) => {
    try {
      const response = await (trip.insight?requestChange:fetch)("/api/trip/regenerate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, sequence: trip.rights?.sequence, undo, restore: !undo }),
      });
      const data = await response.json();
      if (!response.ok) return setActionMessage(data.error);
      if (undo && data.tripId) observe("adjustment_undone", {}, data.tripId, trip.id);
      if (data.tripId === trip.id) window.location.reload();
      else router.push(`/trips/${data.tripId}`);
    } catch {
      setActionMessage("Could not confirm this change. Reload to check the current version.");
    }
  };

  return (
    <div className="min-h-screen pb-10 [overflow-wrap:anywhere]">
      <TripHeader title={(trip.sample ? "Example · " : "")+list(stops.map(s=>s.name))}
        compact={view!=="overview"} stops={stops} origin={trip.input.departureCity}
        meta={[trip.input.departureDate ? dates(trip.input.departureDate,trip.input.days) : plural(trip.input.days,"day"),
          owner && trip.input.travelers ? plural(trip.input.travelers,"traveler") : ""].filter(Boolean).join(" · ")}/>
      <TripNav id={id} view={view}/>

      <div className="st-wrap space-y-5 py-5">
      {trip.rights && <div className="flex flex-wrap items-center gap-3 text-sm">
        <span>Version {trip.version}{trip.rights.included && " · Revisions included"}</span>
        {trip.rights.headId !== trip.id ? <>
          <Link className="underline" href={`/trips/${trip.rights.headId}`}>Open current version</Link>
          {!trip.insight && <Button variant="outline" onClick={() => changeVersion(false)}>Restore this version</Button>}
        </> : trip.rights.parentId && <Button variant="outline" onClick={() => changeVersion(true)}>Undo revision</Button>}

        {trip.rights.parentId && view==="details" && <Link className="underline" href={"/trips/"+trip.rights.parentId+"?view=details"}>Previous version</Link>}
      </div>}
      {actionMessage && <p role="alert">{actionMessage}</p>}
      {view==="itinerary" ? <>
        <NepalNotice trip={trip}/>
        {days.length>0 && trip.role !== "viewer" && (!owner || trip.rights?.headId===trip.id) &&
          <Button variant="outline" onClick={()=>showEditor(!editor)}>{editor?"Return to itinerary":"Edit stops and day notes"}</Button>}
        {!days.length ? <p>No itinerary yet. Open Overview to plan this trip.</p> : editor ? <div>
                <p className="my-2 text-sm">Changes affect everyone with access. Estimates are not recalculated.</p>
                {trip.destinations.map((stop, index) => (
                  <section key={stop.destinationSlug} className="my-4">
                    <h3 className="font-semibold">{stop.name}</h3>
                    <ItineraryTimeline days={stop.itinerary} tripId={trip.id} editable
                      onDaysChange={(itinerary,noteOnly) => setTrip(current => current && current.id === trip.id ? {
                        ...current, ...(noteOnly?{}:{decision:undefined,estimateState:"stale" as const}), destinations: current.destinations.map((dest, i) => i === index ? { ...dest, itinerary } : dest),
                      } : current)} />
                  </section>
                ))}
        </div> : <Itinerary days={days} currency={trip.decision?.currency ?? "USD"} readOnly onChange={async()=>"Choose Edit stops and day notes."}/>}
      </> : <>
        {trip.decision && owner ? <Workspace trip={trip} days={days} view={view}/> :
          <section className="rounded-surface border border-line bg-surface p-5">
            <h2 className="st-heading">{owner?"Estimate unavailable":"Shared itinerary"}</h2>
            <p>{owner?estimateNotice(trip):"Budget and traveler details are private."}</p>
            <Link className="font-semibold text-sea underline" href={"/trips/"+id+"?view=itinerary"}>View itinerary</Link>
          </section>}
        {view==="details" && !trip.insight && <Management trip={trip} setTrip={setTrip}/>}
      </>}
      </div>
    </div>
  );
}
