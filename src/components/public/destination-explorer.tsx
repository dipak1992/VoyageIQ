"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Filter, MapPin, Search, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type DestinationItem = {
  code: string;
  name: string;
  emoji: string;
  continent: string;
  imageUrl: string;
  tagline: string;
  description: string;
  budgetRange: string;
  bestTime: string;
  days: number;
};

function budgetBand(range: string) {
  const numbers = range.match(/\$?([\d,]+)/g)?.map((v) => Number(v.replace(/[$,]/g, ""))) ?? [];
  const min = Math.min(...numbers);
  if (min < 1200) return "budget";
  if (min < 1800) return "mid";
  return "premium";
}

function bestFor(item: DestinationItem) {
  const text = `${item.tagline} ${item.description}`.toLowerCase();
  if (/food|cuisine|meal|wine|tapas|ramen/.test(text)) return "Food";
  if (/beach|island|coast|sea/.test(text)) return "Couples";
  if (/temple|culture|museum|ancient|art/.test(text)) return "Culture";
  return "Adventure";
}

export function DestinationExplorer({ destinations }: { destinations: DestinationItem[] }) {
  const [query, setQuery] = useState("");
  const [continent, setContinent] = useState("");
  const [budget, setBudget] = useState("");
  const [persona, setPersona] = useState("");

  const continents = useMemo(() => Array.from(new Set(destinations.map((d) => d.continent))).sort(), [destinations]);
  const personas = ["Adventure", "Couples", "Culture", "Food"];

  const filtered = destinations.filter((item) => {
    const haystack = `${item.name} ${item.continent} ${item.tagline} ${item.description} ${item.bestTime}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (continent && item.continent !== continent) return false;
    if (budget && budgetBand(item.budgetRange) !== budget) return false;
    if (persona && bestFor(item) !== persona) return false;
    return true;
  });

  const hasFilters = query || continent || budget || persona;

  return (
    <div>
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search destination, season, food, culture..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
          {hasFilters && (
            <Button variant="ghost" onClick={() => { setQuery(""); setContinent(""); setBudget(""); setPersona(""); }}>
              <X className="mr-2 h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
            <Filter className="h-3.5 w-3.5" />
            Filters
          </span>
          {continents.map((value) => (
            <button key={value} onClick={() => setContinent(continent === value ? "" : value)} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${continent === value ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200"}`}>
              {value}
            </button>
          ))}
          {[
            ["budget", "Budget"],
            ["mid", "Mid-range"],
            ["premium", "Premium"],
          ].map(([value, label]) => (
            <button key={value} onClick={() => setBudget(budget === value ? "" : value)} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${budget === value ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-200"}`}>
              {label}
            </button>
          ))}
          {personas.map((value) => (
            <button key={value} onClick={() => setPersona(persona === value ? "" : value)} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${persona === value ? "border-violet-600 bg-violet-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-violet-200"}`}>
              Best for {value}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-blue-700" />
          <h2 className="text-2xl font-extrabold text-slate-950">No destination matched that exact filter</h2>
          <p className="mx-auto mt-2 max-w-md text-slate-500">SnapTrip supports 77+ countries, so you can still generate a custom match from your budget and dates.</p>
          <Link href="/inspire">
            <Button className="mt-5 bg-blue-600 hover:bg-blue-700">Find my best match</Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.code} className="group h-full overflow-hidden transition-all hover:-translate-y-1 hover:shadow-xl">
                <div className="relative h-48 overflow-hidden bg-slate-100">
                  <Image src={item.imageUrl} alt={item.name} fill className="object-cover transition-transform duration-500 group-hover:scale-110" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <Badge className="absolute left-3 top-3 bg-white/90 text-slate-700">Best for {bestFor(item)}</Badge>
                  <div className="absolute bottom-3 left-3 right-3">
                    <h2 className="text-xl font-bold text-white drop-shadow-lg">{item.emoji} {item.name}</h2>
                    <p className="flex items-center gap-1 text-sm text-white/80"><MapPin className="h-3 w-3" />{item.continent}</p>
                  </div>
                </div>
                <div className="p-4">
                  <p className="mb-1 text-sm font-bold text-violet-700">{item.tagline}</p>
                  <p className="line-clamp-2 text-sm text-slate-500">{item.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="text-xs">{item.budgetRange}</Badge>
                    <Badge variant="outline" className="text-xs">{item.days} day sample</Badge>
                  </div>
                  <div className="mt-4 flex flex-col gap-2">
                    <Link href={`/plan/${item.code.toLowerCase()}`}>
                      <Button className="w-full bg-blue-600 hover:bg-blue-700">
                        Plan this destination
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                    <Link href={`/destinations/${item.code.toLowerCase()}`} className="text-center text-xs font-semibold text-slate-500 hover:text-blue-700">
                      View sample itinerary
                    </Link>
                  </div>
                </div>
              </Card>
          ))}
        </div>
      )}
    </div>
  );
}
