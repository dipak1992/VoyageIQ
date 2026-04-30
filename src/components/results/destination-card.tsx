"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreBar } from "./score-bar";
import type { DestinationResult } from "@/types/trip";
import { AlertTriangle, CalendarDays, ChevronRight, CloudSun, DollarSign, MapPin, Plane } from "lucide-react";
import { getContinentImage } from "@/lib/unsplash";
import { motion } from "@/components/ui/motion";

interface DestinationCardProps {
  destination: DestinationResult;
  onSelect: (slug: string) => void;
}

export function DestinationCard({ destination, onSelect }: DestinationCardProps) {
  const d = destination;
  const fitPercent = Math.round(d.scores.tripFitScore * 100);
  const confidencePercent = Math.round(d.scores.confidenceScore * 100);
  const budgetFitPercent = Math.round(d.scores.budgetFitScore * 100);
  const easePercent = Math.round(d.scores.travelEaseScore * 100);
  const costSpread = d.estimatedTotal.premium - d.estimatedTotal.min;
  const hiddenCostRisk = costSpread > d.estimatedTotal.realistic * 0.45 ? "High" : costSpread > d.estimatedTotal.realistic * 0.25 ? "Medium" : "Low";
  const budgetStatus =
    budgetFitPercent >= 82 ? "Budget-safe" : budgetFitPercent >= 62 ? "Tight budget" : "Cost risk";
  const easeStatus = easePercent >= 78 ? "Easy logistics" : easePercent >= 58 ? "Moderate logistics" : "Hard logistics";
  const confidenceTone =
    confidencePercent >= 80
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : confidencePercent >= 62
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-red-200 bg-red-50 text-red-700";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
      whileHover={{ y: -4 }}
    >
    <Card className="group overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 transition-all hover:shadow-xl hover:ring-blue-200">
      {/* Destination Image */}
      <div className="relative h-52 overflow-hidden">
        <img
          src={d.imageUrl || getContinentImage(d.continent)}
          alt={`${d.name}, ${d.country}`}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
          <div>
            <Badge variant="secondary" className="mb-2 bg-white/90 text-[13px] font-semibold">
              #{d.rank} Pick
            </Badge>
            <h3 className="text-2xl font-bold text-white drop-shadow">{d.name}</h3>
            <div className="flex items-center gap-1 text-[15px] text-white/85">
              <MapPin className="h-4 w-4" />
              <span>{d.country}</span>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <div className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 bg-white/95 shadow-lg ${
              fitPercent >= 80 ? "border-emerald-500 text-emerald-600" : fitPercent >= 60 ? "border-amber-500 text-amber-600" : "border-red-400 text-red-500"
            }`}>
              <span className="text-xl font-bold">{fitPercent}</span>
            </div>
            <span className="mt-1 text-[11px] font-semibold uppercase text-white/80">Fit</span>
          </div>
        </div>
      </div>

      {/* Estimated Cost Banner */}
      <div className="flex items-center justify-between bg-emerald-50 px-4 py-3 border-b border-emerald-100">
        <span className="text-[15px] font-semibold text-emerald-800">
          ~${d.estimatedTotal.realistic.toLocaleString()}
        </span>
        <span className="text-[13px] text-emerald-600">
          {d.daysAllocated} days · ${Math.round(d.estimatedTotal.realistic / d.daysAllocated).toLocaleString()}/day
        </span>
      </div>

      <CardContent className="space-y-4 p-6">

        {/* Decision snapshot */}
        <div className={`rounded-2xl border p-4 ${confidenceTone}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide opacity-70">Travel confidence</p>
              <p className="mt-1 text-2xl font-extrabold">{confidencePercent}/100</p>
            </div>
            <AlertTriangle className="h-5 w-5 opacity-70" />
          </div>
          <p className="mt-2 text-sm leading-relaxed">
            {confidencePercent >= 80
              ? "Strong realistic match. Save it, then compare if you want a cheaper or easier version."
              : confidencePercent >= 62
                ? "Promising, but check the tradeoffs before you commit."
                : "Needs caution. Use smart rewrites or compare alternatives first."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          {[
            { icon: DollarSign, label: "Budget", value: budgetStatus },
            { icon: Plane, label: "Ease", value: easeStatus },
            { icon: CloudSun, label: "Season", value: d.itinerary.length ? "Plan-aware" : "Check dates" },
            { icon: CalendarDays, label: "Hidden costs", value: hiddenCostRisk },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <p className="mt-1 font-bold text-slate-900">{value}</p>
            </div>
          ))}
        </div>

        {/* Score Bars */}
        <div className="space-y-2">
          <ScoreBar label="Budget Fit" value={d.scores.budgetFitScore} />
          <ScoreBar label="Travel Ease" value={d.scores.travelEaseScore} />
          <ScoreBar label="Interest Match" value={d.scores.interestMatchScore} />
          <ScoreBar label="Group Compatibility" value={d.scores.groupCompatScore} />
        </div>

        {/* Explanation */}
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {d.explanation}
        </p>

        <Button
          onClick={() => onSelect(d.destinationSlug)}
          className="w-full group-hover:shadow-md"
        >
          View Reality Check
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
    </motion.div>
  );
}
