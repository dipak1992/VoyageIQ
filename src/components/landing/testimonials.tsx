"use client";

import { Star } from "lucide-react";

const TESTIMONIALS = [
  {
    name: "Sarah K.",
    handle: "@sarahktravels",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&q=80&auto=format&fit=crop&crop=face",
    rating: 5,
    text: "I dropped a screenshot from TikTok of a rice terrace in Bali and got a full 10-day itinerary with budget breakdown in under 15 seconds. I've been planning trips for years and nothing has come close to this.",
    trip: "10 days · Bali, Indonesia",
    badge: "Verified trip",
  },
  {
    name: "Marcus T.",
    handle: "@marcusexplores",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&q=80&auto=format&fit=crop&crop=face",
    rating: 5,
    text: "Used it for a solo Japan trip. The day-by-day plan was so detailed — actual restaurant names, train lines, even which temple to visit first to beat the crowds. Saved me probably 10 hours of research.",
    trip: "14 days · Japan",
    badge: "Solo traveler",
  },
  {
    name: "Priya M.",
    handle: "@priyagoesplaces",
    avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&q=80&auto=format&fit=crop&crop=face",
    rating: 5,
    text: "My husband and I used SnapTrip to plan our honeymoon in Santorini. The budget breakdown was spot-on — we came in $200 under what it estimated. The hotel picks were perfect. Highly recommend.",
    trip: "7 days · Santorini, Greece",
    badge: "Honeymoon trip",
  },
];

function StarRating({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
      ))}
    </div>
  );
}

export function Testimonials() {
  return (
    <section className="py-20 bg-white border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-700 mb-4">
            ★ Real traveler reviews
          </div>
          <h2 className="text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            Travelers love it
          </h2>
          <p className="mt-3 text-base text-slate-500 max-w-xl mx-auto">
            Over 2,400 trips planned. Here&apos;s what real users say.
          </p>
          {/* Aggregate rating */}
          <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3">
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map(s => (
                <Star key={s} className="h-5 w-5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <div className="text-left">
              <span className="text-lg font-bold text-slate-900">4.8</span>
              <span className="text-sm text-slate-500 ml-1">/ 5</span>
            </div>
            <div className="h-5 w-px bg-slate-200" />
            <span className="text-sm text-slate-500">847 reviews</span>
          </div>
        </div>

        {/* Cards */}
        <div className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Stars */}
              <StarRating count={t.rating} />

              {/* Quote */}
              <p className="mt-4 flex-1 text-[15px] leading-relaxed text-slate-700">
                &ldquo;{t.text}&rdquo;
              </p>

              {/* Trip badge */}
              <div className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                ✈️ {t.trip}
              </div>

              {/* Author */}
              <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.avatar} alt={t.name} className="h-full w-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.handle}</p>
                </div>
                <span className="flex-shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  {t.badge}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
