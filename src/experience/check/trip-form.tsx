"use client";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Category, DraftCost, DraftField, Season, TripDraft } from "../contracts";
import { costNames } from "../adapters/decision-view";
import { costProblem, missingFields, priceHelp, validPrice } from "../adapters/trip-input";
import { dates, list, money, party, plural, toMinor } from "../format";
import { announce } from "../ui/announce";
import { Button } from "../ui/button";
import { Check, Chips, Segmented, Stepper } from "../ui/choice";
import { Notice } from "../ui/feedback";
import { focusInvalid } from "../ui/focus";
import { LiveForm } from "../ui/live-form";
import { Spoken } from "../ui/spoken";
import { CurrencyField, MoneyField, SelectField, TextField } from "../ui/field";
import { PartyPicker } from "./party-picker";

const names: Record<DraftField, string> = {
  country: "destination",
  days: "trip length",
  season: "time of year",
  origin: "departure city",
  people: "number of people",
  party: "children’s ages",
  rooms: "rooms",
  budget: "budget",
  prices: "corrected prices",
};
const budgetCovers = {
  total: { label: "Total for the whole trip", hint: "For everyone, including flights" },
  land: { label: "Total without flights", hint: "For everyone, once you arrive" },
  remaining: { label: "What you have left to spend", hint: "For everyone, after what you’ve already paid" },
};
export type Section = "where" | "when" | "who" | "budget";
const owner: Partial<Record<DraftField, Section>> = {
  country: "where",
  origin: "where",
  days: "when",
  season: "when",
  people: "who",
  party: "who",
  rooms: "who",
  budget: "budget",
};
/** The prices we can estimate, in the words the sentence uses. */
const estimated: Partial<Record<Category, string>> = {
  accommodation: "lodging",
  food: "food",
  activities: "activities",
  transport: "getting around",
};
/** The prices we never estimate. Asked for in the main form because they often decide the answer. */
const known: { category: Category; label: string; hint: string }[] = [
  { category: "flights", label: "Flights", hint: "Total for everyone" },
  { category: "airport_transfer", label: "Airport transfers", hint: "Both ways" },
  { category: "taxes", label: "Taxes and fees", hint: "City tax, resort fees" },
  { category:"accommodation",label:"Lodging",hint:"All rooms, entire stay" },
  { category:"food",label:"Food",hint:"Whole trip" },
  { category:"transport",label:"Local transport",hint:"Whole trip" },
  { category:"activities",label:"Activities",hint:"Whole trip" },
  { category:"emergency_buffer",label:"Safety cushion",hint:"Whole trip" },
  { category:"insurance",label:"Insurance",hint:"Whole trip" },
  { category:"guide",label:"Guides and porters",hint:"Whole trip" },
  { category:"other",label:"Other costs",hint:"Whole trip" },
  { category:"intercity",label:"Between stops",hint:"Whole trip, if applicable" },
  { category: "visa_permits", label: "Visas and permits", hint: "Enter 0 if none" },
];

/** One form for checking and planning. Answered sections collapse to a line. Only open questions ask for attention. */
export function TripForm({
  value: d,
  onValue,
  onSubmit,
  countries,
  submitLabel,
  busy,
  intro,
  understood,
  showPreferences,
  footnote,
  today,
  review = [],
  reconfirm = false,
}: {
  value: TripDraft;
  onValue: (d: TripDraft) => void;
  onSubmit: () => void;
  countries: string[];
  submitLabel: string;
  busy?: string;
  intro?: ReactNode;
  understood?: boolean;
  /** Parts to open because something the person wrote there wasn't understood. */
  review?: Section[];
  reconfirm?:boolean;
  showPreferences?: boolean;
  footnote?: ReactNode;
  today?: string;
}) {
  const missing = missingFields(d),
    form = useRef<HTMLFormElement>(null);
  const [tried, setTried] = useState(false),
    [asked, setAsked] = useState(""),
    [open, setOpen] = useState<Section[]>(() =>
      understood
        ? [...new Set([...missing.flatMap(m => owner[m] ?? []), ...review, ...(d.party.rooms ? [] : ["who" as const])])]
        : ["where", "when", "who", "budget"],
    );
  const set = (patch: Partial<TripDraft>) => onValue({ ...d, ...patch });
  const has = (f: DraftField) => tried && missing.includes(f);
  const unknownCountry = d.country.trim() && !countries.some(c => c.toLowerCase() === d.country.trim().toLowerCase());
  const nights = d.days ? d.days - 1 : undefined,
    // Set by a calculator. Changing the trip length goes back to a hotel every night.
    away = d.overnightAfterDays?.length ?? 0,
    inHotel = nights === undefined ? undefined : nights - away;

  function submit() {
    setTried(true);
    // Fixed until the next try, so it isn't read out again after every keystroke.
    setAsked(missing.length ? `Add your ${list(missing.map(m => names[m]))}` : "");
    if (!missing.length && !unknownCountry && !doubtful.length) return onSubmit();
    setOpen(o => [...new Set([...o, ...missing.flatMap(m => owner[m] ?? []), ...(unknownCountry ? ["where" as const] : [])])]);
    focusInvalid(() => form.current);
  }
  const section = (id: Section, title: string, summary: string, body: ReactNode) => {
    const isOpen = open.includes(id);
    return (
      <section aria-label={title} className="border-t border-line py-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className={cn(isOpen ? "st-heading" : "st-small text-ink-3")}>{title}</h2>
            {!isOpen && (
              <p className="mt-0.5 text-lg font-semibold leading-snug">
                <Spoken>{summary}</Spoken>
              </p>
            )}
          </div>
          {understood && (
            <Button
              kind={isOpen ? "text" : "secondary"}
              size="sm"
              aria-expanded={isOpen}
              aria-label={isOpen ? `Done with ${title.toLowerCase()}` : `Edit ${title.toLowerCase()}`}
              onClick={() => setOpen(o => (isOpen ? o.filter(x => x !== id) : [...o, id]))}
            >
              {isOpen ? "Done" : "Edit"}
            </Button>
          )}
        </div>
        {isOpen && <div className="mt-4">{body}</div>}
      </section>
    );
  };
  // Retyping a price passes through an empty field. Remember what was paid and what the price covers.
  const cleared = useRef(new Map<Category, DraftCost>());
  // Totals entered for another place, group or length may no longer be right. Ask once.
  const people = d.party.adults + d.party.children + d.party.infants;
  // Each price remembers the trip it was typed for. Typing it again, or saying it's right, updates that.
  const trip = { people, days:d.days, country:d.country, scope:JSON.stringify([d.scope,d.party,d.origin,d.places,d.startDate,d.overnightAfterDays]) },
    [typedFor, setTypedFor] = useState<Partial<Record<Category, typeof trip>>>(() =>
      Object.fromEntries(d.costs.map(c => [c.category, reconfirm ? {...trip,scope:""} : trip])),
    );
  const doubtful = d.costs.filter(c => {
    const was = typedFor[c.category];
    if (!was) return false;
    if (was.scope !== trip.scope) return true;
    const regrouped = was.people !== people || (was.days != null && was.days !== d.days);
    return (!!was.country && was.country !== d.country) || (regrouped && c.unit === "trip");
  });
  const was = doubtful[0] && typedFor[doubtful[0].category]!;
  const cost = (c: Category) => d.costs.find(x => x.category === c);
  const typical = Object.entries(estimated).flatMap(([c, name]) =>
      cost(c as Category) || d.unknown.includes(c as Category) ? [] : [name],
    ),
    blank = Object.entries(estimated).flatMap(([c, name]) => (d.unknown.includes(c as Category) ? [name] : []));
  const setCost = (category: Category, price: number | null) => {
    const before = cleared.current.get(category),
      rest = d.costs.filter(x => x.category !== category),
      old = cost(category) ?? (before?.currency === d.currency ? before : undefined);
    if (price == null && old) cleared.current.set(category, old);
    setTypedFor({ ...typedFor, [category]: trip });
    set({
      costs:
        price == null
          ? rest
          : [
              ...rest,
              {
                category,
                price,
                unit: old?.unit ?? "trip",
                paid: old?.example && !old.paymentEntered ? 0 : old?.paid ?? 0,
                currency: old?.currency ?? d.currency,
              },
            ],
      unknown: price == null && category in estimated
        ? [...new Set([...d.unknown, category])] : d.unknown.filter(u => u !== category),
    });
  };

  const price = (k: (typeof known)[number]) => (
    <MoneyField
      key={k.category}
      label={k.label}
      optional={k.category !== "flights"}
      hint={((c = cost(k.category)) =>
        [c && c.unit !== "trip" ? "Price per " + c.unit : k.hint,
          c?.example && "Example price",
          c?.estimateHigh!=null && (c.price===c.estimateHigh ? "Estimate" :
            "Estimate up to "+money(toMinor(c.estimateHigh,c.currency),c.currency)),
          c?.estimateHigh!=null && "Editing replaces the estimate with your price",
          c?.paid ? money(toMinor(c.paid,c.currency),c.currency)+" already paid" : "",
        ].filter(Boolean).join(". "))()}
      placeholder={k.category === "flights" ? "Not sure yet" : ""}
      currency={cost(k.category)?.currency ?? d.currency}
      value={cost(k.category)?.price ?? null}
      onValue={v => setCost(k.category, v)}
      error={((c = cost(k.category)) => c && (tried || Number.isNaN(c.price)) && costProblem(c))() || undefined}
    />
  );

  return (
    <LiveForm ref={form} onSubmit={submit}>
      {intro}
      {asked && missing.length > 0 && <Notice tone="error" live className="mb-5" title={asked} />}
      {section(
        "where",
        "Where",
        `${d.places.length ? d.places.join(" → ") + ", " : ""}${d.country} from ${d.origin}`,
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <TextField
              label="Going to"
              list="st-countries"
              autoComplete="off"
              placeholder="Country"
              value={d.country}
              error={has("country") ? "Enter a country" : tried && unknownCountry ? "Choose a country from the list" : undefined}
              onChange={e => set({ country: e.target.value, places: e.target.value === d.country ? d.places : [] })}
            />
            <datalist id="st-countries">
              {countries.map(c => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <TextField
            label="Leaving from"
            placeholder="City"
            autoComplete="address-level2"
            value={d.origin}
            error={has("origin") ? "Enter your departure city" : undefined}
            onChange={e => set({ origin: e.target.value })}
          />
          <Places key={d.country} value={d.places} days={d.days} onValue={places => set({ places })} />
        </div>,
      )}
      {section(
        "when",
        "When",
        `${plural(d.days ?? 0, "day")}${away ? `, ${plural(inHotel ?? 0, "hotel night")}` : ""}, ${d.startDate ? dates(d.startDate, d.days ?? 1) : d.season ? `in ${d.season}, dates open` : "dates open"}`,
        <div className="grid items-start gap-x-8 gap-y-2 sm:grid-cols-2">
          <div>
            <Stepper
              label="Days away"
              error={has("days") ? "Choose how many days." : undefined}
              note={nights === undefined ? "Count your travel days" : plural(nights, "night") + (away ? `, ${inHotel} in a hotel` : "")}
              min={1}
              max={60}
              value={d.days}
              unset="Choose"
              start={7}
              onValue={days => set({ days, overnightAfterDays: days===d.days ? d.overnightAfterDays : undefined })}
            />
          </div>
          <div>
            <TextField
              type="date"
              label="Start date"
              optional
              min={today}
              value={d.startDate ?? ""}
              onChange={e => set({ startDate: e.target.value || undefined, flexibleDates: !e.target.value || d.flexibleDates })}
              hint={d.startDate && d.days ? <Spoken>{dates(d.startDate, d.days)}</Spoken> : "Leave this open if you’re flexible"}
            />
            {!d.startDate && (d.country === "Nepal" || d.season) && (
              <SelectField
                label="Time of year"
                className="mt-4"
                value={d.season ?? ""}
                error={has("season") ? "Choose a time of year. It decides which routes are safe to suggest." : undefined}
                onChange={e => set({ season: (e.target.value || undefined) as Season | undefined })}
              >
                <option value="">Choose</option>
                <option value="spring">Spring, March to May</option>
                <option value="summer">Summer, June to August</option>
                <option value="fall">Fall, September to November</option>
                <option value="winter">Winter, December to February</option>
              </SelectField>
            )}
            {d.startDate && (
              <Check checked={d.flexibleDates} onChecked={flexibleDates => set({ flexibleDates })}>
                I can move these dates
              </Check>
            )}
          </div>
        </div>,
      )}
      {section(
        "who",
        "Who’s going",
        `${party(d.party)}${d.party.rooms ? `, ${plural(d.party.rooms, "room")}` : ""}`,
        <>
          {d.partyUnclear && (
            <Notice
              tone="caution"
              className="mb-2"
              title="Is this everyone?"
              action={
                <Button
                  size="sm"
                  kind="secondary"
                  data-error={has("people") ? "" : undefined}
                  onClick={() => set({ partyUnclear: undefined })}
                >
                  Yes, that’s right
                </Button>
              }
            >
              Who’s going? Set the numbers below.
            </Notice>
          )}
          <PartyPicker
            value={d.party}
            onValue={party =>
              // Choosing rooms or an age doesn’t answer who is going.
              set({
                party,
                partyUnclear:
                  d.partyUnclear &&
                  party.adults === d.party.adults &&
                  party.children === d.party.children &&
                  party.infants === d.party.infants
                    ? true
                    : undefined,
              })
            }
            nights={inHotel}
            showErrors={tried}
          />
        </>,
      )}
      {section(
        "budget",
        "Budget",
        d.budget
          ? `${money(toMinor(d.budget, d.currency), d.currency)} for ${d.party.adults + d.party.children + d.party.infants > 1 ? "everyone" : "the trip"}`
          : "",
        <div className="grid grid-cols-[1fr_7rem] gap-3 sm:max-w-md">
          <MoneyField
            label={budgetCovers[d.scope ?? "total"].label}
            value={d.budget}
            onValue={budget => set({ budget })}
            currency={d.currency}
            error={
              has("budget") && !d.budget && !Number.isNaN(d.budget)
                ? "Enter your budget"
                : d.budget != null && !validPrice(d.budget, d.currency)
                  ? priceHelp(d.currency)
                  : undefined
            }
            hint={budgetCovers[d.scope ?? "total"].hint}
          />
          <CurrencyField
            value={d.currency}
            // Entered prices keep their own currency. A price in dollars must not turn into the same number of yen.
            onValue={currency => set({ currency })}
          />
        </div>,
      )}
      <section aria-label="Prices you know" className="border-t border-line py-5">
        <h2 className="st-heading">Prices you already know</h2>
        <p className="mt-1 text-ink-2">
          {typical.length > 0 && `When available, we use undated USD planning profiles for ${list(typical)}. `}
          {blank.length > 0 &&
            `${blank.length > 1 ? "Prices" : "The price"} for ${list(blank)} ${blank.length > 1 ? "are" : "is"} still missing. `}
          We can’t estimate flights, so add a fare if you have one. You can also do this later.
        </p>
        {blank.length > 0 && (
          <Button
            size="sm"
            kind="secondary"
            className="mt-3"
            onClick={() => {
              set({ unknown: d.unknown.filter(c => !(c in estimated)) });
              announce("Typical prices will be used.");
            }}
          >
            Use typical prices for these
          </Button>
        )}
        {doubtful.length > 0 && (
          <Notice
            tone="caution"
            className="mt-4"
            title="Are these prices still right?"
            action={
              <>
                <Button
                  size="sm"
                  data-error={tried ? "" : undefined}
                  onClick={() => setTypedFor(Object.fromEntries(d.costs.map(c => [c.category, trip])))}
                >
                  Yes, keep them
                </Button>
                <Button
                  size="sm"
                  kind="secondary"
                  onClick={() => set({
                    costs: d.costs.filter(c => !doubtful.some(x => x.category === c.category)),
                    unknown: [...new Set([...d.unknown, ...doubtful.map(c => c.category).filter(c => c in estimated)])],
                  })}
                >
                  Clear them
                </Button>
              </>
            }
          >
            You entered{" "}
            {list(doubtful.map(c => `${costNames[c.category].toLowerCase()} at ${money(toMinor(c.price, c.currency), c.currency)}`))} for{" "}
            {was.country && was.country !== d.country && `${was.country}, `}
            {plural(was.people, "person", "people")}
            {was.days ? ` and ${plural(was.days, "day")}` : ""}. Your trip has changed since then.
          </Notice>
        )}
        {d.costs.some(c=>c.estimateHigh!=null) && <p className="mt-3 text-ink-2">
          Calculator estimates are totals for this trip. Enter a confirmed total to replace an estimate.
        </p>}
        <div className="mt-4 sm:max-w-md">{price(known[0])}</div>
        <details className="group mt-3" open={known.slice(1).some(k => cost(k.category)) || undefined}>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-sea underline underline-offset-4">
            Edit lodging, food and other costs
          </summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">{known.slice(1).map(price)}</div>
        </details>
      </section>
      {showPreferences && (
        <section aria-label="Preferences" className="space-y-6 border-t border-line py-5">
          <Segmented
            label="Pace"
            value={d.pace}
            onValue={pace => set({ pace })}
            options={[
              { value: "relaxed", label: "Relaxed" },
              { value: "moderate", label: "Balanced" },
              { value: "packed", label: "Full" },
            ]}
          />
          <Chips
            label="Interests"
            hint="(optional)"
            value={d.interests}
            onValue={interests => set({ interests })}
            options={["Food", "Culture", "Nature", "Beaches", "History", "Family activities", "Shopping", "Nightlife"]}
          />
        </section>
      )}
      <div className="border-t border-line pt-6">
        <Button type="submit" busy={busy} className="w-full sm:w-auto sm:min-w-56">
          {submitLabel}
        </Button>
        {footnote && <p className="st-small mt-3 text-ink-3">{footnote}</p>}
      </div>
    </LiveForm>
  );
}

/** Up to three stops, in order. Matches the engine limit. */
function Places({ value, days, onValue }: { value: string[]; days: number | null; onValue: (v: string[]) => void }) {
  const rows = value.length ? value : [""],
    limit = Math.min(3, days ?? 3);
  const change = (i: number, s: string) =>
    onValue(
      rows
        .map((r, j) => (j === i ? s : r))
        .filter((r, j) => r || j === 0)
        .filter((r, _, all) => all.length > 1 || r),
    );
  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="grid gap-3 sm:grid-cols-3">
        {rows.map((r, i) => (
          <TextField
            key={i}
            label={rows.length > 1 ? `Stop ${i + 1}` : "City or region"}
            optional={rows.length === 1}
            value={r}
            onChange={e => change(i, e.target.value)}
          />
        ))}
      </div>
      {rows.length < limit && rows.every(Boolean) && (
        <Button kind="text" size="sm" onClick={() => onValue([...rows, " "])}>
          Add another stop
        </Button>
      )}
      {rows.length > 1 && (
        <Button kind="text" size="sm" onClick={() => onValue(rows.slice(0, -1))}>
          Remove last stop
        </Button>
      )}
    </div>
  );
}
