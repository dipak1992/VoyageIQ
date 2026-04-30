"use client";

import { Check, X, Minus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type CellValue = true | false | "partial" | string;

interface Row {
  feature: string;
  snaptrip: CellValue;
  chatgpt: CellValue;
  google: CellValue;
  tripadvisor: CellValue;
}

const ROWS: Row[] = [
  {
    feature: "Travel Confidence Score",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Detect destination from a photo",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Realistic budget + hidden-cost risk",
    snaptrip: true,
    chatgpt: "partial",
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Structured compare mode",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Saved trip memory and checklist",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Constraint rewrites: cheaper, easier, weather-safe",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Shareable operational trip page",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: false,
  },
  {
    feature: "Nepal trek altitude/permit/readiness intelligence",
    snaptrip: true,
    chatgpt: false,
    google: false,
    tripadvisor: "partial",
  },
];

function Cell({ value }: { value: CellValue }) {
  if (value === true) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100">
        <Check className="h-4 w-4 text-emerald-600 stroke-[2.5]" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100">
        <X className="h-4 w-4 text-slate-400 stroke-[2.5]" />
      </span>
    );
  }
  if (value === "partial") {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-50">
        <Minus className="h-4 w-4 text-amber-500 stroke-[2.5]" />
      </span>
    );
  }
  return <span className="text-sm text-slate-600">{value}</span>;
}

export function ComparisonTable() {
  return (
    <section className="py-20 bg-slate-50 border-t border-slate-100">
      <div className="mx-auto max-w-5xl px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-1.5 text-xs font-semibold text-violet-700 mb-4">
            SnapTrip vs. the alternatives
          </div>
          <h2 className="text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            Why travelers choose SnapTrip
          </h2>
          <p className="mt-3 text-base text-slate-500 max-w-xl mx-auto">
            ChatGPT gives ideas. SnapTrip tells you which trip you can actually take, what it will really cost, and what to do next.
          </p>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-sm bg-white">
          <table className="w-full min-w-[560px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-4 pl-6 pr-4 text-left text-sm font-semibold text-slate-500 w-[38%]">
                  Feature
                </th>
                {/* SnapTrip — highlighted */}
                <th className="py-4 px-4 text-center w-[15.5%]">
                  <div className="inline-flex flex-col items-center gap-1">
                    <span className="rounded-full bg-violet-600 px-3 py-1 text-xs font-bold text-white">
                      SnapTrip
                    </span>
                  </div>
                </th>
                <th className="py-4 px-4 text-center text-sm font-semibold text-slate-500 w-[15.5%]">
                  ChatGPT
                </th>
                <th className="py-4 px-4 text-center text-sm font-semibold text-slate-500 w-[15.5%]">
                  Google
                </th>
                <th className="py-4 px-4 text-center text-sm font-semibold text-slate-500 w-[15.5%]">
                  TripAdvisor
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row, i) => (
                <tr
                  key={row.feature}
                  className={`border-b border-slate-100 last:border-0 ${
                    i % 2 === 0 ? "bg-white" : "bg-slate-50/50"
                  }`}
                >
                  <td className="py-3.5 pl-6 pr-4 text-sm font-medium text-slate-700">
                    {row.feature}
                  </td>
                  {/* SnapTrip column — subtle highlight */}
                  <td className="py-3.5 px-4 text-center bg-violet-50/40">
                    <div className="flex justify-center">
                      <Cell value={row.snaptrip} />
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex justify-center">
                      <Cell value={row.chatgpt} />
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex justify-center">
                      <Cell value={row.google} />
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex justify-center">
                      <Cell value={row.tripadvisor} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100">
              <Check className="h-3 w-3 text-emerald-600 stroke-[2.5]" />
            </span>
            Yes
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-50">
              <Minus className="h-3 w-3 text-amber-500 stroke-[2.5]" />
            </span>
            Partial / manual
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-100">
              <X className="h-3 w-3 text-slate-400 stroke-[2.5]" />
            </span>
            No
          </span>
        </div>

        {/* CTA */}
        <div className="mt-10 text-center">
          <Link href="/snap-trip">
            <Button
              size="lg"
              className="h-13 bg-violet-600 hover:bg-violet-700 text-white shadow-lg px-8 text-base font-semibold"
            >
              Try SnapTrip Free — No Signup
            </Button>
          </Link>
          <p className="mt-3 text-sm text-slate-500">
            Free to try · No credit card · Confidence check first
          </p>
        </div>
      </div>
    </section>
  );
}
