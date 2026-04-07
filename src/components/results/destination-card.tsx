"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreBar } from "./score-bar";
import type { DestinationResult } from "@/types/trip";
import { MapPin, Calendar, DollarSign, ChevronRight } from "lucide-react";
import { getContinentImage } from "@/lib/unsplash";

interface DestinationCardProps {
  destination: DestinationResult;
  onSelect: (slug: string) => void;
}

export function DestinationCard({ destination, onSelect }: DestinationCardProps) {
  const d = destination;
  const fitPercent = Math.round(d.scores.tripFitScore * 100);

  return (
    <Card className="group overflow-hidden transition-all hover:shadow-lg">
      {/* Destination Image */}
      <div className="relative h-40 overflow-hidden">
        <img
          src={d.imageUrl || getContinentImage(d.continent)}
          alt={`${d.name}, ${d.country}`}
          className="h-full w-full object-cover transition-transform group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
          <div>
            <Badge variant="secondary" className="mb-1 bg-white/90 text-xs">
              #{d.rank} Pick
            </Badge>
            <h3 className="text-xl font-bold text-white drop-shadow">{d.name}</h3>
            <div className="flex items-center gap-1 text-white/80">
              <MapPin className="h-3 w-3" />
              <span className="text-xs">{d.country}</span>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <div className={`flex h-14 w-14 items-center justify-center rounded-full border-3 bg-white/90 ${
              fitPercent >= 80 ? "border-emerald-500 text-emerald-600" : fitPercent >= 60 ? "border-amber-500 text-amber-600" : "border-red-400 text-red-500"
            }`}>
              <span className="text-lg font-bold">{fitPercent}</span>
            </div>
            <span className="mt-0.5 text-[9px] font-medium uppercase text-white/80">Fit</span>
          </div>
        </div>
      </div>

      {/* Estimated Cost Banner */}
      <div className="flex items-center justify-between bg-emerald-50 px-4 py-2 border-b border-emerald-100">
        <span className="text-sm font-semibold text-emerald-800">
          ~${d.estimatedTotal.realistic.toLocaleString()}
        </span>
        <span className="text-xs text-emerald-600">
          {d.daysAllocated} days · ${Math.round(d.estimatedTotal.realistic / d.daysAllocated).toLocaleString()}/day
        </span>
      </div>

      <CardContent className="space-y-4 p-6">

        {/* Score Bars */}
        <div className="space-y-2">
          <ScoreBar label="Budget Fit" value={d.scores.budgetFitScore} />
          <ScoreBar label="Travel Ease" value={d.scores.travelEaseScore} />
          <ScoreBar label="Interest Match" value={d.scores.interestMatchScore} />
          <ScoreBar label="Group Compatibility" value={d.scores.groupCompatScore} />
        </div>

        {/* Explanation */}
        <p className="text-sm leading-relaxed text-muted-foreground">
          {d.explanation}
        </p>

        <Button
          onClick={() => onSelect(d.destinationSlug)}
          className="w-full group-hover:shadow-md"
        >
          View Full Itinerary
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
