"use client";

import { Label } from "@/components/ui/label";
import type { Season } from "@/types/trip";
import { Flower2, Sun, Leaf, Snowflake } from "lucide-react";

interface SeasonPickerProps {
  value: Season;
  onChange: (value: Season) => void;
}

const seasons: { value: Season; label: string; icon: typeof Sun }[] = [
  { value: "spring", label: "Spring", icon: Flower2 },
  { value: "summer", label: "Summer", icon: Sun },
  { value: "fall", label: "Fall", icon: Leaf },
  { value: "winter", label: "Winter", icon: Snowflake },
];

export function SeasonPicker({ value, onChange }: SeasonPickerProps) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">Season</Label>
      <div className="grid grid-cols-4 gap-2">
        {seasons.map((s) => {
          const Icon = s.icon;
          const selected = value === s.value;
          return (
            <button
              key={s.value}
              onClick={() => onChange(s.value)}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 transition-all ${
                selected
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/30"
              }`}
            >
              <Icon className={`h-5 w-5 ${selected ? "text-primary" : "text-muted-foreground"}`} />
              <span className={`text-xs font-medium ${selected ? "text-primary" : ""}`}>
                {s.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
