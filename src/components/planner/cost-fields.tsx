"use client";
import { note } from "@/lib/measurement/browser";

import { useState } from "react";
import { categories, labels, type Category } from "@/lib/decision/categories";
import type { Details } from "@/lib/decision/contract";
import { currencies, type Currency } from "@/lib/decision/money";

export function useCosts() {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [details, setDetails] = useState<Details>({});
  const [kids, setKids] = useState(0);
  const [date, setDate] = useState("");
  return { currency, setCurrency, details, setDetails, kids, setKids, date, setDate };
}

const field = "block w-full min-w-0 rounded-lg border border-slate-400 bg-white p-2 mt-1";
export function CostFields({ form, country = false }: { form: ReturnType<typeof useCosts>; country?: boolean }) {
  const { details: d, currency } = form;
  const update = (change: Partial<Details>) => form.setDetails({ ...d, confirmed: false, ...change });
  const costs = d.costs ?? [];
  const excluded = d.excluded ?? [];
  function edit(category: Category, key: "price" | "paid", value: string) {
    if (value && key === "price") note("expense_confirmation_started");
    const rows = costs.filter(c => c.category !== category);
    const old = costs.find(c => c.category === category);
    if (value !== "" || key === "paid") {
      rows.push({ category, currency, unit: "trip", paid: 0, price: 0, ...old, [key]: Number(value) });
    }
    update({ costs: rows, unknown: value && key === "price" ? d.unknown?.filter(c => c !== category) : d.unknown });
  }
  return <div className="space-y-3 text-sm text-slate-900">
    <div className="grid grid-cols-2 gap-3">
      <label>Budget currency
        <select className={field} value={currency} onChange={e => {
          form.setCurrency(e.target.value as Currency);
          update({});
        }}>{currencies.map(c => <option key={c}>{c}</option>)}</select>
      </label>
      <label>Budget covers
        <select className={field} value={d.scope ?? "total"} onChange={e => update({ scope: e.target.value as Details["scope"] })}>
          <option value="total">Total trip</option><option value="land">Land only</option><option value="remaining">Still to pay</option>
        </select>
      </label>
      <label>Transport
        <select className={field} value={d.mode ?? "air"} onChange={e => update({ mode: e.target.value as Details["mode"] })}>
          <option value="air">Flying</option><option value="ground">Ground travel</option><option value="local">Already there</option>
        </select>
      </label>
      <label>Rooms
        <input className={field} type="number" placeholder="Unknown" min={1} max={20} value={d.rooms ?? ""}
          onChange={e => update({ rooms: Number(e.target.value) || undefined })} />
      </label>
    </div>
    <details className="rounded-xl border p-3">
      <summary className="cursor-pointer font-semibold">Party, dates and expense details</summary>
      <p className="my-3">{country ? "Infants are added to adults and children." : "Children and infants count toward total travelers."} Enter local dates. Blank dates are flexible.</p>
      <div className="grid grid-cols-2 gap-3">
        {!country && <label>Children<input className={field} type="number" min={0} max={19} value={form.kids} onChange={e => form.setKids(Number(e.target.value))} /></label>}
        <label>Infants<input className={field} type="number" min={0} max={19} value={d.infants ?? 0} onChange={e => update({ infants: Number(e.target.value) })} /></label>
        {!country && <label>Departure<input className={field} type="date" value={form.date} onChange={e => form.setDate(e.target.value)} /></label>}
        <label>Return<input className={field} type="date" value={d.returnDate ?? ""} onChange={e => update({ returnDate: e.target.value || undefined })} /></label>
        <label>Check-in<input className={field} type="date" value={d.checkIn ?? ""} onChange={e => update({ checkIn: e.target.value || undefined })} /></label>
        <label>Check-out<input className={field} type="date" value={d.checkOut ?? ""} onChange={e => update({ checkOut: e.target.value || undefined })} /></label>
        <label>Flight type<select className={field} value={d.flightType ?? "return"} onChange={e => update({ flightType: e.target.value as Details["flightType"] })}>
          <option value="return">Return</option><option value="one-way">One-way</option>
        </select></label>
        <label>Cabin<input className={field} value={d.cabin ?? ""} placeholder="Unknown" maxLength={40} onChange={e => update({ cabin: e.target.value || undefined })} /></label>
        <label>Daily rest (minutes)<input className={field} type="number" min={0} max={1440} value={d.restMinutes ?? ""} onChange={e => update({ restMinutes: Number(e.target.value) || undefined })} /></label>
        <label>Lodging<select className={field} value={d.comfort ?? "standard"} onChange={e => update({ comfort: e.target.value as Details["comfort"] })}>
          <option value="standard">Full range</option><option value="economy">Economy</option><option value="comfort">Comfort</option>
        </select></label>
      </div>
      <label className="mt-3 block"><input type="checkbox" checked={d.locked?.includes("accommodation") ?? false}
        onChange={e => update({ locked: e.target.checked ? ["accommodation"] : [] })} /> Keep lodging unchanged</label>
      <p className="my-3">Enter confirmed totals for everyone across all stops, including amounts paid. Leave unknown prices blank. Exclude only costs outside your budget. Changing budget currency keeps existing prices in their original currency.</p>
      {categories.map(category => {
        const cost = costs.find(c => c.category === category);
        return <fieldset className="my-3 border-t py-2" key={category}>
          <legend className="font-medium">{labels[category]} · {cost?.currency ?? currency}</legend>
          <div className="grid grid-cols-2 gap-2">
            <label>Total<input type="number" min={0} step={cost?.currency === "JPY" || (!cost && currency === "JPY") ? 1 : 0.01} className={field}
              value={cost?.price ?? ""} onChange={e => edit(category, "price", e.target.value)} /></label>
            <label>Paid<input disabled={!cost} type="number" min={0} max={cost?.price} step={cost?.currency === "JPY" ? 1 : 0.01}
              className={field} value={cost?.paid || ""} onChange={e => edit(category, "paid", e.target.value)} /></label>
          </div>
          <label className="mt-2 block"><input type="checkbox" checked={excluded.includes(category)}
            onChange={e => update({ excluded: e.target.checked ? [...excluded, category] : excluded.filter(c => c !== category) })} /> Exclude {labels[category].toLowerCase()}</label>
        </fieldset>;
      })}
    </details>
    <label className="block"><input type="checkbox" checked={!!d.confirmed} onChange={e => update({ confirmed: e.target.checked })} /> I confirm the party, dates or flexibility, room needs, budget and expenses. Leave unchecked for a partial estimate.</label>
  </div>;
}
