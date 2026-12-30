"use client";
import { note as observe } from "@/lib/measurement/browser";
import { TripAccess } from "@/components/trip/trip-access";

import {useEffect,useState,type ReactNode,type Dispatch,type SetStateAction} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {
  Utensils,
  ClipboardCheck,
  CopyPlus,
  Download,
  FileText,
  CloudSun,
  Hotel,
  Luggage,
  Loader2,
  Plane,
  Send,
  Share2,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SmartRewriteType, TripResponse } from "@/types/trip";

export default function Management({trip,setTrip}:{trip:TripResponse;setTrip:Dispatch<SetStateAction<TripResponse|null>>}){
  const id=trip.id,owner=trip.role==="owner",primaryDestination=trip.destinations[0];
  const router=useRouter();
  const [sharing, setSharing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [rewriting, setRewriting] = useState<SmartRewriteType | null>(null);
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<Array<{ id: string; content: string; createdAt: string }>>([]);
  const [actionMessage, setActionMessage] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  useEffect(()=>{
    fetch(`/api/trip/notes?tripId=${id}`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (Array.isArray(data?.notes)) setNotes(data.notes);
      })
      .catch(() => {});
  }, [id]);
  const readinessItems = [
    { icon: Plane, label: "Flights" },
    { icon: Hotel, label: "Stay" },
    { icon: ShieldCheck, label: "Visa" },
    { icon: Luggage, label: "Packing" },
    { icon: ClipboardCheck, label: "Bookings" },
  ];

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id }),
      });
      if (!res.ok) return setActionMessage("Sharing unavailable. Try again.");
      const data = await res.json();
      if (data.created) observe("share_created", {}, trip.id);
      const shareUrl = data.shareUrl;
      setTrip({ ...trip, shared: true });
      if (navigator.share) {
        await navigator.share({
          title: `SnapTrip: ${primaryDestination.name}`,
          text: `Check out this ${trip.input.days}-day trip plan.`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setActionMessage("Read-only link copied.");
      }
    } catch {
      setActionMessage("Link could not be shared. You can retry or revoke it.");
    } finally {
      setSharing(false);
    }
  };

  const handleDuplicate = async () => {
    if (duplicating) return;
    setDuplicating(true);
    try {
      const res = await fetch("/api/trip/duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id }),
      });
      const data = await res.json().catch(() => null);
      if (data?.tripId) router.push(`/trips/${data.tripId}`);
    } finally {
      setDuplicating(false);
    }
  };

  const handleSmartRewrite = async (rewriteType: SmartRewriteType) => {

    if (rewriting) return;
    if (trip.rights?.creditRequired && !window.confirm("Use one trip credit for this change? Future revisions of this trip are included.")) return;
    setRewriting(rewriteType);
    try {
      const res = await fetch("/api/trip/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: trip.id,
          sequence: trip.rights?.sequence,
          confirmCredit: !!trip.rights?.creditRequired,
          rewriteType,
          feedback: rewriteType,
          adjustments: {},
        }),
      });
      if (res.status === 403 || res.status === 401) {
        setActionMessage("Check your session and trip access before trying again.");
        return;
      }
      const data = await res.json();
      if (res.ok) router.push(`/trips/${data.id}`);
      else setActionMessage(data.error || "Unable to update this plan. Try again.");
    } catch {
      setActionMessage("Unable to update this plan. Try again.");
    } finally {
      setRewriting(null);
    }
  };

  const handleAddNote = async () => {
    if (!note.trim() || savingNote) return;
    setSavingNote(true);
    try {
      const res = await fetch("/api/trip/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, content: note.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.note) {
        setNotes((prev) => [data.note, ...prev]);
        setNote("");
      } else setActionMessage("Note not saved. Retry.");
    } catch {setActionMessage("Note not saved. Retry.");
    } finally {
      setSavingNote(false);
    }
  };

  useEffect(()=>{
    if(!note.trim()) return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true;};
    const guard=(e:MouseEvent)=>{
      if(e.target instanceof Element && e.target.closest("a") && !window.confirm("Leave without saving this note?")){
        e.preventDefault(); e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload",warn);
    document.addEventListener("click",guard,true);
    return ()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("click",guard,true);};
  },[note]);
  useEffect(()=>{
    function showStops(){
      if(location.hash!=="#compare")return;
      const panel=document.querySelector<HTMLDetailsElement>("#stop-guidance");
      if(panel){panel.open=true;panel.querySelector("summary")?.focus();panel.scrollIntoView({block:"center"});}
    }
    showStops();window.addEventListener("hashchange",showStops);
    return ()=>window.removeEventListener("hashchange",showStops);
  },[]);
  return <div data-trip-management="" className="min-w-0 space-y-5 [overflow-wrap:anywhere] [&_button]:h-auto [&_button]:min-h-11 [&_button]:min-w-0 [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:py-2">
    {owner && <>
    <details id="stop-guidance" className="rounded-surface border border-line bg-surface p-4">
      <summary className="min-h-11 cursor-pointer font-semibold">Stops and travel considerations</summary>
      {trip.destinations.map(stop=><article className="space-y-2 border-t border-line py-3" key={stop.destinationSlug}>
        <h3 className="font-semibold">{stop.name} · {stop.daysAllocated} {stop.daysAllocated===1?"day":"days"}</h3>
        <p>{stop.decisionSignals?.travelEaseLabel} · Planning season · {trip.input.season}</p>
        {stop.decisionSignals?.bestFor?.length>0 && <p>Suited to {stop.decisionSignals.bestFor.join(", ")}</p>}
        {stop.decisionSignals?.watchOutFor?.length>0 && <p>Check {stop.decisionSignals.watchOutFor.join(", ")}</p>}
        {stop.decisionSignals?.betterIf?.length>0 && <p>{stop.decisionSignals.betterIf.join(", ")}</p>}
      </article>)}
    </details>
    <h2 className="st-heading">Manage trip</h2>
    <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleDuplicate} disabled={duplicating}>
            {duplicating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CopyPlus className="mr-2 h-4 w-4" />}
            Duplicate
          </Button>
          <Button variant="outline" size="sm" onClick={handleShare} disabled={sharing}>
            {sharing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
            Share itinerary link
          </Button>
          {trip.shared && <Button variant="outline" size="sm" onClick={async () => {
            const res = await fetch("/api/trip/publish", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ tripId: trip.id, isPublic: false }),
            }).catch(() => null);
            if (res?.ok) setTrip({ ...trip, shared: false });
            setActionMessage(res?.ok ? "Link revoked and listing removed." : "Could not revoke link. Retry.");
          }}>Revoke link</Button>}
          <Button variant="outline" size="sm" onClick={async () => (await import("@/lib/pdf")).downloadTripPDF(trip)}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      {trip.role === "owner" && <TripAccess key={trip.id} tripId={trip.id} />}
      {trip.role === "owner" && <p className="text-sm">Anyone with a link can see stops, themes, activity titles and times. The cost breakdown stays private. Check these for private details before sharing.</p>}

    </>}
    <p role="status">{actionMessage}</p>
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <SidePanel title="Trip notes" icon={FileText}>
            <div className="space-y-3">
              <textarea
                disabled={trip.role === "viewer"}
                aria-label="Trip notes"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add reminders, booking links, or ideas..."
                className="min-h-24 w-full resize-none rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-sea focus:ring-2 focus:ring-sea"
              />
              <Button onClick={handleAddNote} disabled={trip.role === "viewer" || savingNote || !note.trim()} className="w-full">
                {savingNote ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Save note
              </Button>
              <div className="space-y-2">
                {notes.length === 0 ? (
                  <p className="rounded-xl bg-paper p-3 text-sm leading-relaxed text-ink-2">
                    Notes appear here for reservations, reminders, and decisions.
                  </p>
                ) : notes.map((n) => (
                  <div key={n.id} className="rounded-xl border border-line p-3">
                    <p className="text-sm leading-relaxed text-slate-700">{n.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </SidePanel>

    {owner && <>
          <SidePanel title="Check before departure" icon={ClipboardCheck}>
            <div className="space-y-2">
              {readinessItems.map(({ icon: Icon, label }) => (
                <div key={label} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Icon className="h-4 w-4 text-slate-400" />
                    {label}
                  </span>
                  <span className="text-xs font-medium text-ink-2">Verify</span>
                </div>
              ))}
            </div>
          </SidePanel>

    </>}
    </div>
    {owner && trip.destinations.some(s=>s.itinerary.length>0) && <>
      {trip.rights?.canModify && <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer font-semibold">Regenerate this itinerary</summary>
        <p>{trip.rights.creditRequired?"Confirm one trip credit before generating.":trip.rights.included?"Revisions included with this trip.":"Revisions included while membership is active."} A new version keeps this one available.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(primaryDestination.smartRewriteActions??[]).filter(a=>a.type!=="make_cheaper").map((action) => (
                <Button
                  key={action.type}
                  variant={action.isPremium ? "outline" : "default"}
                  size="sm"
                  className="h-auto w-full whitespace-normal py-2"
                  onClick={() => handleSmartRewrite(action.type)}
                  disabled={!owner || !!rewriting || (!!trip.rights && trip.rights.headId!==trip.id)}
                >
                  {rewriting === action.type ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                  {action.label}
                </Button>
              ))}
            </div>

      </details>}
      <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer font-semibold">Travel tips, stays and food</summary>
        <div className="grid items-start gap-4 py-4 md:grid-cols-2">
        {primaryDestination.decisionSignals && <>
          <SidePanel title="Estimated logistics" icon={Plane}>
            <div className="grid grid-cols-2 gap-2 text-center">
              {[
                ["Airport", primaryDestination.decisionSignals.airportTransferLabel, "Transfer"],
                ["Visa", primaryDestination.decisionSignals.visaComplexity, "Complexity"],
                ["Stress", primaryDestination.decisionSignals.stressLevel, "Trip load"],
              ].map(([label, value, sub]) => (
                <div key={label} className="rounded-xl bg-paper p-3">
                  <p className="font-extrabold capitalize text-ink">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-2">{label}</p>
                  <p className="mt-1 text-[11px] text-ink-2">{sub}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {[
                { icon: Plane, text: primaryDestination.decisionSignals.airportTransferLabel === "Simple landing" ? "Arrival should be straightforward, but save your transfer plan anyway." : "Pre-plan your airport transfer before landing." },
                { icon: ShieldCheck, text: primaryDestination.decisionSignals.visaSummary },
                { icon: CloudSun, text: primaryDestination.decisionSignals.stressFreeSummary },
                { icon: Users, text: primaryDestination.decisionSignals.familyRealitySummary },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex gap-2 rounded-xl border border-line p-3 text-sm leading-relaxed text-ink-2">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-sea" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </SidePanel>

        </>}
          <SidePanel title="Where to stay" icon={Hotel}>
            <div className="space-y-3">
              <p className="text-sm">{primaryDestination.accommodations.length ? "Unverified suggestions. Check details directly." : "No verified stay options available."}</p>
              {primaryDestination.accommodations.slice(0, 3).map((stay) => (
                <div key={stay.name} className="rounded-2xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-ink">{stay.name}</h3>
                      <p className="mt-1 text-sm capitalize text-ink-2">{stay.type}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{stay.whyRecommended}</p>
                </div>
              ))}
            </div>
          </SidePanel>

          <SidePanel title="Food picks" icon={Utensils}>
            <div className="space-y-3">
              <p className="text-sm">{primaryDestination.restaurants.length ? "Unverified suggestions. Check details directly." : "No verified dining options available."}</p>
              {primaryDestination.restaurants.slice(0, 3).map((restaurant) => (
                <div key={`${restaurant.name}-${restaurant.meal}`} className="rounded-2xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-ink">{restaurant.name}</h3>
                      <p className="mt-1 text-sm capitalize text-ink-2">{restaurant.meal} · {restaurant.cuisine}</p>
                    </div>
                    <p className="font-bold text-emerald-700">{"$".repeat(restaurant.priceLevel)}</p>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{restaurant.whyRecommended}</p>
                </div>
              ))}
            </div>
          </SidePanel>
              <div>
                <h3 className="font-extrabold text-ink">Ask Maya</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">
                  Maya only sees your chat. Add relevant trip details to your question.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    "Which costs should I double-check?",
                    "Can I do this with kids?",
                    "What could go wrong?",
                    "What should I book first?",
                    "Make Day 3 less packed",
                    "Do I need permits?",
                  ].map((prompt) => (
                    <Link
                      key={prompt}
                      href={`/chat?prompt=${encodeURIComponent(prompt)}`}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-sea-deep ring-1 ring-violet-100"
                    >
                      {prompt}
                    </Link>
                  ))}
                </div>

          </div>
        </div>
      </details>
    </>}
  </div>;
}
function SidePanel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-surface border border-line bg-surface p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sunk text-sea">
          <Icon className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
      </div>
      {children}
    </section>
  );
}
