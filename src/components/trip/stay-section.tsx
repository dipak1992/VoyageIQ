"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Accommodation } from "@/types/trip";
import { Star, MapPin } from "lucide-react";

interface StaySectionProps {
  accommodations: Accommodation[];
}

export function StaySection({ accommodations }: StaySectionProps) {
  if (accommodations.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Where to Stay</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {accommodations.map((acc, i) => (
          <div key={i} className="rounded-lg border p-4 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-semibold">{acc.name}</h4>
                <Badge variant="outline" className="mt-1 text-xs">{acc.type}</Badge>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">${acc.pricePerNight}</p>
                <p className="text-xs text-muted-foreground">/night</p>
              </div>
            </div>
            {acc.rating && (
              <div className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="text-sm font-medium">{acc.rating}</span>
              </div>
            )}
            {acc.neighborhood && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3 w-3" />
                {acc.neighborhood}
              </div>
            )}
            <p className="text-sm text-muted-foreground">{acc.whyRecommended}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
