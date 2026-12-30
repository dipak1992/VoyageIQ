"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DestinationResult } from "@/types/trip";
import { AlertTriangle, CalendarDays, ChevronRight, CloudSun, MapPin, Plane, ShieldCheck, Users } from "lucide-react";
import { getContinentImage } from "@/lib/unsplash";
import { motion } from "@/components/ui/motion";
import Image from "next/image";

interface DestinationCardProps {
  destination: DestinationResult;
  onSelect: (slug: string) => void;
}

export function DestinationCard({ destination, onSelect }: DestinationCardProps) {
  const d = destination;
  const signals = d.decisionSignals;

  return (
    <motion.div
      className="min-w-0 [overflow-wrap:anywhere]"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
      whileHover={{ y: -4 }}
    >
    <Card className="group overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 transition-all hover:shadow-xl hover:ring-blue-200">
      {/* Destination Image */}
      <div className="relative flex min-h-52 items-end overflow-hidden bg-slate-900">
        <Image
          src={d.imageUrl?.startsWith("/art/")?d.imageUrl:getContinentImage(d.continent)}
          alt={`${d.name}, ${d.country}`}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
        <div className="relative w-full bg-slate-950/70 p-4">
          <div>
            <Badge variant="secondary" className="mb-2 bg-white/90 text-[13px] font-semibold">
              {d.nepalWarnings ? "Route example" : "#" + d.rank + " Pick"}
            </Badge>
            <h3 className="text-2xl font-bold text-white drop-shadow">{d.name}</h3>
            <div className="flex items-center gap-1 text-[15px] text-white">
              <MapPin className="h-4 w-4" />
              <span>{d.country}</span>
            </div>
          </div>
        </div>
      </div>

      <p className="bg-slate-50 px-4 py-3">Stop {d.rank} · {d.daysAllocated} days</p>

      <CardContent className="space-y-4 p-6">

        <div className="grid grid-cols-2 gap-2 text-sm">
          {[
            { icon: Plane, label: "Ease", value: signals.travelEaseLabel },
            ...(d.nepalWarnings ? [{ icon: CloudSun, label: "Example month", value: signals.bestMonth }] : []),
            { icon: CalendarDays, label: "Stop duration", value: d.daysAllocated + " days" },
            { icon: ShieldCheck, label: "Visa", value: signals.visaComplexity },
            { icon: Plane, label: "Airport", value: signals.airportTransferLabel },
            { icon: AlertTriangle, label: "Stress", value: signals.stressLevel },
            { icon: Users, label: "Family", value: signals.familyRealityLabel },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <p className="mt-1 font-bold text-slate-900">{value}</p>
            </div>
          ))}
        </div>

        {/* Explanation */}
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {d.explanation}
        </p>

        <div className="grid gap-2 rounded-2xl bg-slate-50 p-3 text-sm">
          <div>
            <p className="font-bold text-slate-900">Best for</p>
            <p className="mt-1 text-slate-600">{signals.bestFor.join(", ") || "your selected interests"}</p>
          </div>
          <div>
            <p className="font-bold text-slate-900">Watch out for</p>
            <p className="mt-1 text-slate-600">{signals.watchOutFor[0]}</p>
          </div>
          <div>
            <p className="font-bold text-slate-900">Costs travelers forget</p>
            <p className="mt-1 text-slate-600">Check transfers, entry fees and taxes in your trip breakdown.</p>
          </div>
          <div>
            <p className="font-bold text-slate-900">Better if</p>
            <p className="mt-1 text-slate-600">{signals.betterIf[0]}</p>
          </div>
        </div>

        <Button
          onClick={() => onSelect(d.destinationSlug)}
          className="h-auto w-full whitespace-normal py-2 group-hover:shadow-md"
        >
          View Reality Check
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
    </motion.div>
  );
}
