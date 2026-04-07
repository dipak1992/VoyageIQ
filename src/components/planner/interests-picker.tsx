"use client";

import { Label } from "@/components/ui/label";
import {
  Utensils, Camera, Mountain, Landmark, Music, ShoppingBag,
  Waves, TreePine, Palette, BookOpen, Dumbbell, Wine,
} from "lucide-react";

interface InterestsPickerProps {
  value: string[];
  onChange: (value: string[]) => void;
}

const interests = [
  { id: "food", label: "Food & Cuisine", icon: Utensils },
  { id: "photography", label: "Photography", icon: Camera },
  { id: "adventure", label: "Adventure", icon: Mountain },
  { id: "history", label: "History", icon: Landmark },
  { id: "music", label: "Music & Nightlife", icon: Music },
  { id: "shopping", label: "Shopping", icon: ShoppingBag },
  { id: "beach", label: "Beach & Water", icon: Waves },
  { id: "nature", label: "Nature & Wildlife", icon: TreePine },
  { id: "art", label: "Art & Museums", icon: Palette },
  { id: "culture", label: "Culture", icon: BookOpen },
  { id: "wellness", label: "Wellness & Spa", icon: Dumbbell },
  { id: "wine", label: "Wine & Drinks", icon: Wine },
];

export function InterestsPicker({ value, onChange }: InterestsPickerProps) {
  const toggle = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id));
    } else if (value.length < 10) {
      onChange([...value, id]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Interests</Label>
        <span className="text-xs text-muted-foreground">{value.length}/10 selected</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {interests.map((interest) => {
          const Icon = interest.icon;
          const selected = value.includes(interest.id);
          return (
            <button
              key={interest.id}
              onClick={() => toggle(interest.id)}
              className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-xs transition-all ${
                selected
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border hover:border-primary/30 text-muted-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="text-center leading-tight">{interest.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
