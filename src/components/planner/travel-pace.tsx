"use client";

import { Label } from "@/components/ui/label";
import type { TravelPace as TravelPaceValue } from "@/types/trip";
import { Coffee, Footprints, Zap } from "lucide-react";

interface TravelPaceProps {
  value: TravelPaceValue;
  onChange: (value: TravelPaceValue) => void;
}

const paces: { value: TravelPaceValue; label: string; icon: typeof Coffee; desc: string }[] = [
  { value: "relaxed", label: "Relaxed", icon: Coffee, desc: "Few activities, lots of free time" },
  { value: "moderate", label: "Moderate", icon: Footprints, desc: "Balanced mix of plans and leisure" },
  { value: "packed", label: "Packed", icon: Zap, desc: "See and do as much as possible" },
];

export function TravelPace({ value, onChange }: TravelPaceProps) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">Travel Pace</Label>
      <div className="grid grid-cols-3 gap-3">
        {paces.map((p) => {
          const Icon = p.icon;
          const selected = value === p.value;
          return (
            <button
              key={p.value}
              onClick={() => onChange(p.value)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 transition-all ${
                selected
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/30"
              }`}
            >
              <Icon className={`h-5 w-5 ${selected ? "text-primary" : "text-muted-foreground"}`} />
              <span className={`text-sm font-medium ${selected ? "text-primary" : ""}`}>
                {p.label}
              </span>
              <span className="text-[11px] text-muted-foreground text-center leading-tight">
                {p.desc}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
