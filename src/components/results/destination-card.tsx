"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreBar } from "./score-bar";
import type { DestinationResult } from "@/types/trip";
import { MapPin, Calendar, DollarSign, ChevronRight } from "lucide-react";

interface DestinationCardProps {
  destination: DestinationResult;
  onSelect: (slug: string) => void;
}

export function DestinationCard({ destination, onSelect }: DestinationCardProps) {
  const d = destination;
  const fitPercent = Math.round(d.scores.tripFitScore * 100);

  return (
    <Card className="group overflow-hidden transition-all hover:shadow-lg">
      {/* Header with gradient */}
      <div className="relative bg-gradient-to-br from-primary/10 via-primary/5 to-background p-6">
        <div className="flex items-start justify-between">
          <div>
            <Badge variant="secondary" className="mb-2">
              #{d.rank} Pick
            </Badge>
            <h3 className="text-2xl font-bold">{d.name}</h3>
            <div className="mt-1 flex items-center gap-1 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              <span className="text-sm">{d.country}, {d.continent}</span>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <div className={`flex h-16 w-16 items-center justify-center rounded-full border-4 ${
              fitPercent >= 80
                ? "border-emerald-500 text-emerald-600"
                : fitPercent >= 60
                  ? "border-amber-500 text-amber-600"
                  : "border-red-400 text-red-500"
            }`}>
              <span className="text-xl font-bold">{fitPercent}</span>
            </div>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Fit Score
            </span>
          </div>
        </div>
      </div>

      <CardContent className="space-y-4 p-6">
        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2.5">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Duration</p>
              <p className="text-sm font-semibold">{d.daysAllocated} days</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2.5">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Est. Cost</p>
              <p className="text-sm font-semibold">${d.estimatedTotal.realistic.toLocaleString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2.5">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Range</p>
              <p className="text-sm font-semibold">${d.estimatedTotal.min.toLocaleString()}-{d.estimatedTotal.premium.toLocaleString()}</p>
            </div>
          </div>
        </div>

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
