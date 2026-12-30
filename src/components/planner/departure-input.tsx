"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapPin } from "lucide-react";

interface DepartureInputProps {
  city: string;
  onCityChange: (value: string) => void;
}

export function DepartureInput({ city, onCityChange }: DepartureInputProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="departure-city" className="text-sm font-medium">Departing from</Label>
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="departure-city" value={city}
          onChange={(e) => onCityChange(e.target.value)}
          placeholder="New York, London, Tokyo..."
          className="pl-10"
        />
      </div>
    </div>
  );
}
