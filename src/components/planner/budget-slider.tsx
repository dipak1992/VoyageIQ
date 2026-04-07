"use client";

import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

interface BudgetSliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  currency?: string;
}

export function BudgetSlider({
  value,
  onChange,
  min = 200,
  max = 20000,
  currency = "USD",
}: BudgetSliderProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Total Budget</Label>
        <span className="text-2xl font-bold text-primary">
          {currency === "USD" ? "$" : currency}{" "}
          {value.toLocaleString()}
        </span>
      </div>
      <Slider
        value={[value]}
        onValueChange={(val) => onChange(Array.isArray(val) ? val[0] : val)}
        min={min}
        max={max}
        step={100}
        className="w-full"
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>${min.toLocaleString()}</span>
        <span>${max.toLocaleString()}</span>
      </div>
    </div>
  );
}
