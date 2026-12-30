"use client";

import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

interface DaysSelectorProps {
  value: number;
  onChange: (value: number) => void;
}

export function DaysSelector({ value, onChange }: DaysSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Trip Duration</Label>
        <span className="text-2xl font-bold text-primary">
          {value} {value === 1 ? "day" : "days"}
        </span>
      </div>
      <Slider
        aria-label="Trip duration in days"
        value={[value]}
        onValueChange={(val) => onChange(Array.isArray(val) ? val[0] : val)}
        min={1}
        max={30}
        step={1}
        className="w-full"
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>1 day</span>
        <span>30 days</span>
      </div>
    </div>
  );
}
