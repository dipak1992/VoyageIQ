"use client";

import { Label } from "@/components/ui/label";
import type { TravelerType as TravelerTypeValue } from "@/types/trip";
import { Users, User, Heart, UserPlus, Baby } from "lucide-react";

interface TravelerTypeProps {
  value: TravelerTypeValue;
  onChange: (value: TravelerTypeValue) => void;
  travelers: number;
  onTravelersChange: (value: number) => void;
  kids: number;
  onKidsChange: (value: number) => void;
  kidAges: number[];
  onKidAgesChange: (value: number[]) => void;
}

const types: {
  value: TravelerTypeValue;
  label: string;
  icon: typeof User;
  desc: string;
}[] = [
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
  kids,
  onKidsChange,
  kidAges,
  onKidAgesChange,
}: TravelerTypeProps) {
  const handleKidsChange = (newKids: number) => {
    onKidsChange(newKids);
    // Adjust kidAges array length
    if (newKids > kidAges.length) {
      onKidAgesChange([
        ...kidAges,
        ...Array(newKids - kidAges.length).fill(5),
      ]);
    } else {
      onKidAgesChange(kidAges.slice(0, newKids));
    }
  };

  const handleKidAgeChange = (index: number, age: number) => {
    const newAges = [...kidAges];
    newAges[index] = age;
    onKidAgesChange(newAges);
  };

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
                if (t.value === "solo") {
                  onTravelersChange(1);
                  onKidsChange(0);
                  onKidAgesChange([]);
                } else if (t.value === "couple") {
                  onTravelersChange(2);
                  onKidsChange(0);
                  onKidAgesChange([]);
                } else if (t.value === "family") {
                  onTravelersChange(2);
                  if (kids === 0) handleKidsChange(1);
                }
              }}
              className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 transition-all ${
                selected
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/30"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${selected ? "text-primary" : "text-muted-foreground"}`}
              />
              <span
                className={`text-sm font-medium ${selected ? "text-primary" : ""}`}
              >
                {t.label}
              </span>
              <span className="text-xs text-muted-foreground">{t.desc}</span>
            </button>
          );
        })}
      </div>

      {/* Adult count for family/friends */}
      {(value === "family" || value === "friends") && (
        <div className="flex items-center gap-3 pt-2">
          <Label className="text-sm">Adults</Label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onTravelersChange(Math.max(1, travelers - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted"
            >
              -
            </button>
            <span className="w-8 text-center font-medium">{travelers}</span>
            <button
              onClick={() => onTravelersChange(Math.min(10, travelers + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted"
            >
              +
            </button>
          </div>
        </div>
      )}

      {/* Kids section for family */}
      {value === "family" && (
        <div className="space-y-3 rounded-xl border-2 border-dashed border-primary/20 bg-primary/5 p-4">
          <div className="flex items-center gap-2">
            <Baby className="h-4 w-4 text-primary" />
            <Label className="text-sm font-medium text-primary">
              Traveling with Kids
            </Label>
          </div>

          <div className="flex items-center gap-3">
            <Label className="text-sm">Number of kids</Label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleKidsChange(Math.max(0, kids - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted"
              >
                -
              </button>
              <span className="w-8 text-center font-medium">{kids}</span>
              <button
                onClick={() => handleKidsChange(Math.min(8, kids + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted"
              >
                +
              </button>
            </div>
          </div>

          {kids > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Age of each child
              </Label>
              <div className="flex flex-wrap gap-2">
                {kidAges.map((age, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">
                      Child {i + 1}:
                    </span>
                    <select
                      value={age}
                      onChange={(e) =>
                        handleKidAgeChange(i, parseInt(e.target.value))
                      }
                      className="h-8 rounded-lg border bg-background px-2 text-sm"
                    >
                      {Array.from({ length: 18 }, (_, a) => (
                        <option key={a} value={a}>
                          {a === 0
                            ? "Under 1"
                            : a === 1
                              ? "1 year"
                              : `${a} years`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground/70">
                {kidAges.some((a) => a < 3)
                  ? "We'll include stroller-friendly activities and nap-time breaks."
                  : kidAges.some((a) => a < 6)
                    ? "We'll suggest family-friendly attractions and shorter walking distances."
                    : kidAges.some((a) => a < 12)
                      ? "We'll include fun activities for school-age kids."
                      : "We'll include teen-friendly activities and adventure options."}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
