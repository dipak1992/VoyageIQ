"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BudgetItem, BudgetRange } from "@/types/trip";
import { Plane, Hotel, Utensils, Ticket, Bus, Package } from "lucide-react";

interface BudgetBreakdownProps {
  items: BudgetItem[];
  total: BudgetRange;
  userBudget: number;
}

const categoryIcons: Record<string, typeof Plane> = {
  flights: Plane,
  accommodation: Hotel,
  food: Utensils,
  activities: Ticket,
  transport: Bus,
  misc: Package,
};

const categoryColors: Record<string, string> = {
  flights: "bg-blue-100 text-blue-700",
  accommodation: "bg-purple-100 text-purple-700",
  food: "bg-orange-100 text-orange-700",
  activities: "bg-emerald-100 text-emerald-700",
  transport: "bg-cyan-100 text-cyan-700",
  misc: "bg-gray-100 text-gray-700",
};

export function BudgetBreakdown({ items, total, userBudget }: BudgetBreakdownProps) {
  const overBudget = total.realistic > userBudget;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Budget Breakdown</CardTitle>
          <Badge variant={overBudget ? "destructive" : "default"}>
            {overBudget ? "Over Budget" : "Within Budget"}
          </Badge>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-xs text-muted-foreground">Budget</p>
            <p className="text-lg font-bold text-emerald-600">${total.min.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Realistic</p>
            <p className="text-lg font-bold">${total.realistic.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Premium</p>
            <p className="text-lg font-bold text-amber-600">${total.premium.toLocaleString()}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item, i) => {
          const Icon = categoryIcons[item.category] || Package;
          const colorClass = categoryColors[item.category] || "bg-gray-100 text-gray-700";
          const pct = Math.round((item.amount.realistic / total.realistic) * 100);

          return (
            <div key={i} className="flex items-center gap-3">
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${colorClass}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium truncate">{item.label}</span>
                  <span className="text-sm font-semibold">${item.amount.realistic.toLocaleString()}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full ${colorClass.split(" ")[0]}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-0.5 flex justify-between text-[10px] text-muted-foreground">
                  <span>${item.amount.min.toLocaleString()} - ${item.amount.premium.toLocaleString()}</span>
                  <span>{pct}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
