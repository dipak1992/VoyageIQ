"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ItineraryDay } from "@/types/trip";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  DollarSign,
  Lightbulb,
  MapPin,
  Moon,
  Sunrise,
  Sun,
  Utensils,
  Camera,
  Bus,
  Bed,
} from "lucide-react";

interface ItineraryTimelineProps {
  days: ItineraryDay[];
}

const typeConfig: Record<string, { icon: typeof Clock; color: string; bg: string }> = {
  activity: { icon: Camera, color: "text-blue-600", bg: "bg-blue-100 border-blue-200" },
  meal: { icon: Utensils, color: "text-orange-600", bg: "bg-orange-100 border-orange-200" },
  transport: { icon: Bus, color: "text-purple-600", bg: "bg-purple-100 border-purple-200" },
  rest: { icon: Bed, color: "text-green-600", bg: "bg-green-100 border-green-200" },
};

function getTimeOfDay(timeSlot: string): "morning" | "afternoon" | "evening" {
  const hour = parseInt(timeSlot);
  if (isNaN(hour)) {
    const lower = timeSlot.toLowerCase();
    if (lower.includes("morning") || lower.includes("breakfast")) return "morning";
    if (lower.includes("evening") || lower.includes("dinner") || lower.includes("night")) return "evening";
    return "afternoon";
  }
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

const timeOfDayConfig = {
  morning: { icon: Sunrise, label: "Morning", color: "text-amber-600", bg: "bg-amber-50" },
  afternoon: { icon: Sun, label: "Afternoon", color: "text-sky-600", bg: "bg-sky-50" },
  evening: { icon: Moon, label: "Evening", color: "text-indigo-600", bg: "bg-indigo-50" },
};

export function ItineraryTimeline({ days }: ItineraryTimelineProps) {
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set([1])); // Day 1 open by default

  const toggleDay = (dayNumber: number) => {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayNumber)) next.delete(dayNumber);
      else next.add(dayNumber);
      return next;
    });
  };

  const expandAll = () => setExpandedDays(new Set(days.map((d) => d.dayNumber)));
  const collapseAll = () => setExpandedDays(new Set());

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex justify-end gap-2">
        <button onClick={expandAll} className="text-xs text-blue-600 hover:underline">Expand all</button>
        <span className="text-xs text-slate-300">|</span>
        <button onClick={collapseAll} className="text-xs text-blue-600 hover:underline">Collapse all</button>
      </div>

      {days.map((day) => {
        const isExpanded = expandedDays.has(day.dayNumber);
        const dayTotal = day.items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);

        // Group items by time of day
        const groups: Record<string, typeof day.items> = { morning: [], afternoon: [], evening: [] };
        day.items.forEach((item) => {
          const tod = getTimeOfDay(item.timeSlot);
          groups[tod].push(item);
        });

        return (
          <Card key={day.dayNumber} className={`overflow-hidden transition-shadow ${isExpanded ? "shadow-md" : ""}`}>
            {/* Day Header — always visible */}
            <button
              onClick={() => toggleDay(day.dayNumber)}
              className="flex w-full items-center gap-4 p-4 text-left hover:bg-slate-50 transition-colors"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-sm font-bold text-white shadow-sm">
                {day.dayNumber}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-900 truncate">{day.theme}</h3>
                <p className="text-sm text-muted-foreground truncate">{day.summary}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex items-center gap-1.5">
                  <Badge variant="outline" className="text-xs">
                    {day.items.length} activities
                  </Badge>
                  {dayTotal > 0 && (
                    <Badge variant="outline" className="text-xs text-emerald-700 border-emerald-200 bg-emerald-50">
                      ${dayTotal}
                    </Badge>
                  )}
                </div>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </div>
            </button>

            {/* Expanded content */}
            {isExpanded && (
              <CardContent className="pt-0 pb-5 px-4 sm:px-6">
                <div className="space-y-4">
                  {(["morning", "afternoon", "evening"] as const).map((tod) => {
                    const items = groups[tod];
                    if (items.length === 0) return null;
                    const config = timeOfDayConfig[tod];
                    const TodIcon = config.icon;

                    return (
                      <div key={tod}>
                        {/* Time of day header */}
                        <div className={`flex items-center gap-2 mb-2 px-3 py-1.5 rounded-lg ${config.bg}`}>
                          <TodIcon className={`h-3.5 w-3.5 ${config.color}`} />
                          <span className={`text-xs font-semibold uppercase tracking-wider ${config.color}`}>
                            {config.label}
                          </span>
                        </div>

                        {/* Items */}
                        <div className="relative ml-5 border-l-2 border-slate-200 pl-5 space-y-3">
                          {items.map((item, idx) => {
                            const tc = typeConfig[item.type] || typeConfig.activity;
                            const Icon = tc.icon;

                            return (
                              <div key={idx} className="relative group">
                                {/* Timeline dot */}
                                <div className={`absolute -left-[27px] top-2.5 h-3 w-3 rounded-full border-2 border-white ${tc.bg} ring-1 ring-slate-200`} />

                                <div className={`rounded-xl border p-3 transition-colors hover:bg-slate-50 ${tc.bg.replace("bg-", "hover:border-").replace("100", "200")}`}>
                                  {/* Top row: type + time + cost */}
                                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                    <div className={`flex items-center gap-1 ${tc.color}`}>
                                      <Icon className="h-3.5 w-3.5" />
                                      <span className="text-xs font-medium capitalize">{item.type}</span>
                                    </div>
                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      <Clock className="h-3 w-3" />
                                      {item.timeSlot}
                                    </div>
                                    {item.duration && (
                                      <span className="text-xs text-muted-foreground">· {item.duration}</span>
                                    )}
                                    {item.estimatedCost > 0 && (
                                      <div className="ml-auto flex items-center gap-0.5 text-xs font-semibold text-emerald-700">
                                        <DollarSign className="h-3 w-3" />
                                        {item.estimatedCost}
                                      </div>
                                    )}
                                  </div>

                                  {/* Title + description */}
                                  <h4 className="font-semibold text-slate-900 text-sm">{item.title}</h4>
                                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                                    {item.description}
                                  </p>

                                  {/* Location */}
                                  {item.location && (
                                    <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                                      <MapPin className="h-3 w-3" />
                                      {item.location}
                                    </div>
                                  )}

                                  {/* Tip */}
                                  {item.tip && (
                                    <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 border border-amber-100 p-2 text-xs text-amber-800">
                                      <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                                      <span>{item.tip}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Day cost summary */}
                {dayTotal > 0 && (
                  <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 border border-slate-100 px-4 py-2.5">
                    <span className="text-xs font-medium text-slate-500">Day {day.dayNumber} estimated cost</span>
                    <span className="text-sm font-bold text-slate-900">${dayTotal.toLocaleString()}</span>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
