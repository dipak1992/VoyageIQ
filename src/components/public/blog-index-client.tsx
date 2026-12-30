"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, Clock, Search, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BlogPost } from "@/lib/blog/posts";
import { PublicConversionStrip } from "./public-conversion";

function destinationFromTitle(title: string) {
  const match = title.match(/\b(Japan|Thailand|Bali|Portugal|Italy|France|Spain|Greece|Mexico)\b/i);
  return match?.[1].toLowerCase() === "bali" ? "Indonesia" : match?.[1] ?? null;
}

export function BlogIndexClient({ posts }: { posts: BlogPost[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");

  const categories = useMemo(() => Array.from(new Set(posts.map((post) => post.category))).sort(), [posts]);
  const filtered = posts.filter((post) => {
    const haystack = `${post.title} ${post.description} ${post.category}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (category && post.category !== category) return false;
    return true;
  });
  const featured = filtered[0];
  const rest = filtered.slice(1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
            <input
              aria-label="Search travel guides"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides, destinations, budgets, Nepal..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
          {(query || category) && (
            <Button variant="ghost" onClick={() => { setQuery(""); setCategory(""); }}>
              <X className="mr-2 h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((value) => (
            <button
              key={value}
              onClick={() => setCategory(category === value ? "" : value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                category === value ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-10">
        <PublicConversionStrip
          title="Want the itinerary version of a guide?"
          description="Pick a destination from any article and SnapTrip turns it into a realistic trip check with cost estimates, risks, and next steps."
          primaryHref="/snap-trip"
          primaryLabel="Start from a photo"
          secondaryHref="/inspire"
          secondaryLabel="Find my best trip"
          variant="blue"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <BookOpen className="mx-auto mb-3 h-8 w-8 text-blue-700" />
          <h2 className="text-2xl font-extrabold text-slate-950">No posts matched that search</h2>
          <p className="mx-auto mt-2 max-w-md text-slate-500">Try a destination, budget, Nepal, solo travel, or AI planning.</p>
        </div>
      ) : (
        <>
          {featured && (
            <Link href={`/blog/${featured.slug}`} className="mb-12 block">
              <Card className="group overflow-hidden transition-all hover:shadow-xl">
                <div className="grid md:grid-cols-2">
                  <div className="relative h-64 overflow-hidden bg-slate-100 md:h-auto">
                    <Image src={featured.imageUrl} alt={featured.title} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 768px) 100vw, 50vw" priority />
                  </div>
                  <div className="flex flex-col justify-center p-6 md:p-10">
                    <Badge variant="secondary" className="mb-3 w-fit">{featured.category}</Badge>
                    <h2 className="text-2xl font-bold text-slate-900 transition-colors group-hover:text-blue-600 md:text-3xl">{featured.title}</h2>
                    <p className="mt-3 leading-relaxed text-slate-500">{featured.description}</p>
                    <div className="mt-4 flex items-center gap-4 text-sm text-slate-600">
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{featured.readTime}</span>
                      <span>{new Date(featured.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
                    </div>
                    {destinationFromTitle(featured.title) && (
                      <p className="mt-4 text-sm font-bold text-blue-700">Plan this destination after reading</p>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          )}

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((post) => {
              const destination = destinationFromTitle(post.title);
              const nepal = /\bNepal\b/i.test(post.title);
              return (
                <article key={post.slug} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
                  <Link href={`/blog/${post.slug}`}>
                    <div className="relative h-48 overflow-hidden bg-slate-100">
                      <Image src={post.imageUrl} alt={post.title} fill className="object-cover transition-transform duration-300 hover:scale-105" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                      <Badge className="absolute left-3 top-3 bg-white/90 text-xs text-slate-700 backdrop-blur-sm">{post.category}</Badge>
                    </div>
                    <div className="p-5">
                      <h3 className="line-clamp-2 text-lg font-bold text-slate-900 transition-colors hover:text-blue-600">{post.title}</h3>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-500">{post.description}</p>
                      <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{post.readTime}</span>
                        <span>{new Date(post.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                      </div>
                    </div>
                  </Link>
                  <div className="border-t border-slate-100 px-5 py-3">
                    <Link href={nepal ? "/nepal" : destination ? `/plan/${destination.toLowerCase()}` : "/inspire"} className="inline-flex items-center text-sm font-bold text-blue-700 hover:text-blue-800">
                      <Sparkles className="mr-1.5 h-4 w-4" />
                      {nepal ? "Explore Nepal routes" : destination ? `Plan ${destination}` : "Turn into a trip"}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
