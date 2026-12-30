"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Restaurant } from "@/types/trip";
import { MapPin } from "lucide-react";

interface FoodSectionProps {
  restaurants: Restaurant[];
}

const priceLevelLabel: Record<number, string> = {
  1: "$",
  2: "$$",
  3: "$$$",
  4: "$$$$",
};

export function FoodSection({ restaurants }: FoodSectionProps) {
  if (restaurants.length === 0) return <p className="p-4">No verified restaurant details available. Check local listings directly.</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Where to Eat</CardTitle>
        <p className="text-sm">Unverified planning suggestions. Check prices and availability directly.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {restaurants.map((r, i) => (
          <div key={i} className="rounded-lg border p-4 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-semibold">{r.name}</h4>
                <div className="mt-1 flex gap-2">
                  <Badge variant="outline">{r.cuisine}</Badge>
                  <Badge variant="secondary">{r.meal}</Badge>
                </div>
              </div>
              <span className="text-lg font-bold text-emerald-600">
                {priceLevelLabel[r.priceLevel] || "$$"}
              </span>
            </div>
            {r.neighborhood && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3 w-3" />
                {r.neighborhood}
              </div>
            )}
            <p className="text-sm text-muted-foreground">{r.whyRecommended}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
