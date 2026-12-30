"use client";
import {GuideCheck} from "@/components/check/guide-check";
import Link from "next/link";
import { useDeferredValue, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Search } from "lucide-react";
import type { PlaceKey } from "../contracts";
import { plural } from "../format";
import { Button } from "../ui/button";
import { Segmented } from "../ui/choice";
import { focusSoon } from "../ui/focus";
import { PlacePhoto } from "../ui/place-photo";

export interface DestinationCardView {
  code: string;
  name: string;
  region: string;
  /** "March to May". A planning fact, in place of a slogan. */
  bestTime?: string;
  photo?: PlaceKey;
  guide: boolean;
  searchTerms?: string;
}
const still = () => () => {};
const searched = () => new URLSearchParams(window.location.search).get("q") ?? "";
/** Guides carry this page, so it is useful with zero community trips. Every country stays reachable. */
export function Explore({
  places,
  questions = [],
}: {
  places: DestinationCardView[];
  /** Real planning questions, each answered in a guide. */
  questions?: { question: string; place: string; href: string }[];
}) {
  // The search is kept in the address, so Back from a guide returns to the same list.
  const before = useSyncExternalStore(still, searched, () => ""),
    [typed, setTyped] = useState<string>(),
    q = typed ?? before,
    setQ = (v: string) => {
      setTyped(v);
      window.history.replaceState(window.history.state, "", v.trim() ? `?q=${encodeURIComponent(v.trim())}` : window.location.pathname);
    };
  // On a slow connection someone can type before the page is ready. Pick that up, or it would be shown but never used.
  const field = useRef<HTMLInputElement>(null),
    keepEarly = useEffectEvent(() => {
      const early = field.current?.value;
      if (early && early !== q) setQ(early);
    });
  useEffect(() => keepEarly(), []);
  const [region, setRegion] = useState("All"),
    query = useDeferredValue(q.trim().toLowerCase());
  const [all, setAll] = useState(false);
  const match = places.filter(
    p =>
      (region === "All" || p.region === region || (region === "Americas" && /America/.test(p.region))) &&
      (!query || p.name.toLowerCase().includes(query) || p.region.toLowerCase().includes(query) || p.searchTerms?.toLowerCase().includes(query)),
  );
  // A guide without a photo is a plain link, so a placeholder never sits among real photos.
  const guides = match.filter(p => p.guide && p.photo),
    plain = match.filter(p => p.guide && !p.photo),
    others = match.filter(p => !p.guide),
    show = all || query ? others : others.slice(0, 18),
    browsing = !query && region === "All";
  return (
    <div>
      <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,20rem)_minmax(0,40rem)] xl:items-center xl:justify-between">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-ink-3" />
          <label className="sr-only" htmlFor="find">
            Find a country
          </label>
          <input
            ref={field}
            id="find"
            type="search"
            className="st-field pl-11!"
            placeholder="Find a country"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
        <Segmented
          hideLabel
          label="Region"
          className="[&_label:focus-within]:outline-3 [&_label:focus-within]:outline-offset-1 [&_label:focus-within]:outline-sea"
          value={region}
          onValue={setRegion}
          options={["All", "Europe", "Asia", "Americas", "Africa", "Oceania"].map(v => ({ value: v, label: v }))}
        />
      </div>
      <p aria-live="polite" className="sr-only">
        {plural(match.length, "place")}
      </p>
      {guides.length + plain.length > 0 && (
        <section aria-labelledby="guides" className="mt-10">
          <h2 id="guides" className="st-title">
            Travel guides
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
            {guides.map((p, i) => (
              <li key={p.code} className={i === 0 && (browsing || guides.length===1) ? "col-span-2 lg:row-span-2" : ""}>
                <Link prefetch={false} href={`/destinations/${p.code.toLowerCase()}`} className="group block">
                  <PlacePhoto
                    photo={p.photo}
                    name={p.name}
                    decorative
                    eager={i===0}
                    sizes={i === 0 && (browsing || guides.length===1) ? "(min-width:1024px) 580px, 100vw" : "(min-width:1024px) 280px, 50vw"}
                    className={`rounded-surface ${i === 0 && (browsing || guides.length===1) ? "aspect-[16/11] rounded-bl-[4rem] lg:rounded-bl-[7rem] lg:aspect-[5/4]" : "aspect-[4/3]"}`}
                  />
                  <h3
                    className={`mt-2.5 font-semibold leading-tight ${i === 0 && (browsing || guides.length===1) ? "st-heading" : "text-lg"} group-hover:text-sea group-hover:underline`}
                  >
                    {p.name}
                  </h3>
                  {p.bestTime && <p className="st-small mt-0.5 text-ink-2">{p.bestTime}</p>}
                </Link>
                {p.searchTerms && (
                  <Link prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-sea hover:underline" href={`/plan/${p.code.toLowerCase()}`}>
                    Plan a trip to {p.name}
                  </Link>
                )}
                {guides.length===1 && <div className="mt-3"><GuideCheck country={p.name} label={"Check my "+p.name+" budget"}/></div>}
              </li>
            ))}
          </ul>
          {plain.length > 0 && (
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {plain.map(p => (
                <li key={p.code} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <Link prefetch={false} href={`/destinations/${p.code.toLowerCase()}`}
                    className="inline-flex min-h-11 items-center font-semibold text-sea underline underline-offset-4">
                    {p.name}
                  </Link>
                  {p.searchTerms && <Link prefetch={false} className="font-semibold text-sea hover:underline" href={`/plan/${p.code.toLowerCase()}`}>Plan a trip to {p.name}</Link>}
                  {match.length===1 && <GuideCheck country={p.name} label={"Check my "+p.name+" budget"} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {browsing && questions.length > 0 && (
        <section aria-labelledby="asked" className="mt-14">
          <h2 id="asked" className="st-title">
            Not sure yet? Start with a question
          </h2>
          <ul className="mt-4 grid gap-x-10 border-t border-line md:grid-cols-2">
            {questions.map(q => (
              <li key={q.href} className="border-b border-line">
                <Link prefetch={false} href={q.href} className="group flex min-h-16 items-center justify-between gap-4 py-3">
                  <span>
                    <span className="block text-lg font-semibold leading-snug group-hover:text-sea group-hover:underline">
                      {q.question}
                    </span>
                    <span className="st-small text-ink-2">{q.place}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-5 shrink-0 text-sea" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section aria-labelledby="more-places" className="mt-14">
          <h2 id="more-places" className="st-title">
            More places to plan
          </h2>
          <p className="mt-1 text-ink-2">No guide yet, but you can still plan a trip.</p>
          <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {show.map(p => (
              <li key={p.code} className="border-b border-line">
                <Link
                  data-place=""
                  href={`/plan/${p.code.toLowerCase()}`}
                  className="flex min-h-12 items-center justify-between gap-3 font-medium hover:text-sea"
                >
                  <span>{p.name}</span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
          {show.length < others.length && (
            <Button
              kind="secondary"
              className="mt-6"
              onClick={() => {
                const next = show.length;
                setAll(true);
                focusSoon(() => document.querySelectorAll<HTMLElement>("[data-place]")[next]);
              }}
            >
              Show all {others.length} places
            </Button>
          )}
        </section>
      )}
      {!match.length && (
        <div className="py-12">
          <h2 className="st-title">No match for “{q}”</h2>
          <p className="mt-2 text-ink-2">Check the spelling, or search for a country instead of a city.</p>
          <Button
            kind="secondary"
            className="mt-5"
            onClick={() => {
              setQ("");
              setRegion("All");
              field.current?.focus();
            }}
          >
            Clear search
          </Button>
        </div>
      )}
    </div>
  );
}
