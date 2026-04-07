"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ItineraryDay } from "@/types/trip";
import { Clock, MapPin, DollarSign, Lightbulb } from "lucide-react";

interface ItineraryTimelineProps {
  days: ItineraryDay[];
}

const typeColors: Record<string, string> = {
  activity: "bg-blue-100 text-blue-700",
  meal: "bg-orange-100 text-orange-700",
  transport: "bg-purple-100 text-purple-700",
  rest: "bg-green-100 text-green-700",
};

export function ItineraryTimeline({ days }: ItineraryTimelineProps) {
  return (
    <div className="space-y-6">
      {days.map((day) => (
        <Card key={day.dayNumber}>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {day.dayNumber}
              </div>
              <div>
                <h3 className="font-semibold">{day.theme}</h3>
                <p className="text-sm text-muted-foreground">{day.summary}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pl-8">
            <div className="relative border-l-2 border-border pl-6 space-y-4">
              {day.items.map((item, idx) => (
                <div key={idx} className="relative">
                  {/* Timeline dot */}
                  <div className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-background bg-primary" />

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className={typeColors[item.type] || ""}>
                        {item.type}
                      </Badge>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {item.timeSlot}
                      </div>
                      {item.estimatedCost > 0 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <DollarSign className="h-3 w-3" />
                          ${item.estimatedCost}
                        </div>
                      )}
                    </div>
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                    {item.location && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {item.location}
                      </div>
                    )}
                    {item.tip && (
                      <div className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                        <Lightbulb className="mt-0.5 h-3 w-3 shrink-0" />
                        {item.tip}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
