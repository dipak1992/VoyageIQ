"use client";

import { Label } from "@/components/ui/label";
import { CalendarDays } from "lucide-react";

interface DepartureDateProps {
  value: string;
  onChange: (date: string) => void;
}

export function DepartureDate({ value, onChange }: DepartureDateProps) {
  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
        Departure Date{" "}
        <span className="text-xs font-normal text-slate-400">(optional)</span>
      </Label>
      <div className="relative">
        <CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          min={today}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>
      <p className="text-xs text-slate-400">
        AI will factor in weather, events, and flight prices for your dates
      </p>
    </div>
  );
}
