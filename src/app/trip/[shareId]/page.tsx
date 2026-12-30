"use client";
import { note } from "@/lib/measurement/browser";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { RouteNotice } from "@/components/trip/nepal-notice";

interface SharedPlan {
  input: { days: number };
  destinations: {
    rank: number;
    destination: { name: string; country: string };
    nepalWarnings?: string[];
    daysAllocated: number;
    estimatedTotalReal: null;
    itineraryDays: {
      dayNumber: number;
      theme: string;
      items: { title: string; timeSlot: string; estimatedCost: null }[];
    }[];
  }[];
}

export default function SharedTripPage({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = use(params);
  return <Itinerary key={shareId} token={shareId} />;
}

function Itinerary({ token }: { token: string }) {
  const [trip, setTrip] = useState<SharedPlan | null>();
  useEffect(() => {
    let current = true;
    fetch("/api/trip/share?shareId=" + encodeURIComponent(token), { cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (current) { setTrip(data); if (data?.destinations) note("shared_trip_opened"); } })
      .catch(() => { if (current) setTrip(null); });
    return () => { current = false; };
  }, [token]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <p className="snap-eyebrow">Shared via SnapTrip</p>
      {!trip ? (
        <h1 role="status">{trip === null ? "This link is unavailable. Check your connection or ask the owner for a new link." : "Loading itinerary…"}</h1>
      ) : (
        <>
          <h1 className="text-3xl font-bold">{trip.input.days} days · {trip.destinations.map(d => d.destination.name).join(" → ")}</h1>
          <p>Read-only itinerary. Activities and times are suggestions. Costs are private. Verify details before booking.</p>
          {trip.destinations.map(d => (
            <Card key={d.rank}>
              <CardContent className="space-y-5 p-5">
                <h2 className="text-xl font-bold">{d.destination.name}, {d.destination.country}</h2>
                <RouteNotice warnings={d.nepalWarnings} />
                <p>{d.daysAllocated} days · Verify costs separately</p>
                {d.itineraryDays.map(day => (
                  <section key={day.dayNumber} className="space-y-2 rounded-xl bg-slate-50 p-4">
                    <h3 className="font-semibold">Day {day.dayNumber} · {day.theme}</h3>
                    {day.items.map((item, i) => (
                      <div key={i} className="flex flex-wrap justify-between gap-2 text-sm">
                        <span>{item.timeSlot} · {item.title}</span>
                      </div>
                    ))}
                  </section>
                ))}
              </CardContent>
            </Card>
          ))}
          <Link className="inline-block font-bold text-blue-700" href={trip.destinations.some(d => d.nepalWarnings)
            ? "/plan/np" : `/plan/${encodeURIComponent(trip.destinations[0]?.destination.country || "surprise")}`}>Plan your own trip →</Link>
        </>
      )}
    </div>
  );
}
