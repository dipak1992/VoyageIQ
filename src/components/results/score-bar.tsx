"use client";

import { Progress } from "@/components/ui/progress";

interface ScoreBarProps {
  label: string;
  value: number; // 0-1
  color?: string;
}

export function ScoreBar({ label, value, color }: ScoreBarProps) {
  const percentage = Math.round(value * 100);
  const getColor = () => {
    if (color) return color;
    if (percentage >= 80) return "bg-emerald-500";
    if (percentage >= 60) return "bg-amber-500";
    return "bg-red-400";
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{percentage}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={`h-full rounded-full transition-all duration-500 ${getColor()}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
