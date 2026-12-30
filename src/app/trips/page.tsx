"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { saveRequest } from "@/lib/measurement/browser";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import {Button} from "@/experience/ui/button";
import {moneyRange} from "@/experience/format";
function updated(value:string){
  return new Date(value).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
}
import Link from "next/link";
import { TripList } from "@/experience/trip/trip-list";
import type { TripSummaryView } from "@/experience/contracts";
import { photoFor } from "@/experience/assets/photos";
import { list,plural } from "@/experience/format";
import { ButtonLink } from "@/experience/ui/button";
import { ordinal } from "@/lib/decision/calendar";
import { TripsSkeleton } from "@/components/ui/page-skeleton";

interface SavedDestination extends Pick<TripSummaryView, "fit"|"verdict"|"unlikely"|"wide"|"travelers"|"startDate"|"next"|"incomplete"|"scope"> {
  updatedAt: string;
  current: boolean;
  sample?: boolean;
  days: number;
  stops: {name:string;days:number}[];
  compared?: NonNullable<TripSummaryView["fit"]>["total"];
  id: string;
  savedId: string;
  destinationSlug: string;
  shareId: string | null;
  isOwner: boolean;
  isPublic: boolean;
  savedSlug: string | null;
  savedAt: string;
  name: string;
  country: string;
  continent: string;
  imageUrl: string | null;
  daysAllocated: number;
  estimate: string;
  rank: number;
  input: {
    budget: number;
    currency: string;
    days: number;
    travelerType: string;
    season: string;
    departureCity: string;
  } | null;
}

type ViewMode = "grid" | "timeline";
type TripFilter = "all" | "saved" | "shared" | "published";
type SortMode = "recent" | "highestFit" | "longest" | "shortest";
function getTripStatus(dest: SavedDestination) {
  return dest.isPublic ? "Published" : dest.shareId ? "Shared" : "Planning";
}

function summary(t:SavedDestination, today:number):TripSummaryView {
  const stops = t.stops.map(s => ({...s,photo:photoFor(s.name)}));
  const places = stops.map(s=>s.name);
  const first = t.startDate && t.days ? ordinal(t.startDate) : undefined;
  const past = first !== undefined && first + t.days <= today;
  const remaining = t.scope === "remaining" && t.fit && t.compared;
  return {
    ...t, watchable:t.current && t.isOwner && !t.sample, title:(t.sample ? "Example · " : "")+list(places), places, photo:stops[0]?.photo, stops,
    updated:updated(t.updatedAt), state:past ? "past" : "saved",
    ongoing:!past && first !== undefined && first <= today,
    cost: remaining && t.fit ? (t.incomplete ? "Partly priced · " : "") + "Due " + moneyRange(remaining,t.fit.currency) : t.fit?.total ? (t.incomplete?"Partial · ":"")+moneyRange(t.fit.total,t.fit.currency) : t.estimate,
    fit: remaining && t.fit ? {...t.fit,total:remaining,paid:0} : t.fit,
  };
}

export default function TripsPage() {
  const { user } = useAuth();
  return <OwnedTrips key={user?.id ?? "guest"} />;
}

function OwnedTrips() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [drafts, setDrafts] = useState<{id:string;route:string;days:number;sample?:boolean;updatedAt:string;canDiscard:boolean}[]>([]);
  const [notice,message]=useState("");
  const [draftError,setDraftError] = useState(false);
  const [listError,setListError] = useState(false);
  const [destinations, setDestinations] = useState<SavedDestination[]>([]);
  const [fetching, setFetching] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TripFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const filteredDestinations = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = destinations.filter((dest) => {
      const matchesQuery =
        !q ||
        dest.name.toLowerCase().includes(q) ||
        dest.country.toLowerCase().includes(q) ||
        dest.continent.toLowerCase().includes(q) ||
        dest.input?.travelerType.toLowerCase().includes(q) ||
        dest.input?.season.toLowerCase().includes(q);

      const matchesFilter =
        filter === "all" ||
        (filter === "saved" && dest.current) ||
        (filter==="shared" && !!dest.shareId) ||
        (filter==="published" && dest.isPublic);
      return matchesQuery && matchesFilter;
    });
    return filtered.sort((a, b) => {
      if (sortMode === "longest") return b.daysAllocated - a.daysAllocated;
      if (sortMode === "shortest") return a.daysAllocated - b.daysAllocated;
      if (sortMode === "highestFit") return a.rank - b.rank;
      return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
    });
  }, [destinations, filter, query, sortMode]);

  const fetchTrips = useCallback(async () => {
    try {
      setDraftError(false);
      setListError(false);
      await Promise.all([
        fetch("/api/trip/list?drafts=1",{cache:"no-store"}).then(async res=>{
          if(!res.ok)throw Error();
          setDrafts(await res.json());
        }).catch(()=>setDraftError(true)),
        fetch("/api/trip/list",{cache:"no-store"}).then(async res=>{
          if(!res.ok)throw Error();
          setDestinations(await res.json());
        }).catch(()=>setListError(true)),
      ]);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/auth/login?redirect=/trips");
    }
    if (user) {
      fetchTrips();
    }
  }, [user, loading, router, fetchTrips]);

  // Group destinations by month/year for timeline view
  const groupedTrips = useMemo(() => {
    const sorted = [...filteredDestinations].sort(
      (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
    );
    const groups: Record<string, SavedDestination[]> = {};
    for (const dest of sorted) {
      const monthYear = new Date(dest.savedAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
      if (!groups[monthYear]) {
        groups[monthYear] = [];
      }
      groups[monthYear].push(dest);
    }
    return groups;
  }, [filteredDestinations]);

  const handleRemove = async (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setRemovingId(dest.savedId);
    try {
      const res = await fetch("/api/trip/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: dest.id, destinationSlug: dest.savedSlug, removeId:dest.savedId }),
      });
      if (res.ok) {
        setDestinations((prev) => prev.filter((d) => d.savedId !== dest.savedId));
      }
    } catch {
      message("Unable to update your saves. Try again.");
    } finally {
      setRemovingId(null);
    }
  };

  const handleShare = async (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (sharingId) return;
    setSharingId(dest.savedId);
    try {
      // Get or create share URL
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: dest.id }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const shareUrl = data.shareUrl;
      const shareText = `Check out this ${dest.daysAllocated}-day trip to ${dest.name}! 🌍`;

      if (navigator.share) {
        await navigator.share({
          title: `${dest.name} - SnapTrip`,
          text: shareText,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name === "AbortError") return;
    } finally {
      setSharingId(null);
    }
  };

  const handleDuplicate = async (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (duplicatingId) return;
    setDuplicatingId(dest.savedId);
    try {
      const res = await fetch("/api/trip/duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: dest.id }),
      });
      if (res.ok) fetchTrips();
    } finally {
      setDuplicatingId(null);
    }
  };

  if (loading || !user) {
    return <TripsSkeleton />;
  }

  const now = new Date();
  const today = ordinal([now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-"));
  const current = new Map<string,SavedDestination>();
  for (const t of destinations) {
    if ((t.current || !t.isOwner) && !current.has(t.id)) current.set(t.id,t);
  }
  const trips:TripSummaryView[] = [...current.values()].map(t=>summary(t,today));
  for (const d of drafts) trips.push({id:d.id,title:(d.sample ? "Example · " : "")+d.route, places:d.route.split(" → "), photo:photoFor(d.route),
    days:d.days,state:"draft",updated:updated(d.updatedAt),canDiscard:d.canDiscard});
  return (
    <div className="st-wrap py-8 [overflow-wrap:anywhere]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="st-display">My Trips</h1>
        <ButtonLink href="/plan/check" kind="secondary">Check a trip</ButtonLink>
      </div>
      {!fetching && <TripList trips={trips} loadError={draftError || listError} onRetry={fetchTrips}
        manageSaves={id=>{
          if(destinations.filter(t=>t.id===id).length<2)return false;
          setFilter("all");setQuery("");setViewMode("grid");
          const panel=document.querySelector<HTMLDetailsElement>("#manage-saves");
          if(!panel)return false;
          panel.open=true;
          requestAnimationFrame(()=>{
            const row=Array.from(panel.querySelectorAll<HTMLElement>("[data-save]")).find(el=>el.dataset.save===id);
            row?.focus();row?.scrollIntoView({block:"center"});
          });
          return true;
        }}
        onSaveDraft={async id=>{
          const res = await saveRequest(id,{tripId:id,keep:true});
          if (!res.ok) return "Try saving again.";
          await fetchTrips();
          return null;
        }}
        onDelete={async id=>{
          const saved = current.get(id);
          const res = saved ? await fetch("/api/trip/save", {
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({tripId:id,destinationSlug:saved.savedSlug,removeId:saved.savedId}),
          }) : await fetch("/api/trip/"+id+"?draft=1",{method:"DELETE"});
          if (!res.ok) return "We could not remove this item. Reload your list and try again.";
          await fetchTrips();
          return null;
        }}
      />}

      {!fetching && destinations.length>0 && <details id="manage-saves" className="mt-8 border-t border-line">
        <summary className="min-h-12 cursor-pointer py-4 font-semibold text-sea">Search and manage saves and versions</summary>
        <div className="grid gap-3 md:grid-cols-4">
          <input type="search" className="min-w-0 rounded-xl border p-3" aria-label="Search saved trips" placeholder="Search trips" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select className="rounded-xl border p-3" aria-label="Filter" value={filter} onChange={e=>setFilter(e.target.value as TripFilter)}>
            <option value="all">All saves</option><option value="saved">Current</option><option value="shared">Shared</option><option value="published">Published</option>
          </select>
          <select className="rounded-xl border p-3" aria-label="Sort" value={sortMode} onChange={e=>setSortMode(e.target.value as SortMode)}>
            <option value="recent">Most recent</option><option value="highestFit">Destination rank</option><option value="longest">Longest</option><option value="shortest">Shortest</option>
          </select>
          <Button kind="secondary" onClick={()=>setViewMode(viewMode==="grid"?"timeline":"grid")}>{viewMode==="grid"?"Show timeline":"Show list"}</Button>
        </div>
        <p role="status" className="py-3">{notice || plural(filteredDestinations.length,"save")}</p>
        {(viewMode==="grid"?[["",filteredDestinations] as const]:Object.entries(groupedTrips)).map(([month,items])=>
          <section key={month}>{month && <h2 className="st-heading">{month}</h2>}
            {items.map(t=><article data-save={t.id} tabIndex={-1} key={t.savedId} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4">
              <div><Link className="font-semibold text-sea underline" href={"/trips/"+t.id+"?view=details"}>{t.sample?"Example · ":""}{t.savedSlug?t.name:list(t.stops.map(s=>s.name))}</Link>{t.savedSlug && <p>{list(t.stops.map(s=>s.name))}</p>}
              <p className="st-small">{t.current || !t.isOwner?getTripStatus(t):"Earlier version"} · {updated(t.savedAt)}</p></div>
              <div className="flex flex-wrap gap-2">
                {t.isOwner && <>
                  <Button kind="secondary" size="sm" disabled={!!sharingId} onClick={e=>handleShare(t,e)}>Share</Button>
                  <Button kind="secondary" size="sm" disabled={!!duplicatingId} onClick={e=>handleDuplicate(t,e)}>Duplicate</Button>
                </>}
                <Button kind="text" size="sm" disabled={!!removingId} onClick={e=>{if(confirm("Remove this save from your list?"))void handleRemove(t,e);}}>Remove save</Button>
              </div>
            </article>)}
          </section>)}
      </details>}
    </div>
  );
}
