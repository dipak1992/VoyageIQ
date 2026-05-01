"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Link from "next/link";

const FAQS = [
  {
    q: "Do I need to create an account to try it?",
    a: "No signup is needed to preview Snap, URL, photo, or wizard results. A free account is required for full trip generation, and it includes 1 full realistic trip per month.",
  },
  {
    q: "How accurate is the destination detection?",
    a: "Very accurate for popular destinations. Our AI uses landmark recognition, architectural style, vegetation, and GPS metadata (when available) to identify locations. If it's unsure, it shows you alternative matches so you can pick the right one.",
  },
  {
    q: "What does a generated trip plan actually include?",
    a: "Every trip starts with a reality check: confidence score, realistic budget by category, season/weather risk, travel ease, hidden-cost warnings, and the best next action. Then you get the day-by-day itinerary, save/share link, and planning checklist.",
  },
  {
    q: "How much does it cost?",
    a: "Free includes destination previews without signup, 1 full realistic trip per month with a free account, 5 Maya messages/month, basic save/share, and the Nepal trek matcher. Pro is $9.99/month or $79/year for high-volume generation, advanced compare, smart rewrites, collaboration, unlimited Maya, and deeper trip tools. You can also buy a premium trip credit without subscribing.",
  },
  {
    q: "Can I edit the trip after it's generated?",
    a: "Yes. Instead of random rerolls, use constraint-based actions like make cheaper, make easier, weather-safe, reduce walking, avoid crowds, or slow down. Maya is most useful inside a trip for explaining budget, risks, permits, and what to book first.",
  },
  {
    q: "What types of photos work best?",
    a: "Any travel photo works — Instagram screenshots, TikTok frames, Pinterest saves, or photos from your camera roll. Outdoor landmark shots work best. The AI can also read GPS data embedded in your phone photos for extra precision.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="py-20 bg-slate-50 border-t border-slate-100">
      <div className="mx-auto max-w-3xl px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-600 mb-4">
            Common questions
          </div>
          <h2 className="text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            Everything you need to know
          </h2>
          <p className="mt-3 text-[17px] text-slate-500 max-w-xl mx-auto">
            Still have questions?{" "}
            <Link href="/snap-trip" className="text-blue-600 font-semibold hover:underline">
              Just try it free
            </Link>{" "}
            — preview without signup.
          </p>
        </div>

        {/* Accordion */}
        <div className="space-y-3">
          {FAQS.map((faq, i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left hover:bg-slate-50 transition-colors"
                aria-expanded={open === i}
              >
                <span className="text-[15px] font-semibold text-slate-900 leading-snug">
                  {faq.q}
                </span>
                <ChevronDown
                  className={`h-5 w-5 flex-shrink-0 text-slate-400 transition-transform duration-200 ${
                    open === i ? "rotate-180" : ""
                  }`}
                />
              </button>
              {open === i && (
                <div className="px-6 pb-5">
                  <p className="text-[15px] leading-relaxed text-slate-600">{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
