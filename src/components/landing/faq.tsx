"use client";

import {useAvailability} from "@/components/availability";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Link from "next/link";

const FAQS = [
  {
    q: "Do I need to create an account to try it?",
    a: "Check a budget or use the travel calculators as a guest. Sign in to save your check or generate an itinerary.",
  },
  {
    q: "How accurate is the destination detection?",
    a: "The AI can mistake similar places. Verify the proposed city before making plans.",
  },
  {
    q: "What does a generated trip plan actually include?",
    a: "Plans include suggested activities and cost estimates. Save a plan or create a read-only link. Check rates, times and availability directly.",
  },
  {
    q: "How much does it cost?",
    a: "A free account includes one standard trip a month and five Maya messages. Paid options include Pro and single-use trip credits. See available prices on the pricing page and confirm the final amount at checkout.",
  },
  {
    q: "Can I edit the trip after it's generated?",
    a: "Changing dates, correcting your budget and using Undo are free. A credit can cover a new plan or a revision. Further revisions of that credited trip are included. Other rewrites require Pro or one available credit.",
  },
  {
    q: "What types of photos work best?",
    a: "Clear outdoor landmarks and signs are useful. Crop out personal information. Photo GPS is optional and off by default.",
  },
];

const budgetQuestions = [
  {q:"Do I need an account?",a:"You can check a budget and use the calculators for free. Sign in to save a trip and reopen it on another device."},
  {q:"Does the total cover everyone?",a:"The check uses the traveler count and the units you choose. Enter a group price once. Use a per-person price only if it applies to each traveler."},
  {q:"What if I don’t know the airfare?",a:"Leave it unknown. A total that needs a flight price cannot tell you whether the whole trip fits. Check the fare for all travelers before booking."},
  {q:"How do payments affect my budget?",a:"A total budget includes costs you’ve already paid. A remaining budget compares what you still owe with the money you have left."},
  {q:"Does a budget check book anything?",a:"No. Estimates help you plan. Confirm current prices, availability and cancellation terms with the seller."},
  {q:"What can I do with an existing plan?",a:"Open My Trips to review saved costs. Check your account for existing credits and billing. New itinerary generation is currently unavailable."}
];
export function FAQ() {
  const {photo}=useAvailability();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="py-20 bg-sunk border-t border-line">
      <div className="mx-auto max-w-3xl px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold text-ink-2 mb-4">
            Common questions
          </div>
          <h2 className="text-3xl font-black text-ink sm:text-4xl tracking-[-0.025em]">
            Everything you need to know
          </h2>
          <p className="mt-3 text-[17px] text-ink-2 max-w-xl mx-auto">
            Still have questions?{" "}
            <Link href="/plan/check" prefetch={false} className="text-sea font-semibold hover:underline">
              Just try it free
            </Link>{" "}
            — preview without signup.
          </p>
        </div>

        {/* Accordion */}
        <div className="space-y-3">
          {(photo?FAQS:budgetQuestions).map((faq, i) => (
            <div
              key={i}
              className="rounded-2xl border border-line bg-surface overflow-hidden shadow-sm"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left hover:bg-sunk transition-colors"
                aria-expanded={open === i}
              >
                <span className="text-[15px] font-semibold text-ink leading-snug">
                  {faq.q}
                </span>
                <ChevronDown
                  className={`h-5 w-5 flex-shrink-0 text-ink-2 transition-transform duration-200 ${
                    open === i ? "rotate-180" : ""
                  }`}
                />
              </button>
              {open === i && (
                <div className="px-6 pb-5">
                  <p className="text-[15px] leading-relaxed text-ink-2">{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
