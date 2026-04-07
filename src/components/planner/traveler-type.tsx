"use client";

import { Label } from "@/components/ui/label";
import type { TravelerType as TravelerTypeValue } from "@/types/trip";
import { Users, User, Heart, UserPlus } from "lucide-react";

interface TravelerTypeProps {
  value: TravelerTypeValue;
  onChange: (value: TravelerTypeValue) => void;
  travelers: number;
  onTravelersChange: (value: number) => void;
}

const types: { value: TravelerTypeValue; label: string; icon: typeof User; desc: string }[] = [
  { value: "solo", label: "Solo", icon: User, desc: "Just me" },
  { value: "couple", label: "Couple", icon: Heart, desc: "Romantic getaway" },
  { value: "family", label: "Family", icon: Users, desc: "With kids" },
  { value: "friends", label: "Friends", icon: UserPlus, desc: "Group trip" },
];

export function TravelerType({
  value,
  onChange,
  travelers,
  onTravelersChange,
}: TravelerTypeProps) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">Who&apos;s traveling?</Label>
      <div className="grid grid-cols-2 gap-3">
        {types.map((t) => {
          const Icon = t.icon;
          const selected = value === t.value;
          return (
            <button
              key={t.value}
              onClick={() => {
                onChange(t.value);
                if (t.value === "solo") onTravelersChange(1);
                else if (t.value === "couple") onTravelersChange(2);
              }}
              className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 transition-all ${
                selected
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/30"
              }`}
            >
              <Icon className={`h-5 w-5 ${selected ? "text-primary" : "text-muted-foreground"}`} />
              <span className={`text-sm font-medium ${selected ? "text-primary" : ""}`}>
                {t.label}
              </span>
              <span className="text-xs text-muted-foreground">{t.desc}</span>
            </button>
          );
        })}
      </div>
      {(value === "family" || value === "friends") && (
        <div className="flex items-center gap-3 pt-2">
          <Label className="text-sm">How many?</Label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onTravelersChange(Math.max(2, travelers - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted"
            >
              -
            </button>
            <span className="w-8 text-center font-medium">{travelers}</span>
            <button
              onClick={() => onTravelersChange(Math.min(20, travelers + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted"
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
