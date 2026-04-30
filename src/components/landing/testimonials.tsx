"use client";

import { Star } from "lucide-react";

const TESTIMONIALS = [
  {
    name: "Sarah K.",
    handle: "@sarahktravels",
    avatar: "SK",
    avatarBg: "from-violet-500 to-pink-500",
    quote:
      "I planned a 10-day Japan trip in under 20 minutes. The budget breakdown alone saved me 3 hours of research. Every hotel pick was spot-on.",
    rating: 5,
    trip: "10 days · Japan · March 2025",
    verified: true,
  },
  {
    name: "Marcus T.",
    handle: "@marcustreks",
    avatar: "MT",
    avatarBg: "from-emerald-500 to-teal-500",
    quote:
      "Dropped a photo from my Instagram saves of Santorini. Within 15 seconds I had a full 7-day itinerary with real restaurant names and prices. Absolutely wild.",
    rating: 5,
    trip: "7 days · Greece · January 2025",
    verified: true,
  },
  {
    name: "Priya M.",
    handle: "@priyaexplores",
    avatar: "PM",
    avatarBg: "from-amber-500 to-orange-500",
    quote:
      "Used it for our family Nepal trek. The permit cost breakdown and altitude warnings were more accurate than anything I found on travel blogs. Saved us from a costly mistake.",
    rating: 5,
    trip: "14 days · Nepal · November 2024",
    verified: true,
  },
];

function StarRating({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-0.5">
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
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-sm font-semibold text-amber-700 mb-4">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            Trusted by 12,000+ travelers
          </div>
          <h2 className="text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            Real trips. Real travelers.
          </h2>
          <p className="mt-3 text-[17px] text-slate-500 max-w-xl mx-auto">
            Join thousands of travelers who planned their dream trip in minutes, not hours.
          </p>
          {/* Aggregate rating */}
          <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} className="h-5 w-5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <span className="text-lg font-black text-slate-900">4.8</span>
            <span className="text-slate-400">·</span>
            <span className="text-[15px] text-slate-600 font-medium">847 reviews</span>
          </div>
        </div>

        {/* Cards */}
        <div className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Quote mark */}
              <div className="absolute top-5 right-6 text-5xl font-black text-slate-100 leading-none select-none">
                &ldquo;
              </div>

              {/* Stars */}
              <StarRating count={t.rating} />

              {/* Quote */}
              <p className="mt-3 text-[15px] leading-relaxed text-slate-700 relative z-10">
                &ldquo;{t.quote}&rdquo;
              </p>

              {/* Trip badge */}
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-50 border border-slate-200 px-3 py-1 text-[13px] font-medium text-slate-600">
                ✈️ {t.trip}
              </div>

              {/* Author */}
              <div className="mt-4 flex items-center gap-3 pt-4 border-t border-slate-100">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${t.avatarBg} text-sm font-bold text-white flex-shrink-0`}
                >
                  {t.avatar}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{t.name}</p>
                  <p className="text-[13px] text-slate-500">{t.handle}</p>
                </div>
                {t.verified && (
                  <div className="ml-auto flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    ✓ Verified
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom trust line */}
        <p className="mt-8 text-center text-[13px] text-slate-400">
          Placeholder testimonials — replace with real user quotes before launch
        </p>
      </div>
    </section>
  );
}
