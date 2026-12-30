// Classifies every engine line by where its price came from and what still needs checking.
// Nothing here changes an amount. No default expiry period exists: policies come from the caller.
import type { Category } from "@/lib/decision/categories";
import { labels } from "@/lib/decision/categories";
import type { Decision, Line } from "@/lib/decision/engine";
import { convert, type Currency, type Range, type Rate } from "@/lib/decision/money";
import type { Booking, DateLabel, PriceEvidence, SourceType } from "./contracts";
import { country, isCountry, plain, sameTown } from "./geography";
import { issue, tidy, type Issue } from "./issues";
import { isCustomerEstimate } from "./pricing";
import { daysBetween, parseLabel } from "./time";

export type PriceKind = Exclude<SourceType, "provider_fact">;
/** "current" is only ever used with proof: an unexpired quote or a policy the caller supplied. */
export type Freshness = "current" | "expired" | "stale" | "unproven" | "not_applicable";
export type FreshnessPolicy = {
  /** Longest acceptable age in days for each kind. Leave a kind out when no verified rule exists. */
  maxAgeDays?: Partial<Record<PriceKind, number>>;
  /** Categories whose price depends on the travel dates. */
  dateDependent?: Category[];
};
export const defaultDateDependent: Category[] = ["flights", "accommodation", "intercity", "airport_transfer", "activities", "guide"];
const partyDependent: Category[] = ["flights", "accommodation", "food", "intercity", "activities", "visa_permits", "insurance", "guide"];

export type ClassifiedPrice = {
  /** "flights", or "accommodation@1" for the second stop. */
  id: string;
  category: Category; stop?: number; label: string;
  kind: PriceKind; kindLabel: string;
  included: boolean;
  /** The customer typed this amount, whatever other evidence says about it. */
  entered: boolean;
  /** Trip currency. Null while the price or exchange rate is missing. Zero is a real amount. */
  amount: Range | null;
  original: { range: Range; currency: Currency } | null;
  explicitZero: boolean;
  /** In the original currency, so it survives a missing exchange rate. */
  paid: { minor: number; currency: Currency } | null;
  /** In the trip currency. Null when a payment cannot be converted. */
  paidConverted: number | null;
  protected: boolean;
  /** True only for amounts tied to a booking the customer confirmed. */
  reservation: boolean;
  freshness: Freshness;
  evidenceId?: string; observedOn?: DateLabel; reference?: string;
  assumptions: string[];
  covers: string[];
  /** Amounts the customer booked or paid that this total does not use. Null when the amount itself is in doubt. The total is never replaced. */
  disputedBy?: Dispute[];
};
export type Dispute = {
  evidenceId: string; amount: Range | null; currency: Currency;
  /** What the total uses for the same costs, in the line's currency, when that is more than this one line. */
  uses?: Range;
  /** The amount covers only some of the stops, so the real cost is at least this much. */
  atLeast?: true;
  /** What is left once a booking the customer cancelled is taken out. No refund is assumed. */
  cancelled?: true;
  /** An issue already explains it, and the amount is only what the cost could reach. */
  noted?: true;
};
/** A booking or payment in a category the total does not have at all. */
export type Unlisted = { category: Category; evidence: string[]; amounts: { amount: Range | null; currency: Currency | null }[] };
export type EvidenceSummary = {
  quality: "confirmed" | "mixed" | "estimated" | "incomplete" | "example";
  needsReview: boolean;
  known: string[]; assumed: string[]; missing: string[]; stale: string[];
  paid: string[]; unverified: string[]; conflicts: string[]; examples: string[];
  unlisted?: Unlisted[];
  /** The customer recorded more payments than this budget counts as paid. */
  paidMore?: { /** Empty when a booking could belong to several costs. */ ids: string[]; counted: number; recorded: number; /** Everything it might be, when a booking does not say what it paid for. */ upTo: number };
  /** Payments the customer recorded in a currency with no rate. */
  paidForeign?: { minor: number; currency: Currency }[];
  /** Payments for costs this budget leaves out. */
  paidOutside?: { category: Category; label: string; minor: number; currency: Currency }[];
};
const kindLabels: Record<PriceKind, string> = {
  customer_booking: "Your booking", customer_actual: "Amount you entered", customer_estimate: "Your estimate",
  planning_estimate: "Typical planning range", historical_reference: "Past price", provider_quote: "Provider quote",
  fictional_example: "Fictional example", unknown: "No price yet",
};
/** For sentences such as "your flight price". */
export const nouns: Record<Category, string> = { flights: "flight", accommodation: "hotel", food: "food", transport: "local transport", intercity: "intercity travel",
  activities: "activity", airport_transfer: "airport transfer", taxes: "tax and fee", visa_permits: "entry and permit", insurance: "insurance",
  emergency_buffer: "contingency", other: "other", guide: "guide" };
const an = (what: string) => (/^[aeiou]/.test(what) ? "an " : "a ") + what;
const firmSources: SourceType[] = ["customer_booking", "customer_actual"];
const customer: SourceType[] = ["customer_booking", "customer_actual", "customer_estimate"];

/** The costs a booking of each kind can belong to. A hop is a flight between two stops. Rail is a train between cities, when the plan prices that travel. */
type Paid = Pick<Booking, "id" | "type" | "paid" | "status"> & { hop?: boolean; /** Which stop it is at, counted from 0. */ stop?: number; /** The days it covers. */ dates?: { from: DateLabel; to: DateLabel } };
const pricedAs = { flight: ["flights"], hop: ["intercity", "flights"], stay: ["accommodation"], restaurant: ["food"], activity: ["activities", "guide"],
  train: ["intercity", "transport", "airport_transfer"], rail: ["intercity"], transfer: ["airport_transfer", "transport", "intercity"] } satisfies Record<string, Category[]>;
type Priced = keyof typeof pricedAs;

export type PriceContext = {
  decision: Decision;
  /** Categories priced from customer estimates, from priceTrip. */
  estimated?: Category[];
  evidence?: PriceEvidence[];
  /** The plan's bookings. What was paid for them can prove that the total is too low. */
  bookings?: Paid[];
  policy?: FreshnessPolicy;
  /** More exchange rates, for records in a currency that no cost uses. They never change the total. */
  rates?: Rate[];
  /** Offset timestamp chosen by the caller. */
  now: string;
  travel: { from?: DateLabel; to?: DateLabel };
  locked?: Category[];
  /** The previous revision, so older prices are reviewed when the trip moves. */
  previous?: { from?: DateLabel; to?: DateLabel; travelers: number; rooms: number; stops: string[] };
};

const offset = /T.*(Z|[+-]\d\d:\d\d)$/;
const same = (a: Range, b: Range) => a.low === b.low && a.high === b.high;
export const priceId = (l: Pick<Line, "category" | "stop">) => l.category + (l.stop === undefined ? "" : "@" + l.stop);

/** The evidence that describes this line. Amounts must match exactly before a non-customer source is accepted. */
/** On a one-stop trip, a price for the stop is a price for the trip. */
const stopOf = (e: PriceEvidence, d: Decision) => d.allocations.length === 1 && !e.stop ? undefined : e.stop;
const rank = (s: string) => customer.includes(s as SourceType) ? customer.indexOf(s as SourceType) : customer.length;
/** The included lines that share a cost with this one: lodging priced stop by stop, for example. */
const siblings = (line: Line, d: Decision) => line.stop === undefined ? [line] : d.lines.filter(l => l.category === line.category && l.included && l.stop !== undefined);
const isFirm = (e: PriceEvidence) => firmSources.includes(e.source);
const total = (all: Range[]): Range => ({ low: all.reduce((n, r) => n + r.low, 0), high: all.reduce((n, r) => n + r.high, 0) });
function match(line: Line, estimated: boolean, all: PriceEvidence[], decision: Decision): PriceEvidence | undefined {
  const fits = all.filter(e => {
    if (e.category !== line.category || (stopOf(e, decision) !== undefined && e.stop !== line.stop)) return false;
    // A price for the whole trip is not the price of one stop, even when the numbers happen to agree.
    if (e.amount && stopOf(e, decision) === undefined && siblings(line, decision).length > 1) return false;
    if (!line.original) return false;
    // An amount without a currency cannot be matched to anything.
    if ((e.currency || e.amount) && e.currency !== line.currency) return false;
    if (e.amount && !same(e.amount, line.original)) return false;
    if (line.source === "customer" || isCustomerEstimate(line)) {
      if (e.source === "unknown" || e.source === "provider_fact") return false;
      if (estimated) return e.source === "customer_estimate" || (!!e.amount && !["customer_booking", "customer_actual"].includes(e.source));
      return customer.includes(e.source) || !!e.amount;
    }
    if (line.source === "provider") return e.source === "provider_quote";
    return e.source === "planning_estimate" || e.source === "historical_reference";
  });
  // The customer's own record comes before any quote for the same amount, and a booking before a guess. Then newest, then id.
  // One that states its amount says more than one that does not.
  return fits.sort((a, b) => rank(a.source) - rank(b.source) || Number(!a.amount) - Number(!b.amount) || (b.observedOn ?? "").localeCompare(a.observedOn ?? "") || a.id.localeCompare(b.id))[0];
}
function kindOf(line: Line, estimated: boolean, e?: PriceEvidence): PriceKind {
  if (line.example) return "fictional_example";
  if (!line.original) return "unknown";
  if (e) return e.source as PriceKind;
  if (line.source === "provider") return "provider_quote";
  if (line.source === "customer" || isCustomerEstimate(line)) return estimated ? "customer_estimate" : "customer_actual";
  return line.source === "reference" ? "historical_reference" : "planning_estimate";
}

/** Prices that may cover part of a trip. Their dates must fall inside it. Other prices must match the whole trip. */
const partial: Category[] = ["food", "transport", "activities", "intercity", "airport_transfer", "guide", "visa_permits", "taxes", "other"];
const within = (d: { from: DateLabel; to: DateLabel }, travel: PriceContext["travel"]) => !!travel.from && !!travel.to && d.from >= travel.from && d.to <= travel.to && d.from <= d.to;
function datesDiffer(e: PriceEvidence, travel: PriceContext["travel"], decision: Decision) {
  const d = e.travelDates;
  if (!d) return false;
  if (!travel.from || !travel.to) return true;
  // After a night flight the hotel starts a day later. It still covers every night the trip pays for.
  if (e.category === "accommodation" && stopOf(e, decision) === undefined && within(d, travel) && daysBetween(d.from, d.to) === decision.nights) return false;
  return stopOf(e, decision) !== undefined || partial.includes(e.category) ? d.from < travel.from || d.to > travel.to || d.from > d.to : d.from !== travel.from || d.to !== travel.to;
}
/** Evidence naming a place off the route, or leaving out a stop it should cover, is for another trip. */
function placesDiffer(e: PriceEvidence, line: Line, decision: Decision) {
  if (!e.places?.length) return false;
  const home = plain(decision.flight.origin);
  // "Dallas, TX" and "Lisbon, Portugal" name the same places as "Dallas" and "Lisbon".
  const short = (p: string) => { const [city, ...rest] = p.split(",").map(x => x.trim()); return rest.length && (plain(city) === home || decision.allocations.some(a => sameTown(a.name, city, a.country) && country(a.country) === country(rest[rest.length - 1]))) ? city : p; };
  const local = (p: string) => decision.allocations.find(a => sameTown(a.name, p, a.country))?.name ?? p;
  const places = e.places.map(short).map(local).map(p => decision.allocations.some(a => country(a.country) === country(p)) ? country(p) : plain(p)), stops = decision.allocations.map(a => [plain(a.name), country(a.country)]);
  // "Portugal" covers every Portuguese stop only when no Portuguese city is named.
  const covered = ([city, land]: string[] = ["", ""]) => places.includes(city) || (places.includes(land) && !stops.some(s => s[1] === land && places.includes(s[0]))), known = [home, ...stops.flat()];
  // A fare from home may also name the city where the group changes planes.
  if (!(line.category === "flights" && places.includes(known[0])) && places.some(p => !known.includes(p))) return true;
  const at = line.stop ?? e.stop;
  if (at !== undefined) return !covered(stops[at]);
  return ["accommodation", "intercity"].includes(line.category) ? !stops.every(s => covered(s)) : !stops.some(s => covered(s));
}

/** The same record delivered twice, or saved again with a later check, is one record. A resent quote replaces its older copy. Customer records that share an id and differ are in doubt. */
function unique(all: PriceEvidence[]): PriceEvidence[] {
  const byId = new Map<string, PriceEvidence[]>();
  const text = (v: unknown): string => v && typeof v === "object" ? Array.isArray(v) ? `[${v.map(text)}]` : `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => k + ":" + text(x))}}` : JSON.stringify(v);
  const key = (e: PriceEvidence) => text({ ...e, observedOn: undefined, verification: undefined, reference: undefined, assumptions: undefined, cancellation: undefined });
  for (const e of all) byId.set(e.id, [...(byId.get(e.id) ?? []), e]);
  return [...byId.values()].flatMap(list => {
    if (list.length === 1) return list;
    const newest = list.reduce((a, b) => (b.observedOn ?? "") > (a.observedOn ?? "") || ((b.observedOn ?? "") === (a.observedOn ?? "") && text(b) > text(a)) ? b : a);
    if (new Set(list.map(key)).size === 1) {
      const ended = list.filter(e => e.cancellation).sort((a, b) => a.cancellation!.on < b.cancellation!.on ? 1 : -1)[0]?.cancellation;
      // A copy saved after the cancellation without it means the booking is live again.
      const live = !ended || list.some(e => !e.cancellation && !!e.observedOn && e.observedOn > ended.on);
      const verification = (["conflicting", "verified", "unverified"] as const).find(v => list.some(e => e.verification === v))!;
      return [{ ...newest, verification, cancellation: live ? undefined : ended }];
    }
    return list.every(e => e.source === "provider_quote") && list.filter(e => e.observedOn === newest.observedOn).length === 1 ? [newest] : list.map(e => ({ ...e, verification: "conflicting" as const }));
  });
}
/** Only an explicit, dated confirmation cancels a booking. */
const cancelled = (e: PriceEvidence, today: string) => !!e.cancellation && ["customer", "provider"].includes(e.cancellation.confirmedBy) && !!parseLabel(e.cancellation.on)?.dated && (daysBetween(e.cancellation.on, today) ?? -9) >= -1;

export function classifyPrices(ctx: PriceContext): { prices: ClassifiedPrice[]; issues: Issue[]; summary: EvidenceSummary } {
  const { decision, policy = {}, now, travel, previous } = ctx;
  /** Lodging that names one city on the route belongs to that stop. */
  const placed = (e: PriceEvidence): PriceEvidence => {
    if (e.stop !== undefined || e.category !== "accommodation" || e.places?.length !== 1 || decision.allocations.length < 2) return e;
    const at = decision.allocations.flatMap((a, i) => sameTown(a.name, e.places![0].split(",")[0].trim(), a.country) ? [i] : []);
    return at.length === 1 ? { ...e, stop: at[0] } : e;
  };
  const supplied = unique(ctx.evidence ?? []).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  const nowMs = Date.parse(now);
  if (!offset.test(now) || !Number.isFinite(nowMs)) throw Error("Supply the current time with an offset");
  const today = new Date(nowMs).toISOString().slice(0, 10), live = supplied.filter(e => !cancelled(e, today)).map(placed);
  /* A booking at a stop the total does not price, such as the last stop of a trip with no night there. */
  const orphan = (e: PriceEvidence) => isFirm(e) && !decision.lines.some(l => l.category === e.category && (l.stop === undefined ? stopOf(e, decision) === undefined || e.stop! < decision.allocations.length : stopOf(e, decision) === undefined || l.stop === e.stop));
  const refunds = supplied.filter(e => e.source === "customer_actual" && !!e.amount && cancelled(e, today)).map(placed);
  const orphans = [...live, ...refunds].filter(orphan), evidence = live.filter(e => !orphans.includes(e));
  const rates = [...decision.lines.flatMap(l => l.rate ? [l.rate] : []), ...(ctx.rates ?? [])];
  const inTrip = (r: Range, currency: Currency): Range | null => { const low = convert({ currency, minor: r.low }, decision.currency, rates)?.minor, high = convert({ currency, minor: r.high }, decision.currency, rates)?.minor; return low === undefined || high === undefined ? null : { low, high }; };
  const dateDependent = policy.dateDependent ?? defaultDateDependent;
  const issues: Issue[] = [];
  const conflicts: string[] = [];

  const active = evidence.filter(isFirm), ended = supplied.filter(e => isFirm(e) && cancelled(e, today) && e.amount);
  type Compared = { e: PriceEvidence; ids: string[]; amount: Range | null; atLeast?: true; uses?: Range };
  /** A ticket or room for part of the group or part of the trip can be one piece of the total. */
  const piece = (e: PriceEvidence, line: Line) => e.verification !== "conflicting" && (!e.travelDates || within(e.travelDates, travel)) &&
    !placesDiffer(e, line.category === "flights" ? line : { ...line, category: "other" }, decision) && (!e.party || e.party.travelers <= decision.party.travelers);
  /** A payment for the same amount as a booking, or as all of them together, is that booking being paid. */
  const extra = (pays: PriceEvidence[], books: PriceEvidence[]) => {
    const open = [...books], sum = books.length && books.every(b => b.amount && b.currency === books[0].currency) ? total(books.map(b => b.amount!)) : null;
    return pays.filter(p => { if (!p.amount) return false; if (sum && p.currency === books[0].currency && same(p.amount, sum)) return false; const i = open.findIndex(b => b.amount && b.currency === p.currency && same(b.amount, p.amount!)); if (i >= 0) open.splice(i, 1); return i < 0; });
  };
  /** Bookings and payments that add up to exactly this amount. */
  const addsUp = (all: PriceEvidence[], line: Line, uses: Range) => all.length > 0 && all.every(e => e.amount && e.currency === line.currency && piece(e, line)) && same(total(all.map(e => e.amount!)), uses) &&
    (all.length === 1 || all.some(e => !e.party) || all.reduce((n, e) => n + e.party!.travelers, 0) >= decision.party.travelers);
  /** The customer's records for the same costs as this line, and what the total uses for them. Whole-trip records meet stop-by-stop lines once, at the first line. */
  const share = (line: Line) => {
    const group = siblings(line, decision), split = group.length > 1, first = group[0] === line;
    const uses = split && first && group.every(l => l.original && l.currency === line.currency) ? total(group.map(l => l.original!)) : undefined;
    const mine = (e: PriceEvidence) => e.category === line.category && (line.stop === undefined || (stopOf(e, decision) === undefined ? !split || first : e.stop === line.stop));
    return { split, first, uses, mine };
  };
  /** Evidence that can be compared with a line. The customer's prices for separate stops are added up when the line covers them all. */
  const records = (line: Line): Compared[] => {
    const { split, uses, mine } = share(line), all = evidence.filter(e => e.category === line.category && e.amount);
    const whole = (e: PriceEvidence) => stopOf(e, decision) === undefined;
    // Separate tickets or rooms that add up to the total do not dispute it.
    const firm = active.filter(e => mine(e) && e.amount), booked = firm.filter(e => e.source === "customer_booking");
    const settled = line.original ? [firm, booked].find(set => set.length > 1 && addsUp(set, line, uses && set.some(whole) ? uses : line.original!)) ?? [] : [];
    const here = all.filter(e => mine(e) && (line.stop !== undefined || whole(e)) && !settled.includes(e) && (e.source !== "customer_actual" || !line.original || e.verification === "conflicting"))
      .map((e): Compared => ({ e, ids: [e.id], amount: e.verification === "conflicting" ? null : e.amount!, ...(split && whole(e) ? { uses } : {}) }));
    if (line.stop !== undefined) return here;
    if (settled.length) return here;
    const stops = decision.allocations.map((_, i) => all.filter(e => !whole(e) && e.stop === i && customer.includes(e.source)).sort((a, b) => rank(a.source) - rank(b.source) || (b.observedOn ?? "").localeCompare(a.observedOn ?? "")));
    // Every booking at a stop is a cost. Of the amounts typed in for it, the newest counts, unless the total itself is newer.
    const sure = stops.map(list => { const own = list.filter(e => e.source === "customer_booking"); return own.length || line.original ? own : list.filter(e => e.source === "customer_actual" && !(line.asOf && e.observedOn && e.observedOn < line.asOf.slice(0, 10))).slice(0, 1); });
    const parts = sure.some(x => x.length) ? sure : stops.map(list => list.filter(e => e.source === "customer_estimate").slice(0, 1)), used = parts.flat();
    if (!used.length) return here;
    const complete = parts.every(x => x.length), clear = used.every(e => e.verification !== "conflicting" && e.currency === used[0].currency && (!line.original || e.currency === line.currency)), sum = total(used.map(e => e.amount!));
    if (!line.original && !clear) return [...here, ...used.map((e): Compared => ({ e, ids: [e.id], amount: e.amount! }))];
    // Some stops alone can only prove that the total is too low.
    if (line.original && clear && !complete && sum.low <= line.original.high) return here;
    if (line.original && !clear && !isFirm(used[0])) return here;
    const lead = used.reduce((a, b) => rank(b.source) < rank(a.source) ? b : a), newest = used.map(e => e.observedOn ?? "").sort().pop();
    return [...here, { e: { ...lead, id: used.map(e => e.id).join("+"), observedOn: newest || undefined, ...(complete ? { stop: undefined } : {}) }, ids: used.map(e => e.id), amount: clear ? sum : null, ...(complete ? {} : { atLeast: true as const }) }];
  };

  /** With no price to compare, bookings for the same thing are shown as one sum. */
  const together = (all: Compared[]) => {
    const books = all.filter(c => c.e.source === "customer_booking" && c.amount && !c.atLeast), first = books[0];
    if (books.length < 2 || !books.every(c => c.e.currency === first.e.currency && c.e.stop === first.e.stop)) return all;
    return [{ ...first, ids: books.flatMap(c => c.ids), amount: total(books.map(c => c.amount!)) }, ...all.filter(c => !books.includes(c) && (c.e.source !== "customer_actual" || extra([c.e], books.map(b => b.e)).length))];
  };

  const prices = decision.lines.map((line): ClassifiedPrice => {
    const id = priceId(line), what = nouns[line.category], estimated = isCustomerEstimate(line) || !!ctx.estimated?.includes(line.category);
    const e = match(line, estimated, evidence, decision);
    const kind = kindOf(line, estimated, e);
    const observedOn = e?.observedOn ?? line.asOf?.slice(0, 10);
    const cite = e ? [e.id] : [];
    let freshness: Freshness = "not_applicable";
    const disputedBy: Dispute[] = [], explained = new Set<string>();
    const covers = (x: PriceEvidence) => x.category === line.category && (stopOf(x, decision) === undefined || line.stop === undefined || x.stop === line.stop);
    if (line.included) for (const x of supplied) if (x.cancellation && covers(x)) {
      if (!cancelled(x, today)) issues.push(issue("PRICE_CANCELLATION_UNPROVEN", "missing_information", [id, x.id], `Your ${what} booking is marked cancelled, but the cancellation is not confirmed.`, { evidence: [x.id], facts: { category: line.category } }));
      else if (line.original && !e && isFirm(x)) {
        const { uses, mine } = share(line), own = uses && stopOf(x, decision) === undefined ? uses : line.original, kept = active.filter(a => mine(a) && a.amount);
        const gone = ended.filter(mine), left = [kept, kept.filter(a => a.source === "customer_booking")].find(set => x.amount && mine(x) && gone.every(g => g.currency === line.currency) && (addsUp([x, ...set], line, own) || addsUp([...gone, ...set], line, own)));
        if (x.amount && !left) continue;
        conflicts.push(id);
        // What was already paid is not assumed to come back.
        const rest = total((left ?? []).map(a => a.amount!));
        disputedBy.push({ evidenceId: x.id, amount: x.amount ? { low: Math.max(rest.low, Math.min(line.paid, own.low)), high: Math.max(rest.high, Math.min(line.paid, own.high)) } : null, currency: line.currency, cancelled: true, ...(own === uses ? { uses } : {}) });
        for (const a of left ?? []) explained.add(a.id);
        issues.push(issue("PRICE_CANCELLED", "potential_conflict", [id, x.id], `This total still includes ${an(what)} booking you cancelled.`, { evidence: [x.id], facts: { category: line.category }, needsInput: true }));
      }
    }
    if (line.included && line.original && kind !== "fictional_example") {
      const age = observedOn ? daysBetween(observedOn, today) : null;
      const limit = policy.maxAgeDays?.[kind];
      const expiry = e?.expiresAt ? Date.parse(e.expiresAt) : NaN;
      // Without an offset the same text means different moments on different machines, so it is not trusted.
      const expired = !!e?.expiresAt && !isFirm(e) && (!offset.test(e.expiresAt) || !Number.isFinite(expiry) || expiry <= nowMs);
      // A local date can be one day ahead of UTC. Anything later has not happened yet.
      const future = age !== null && age < -1;
      const moved = !!e && datesDiffer(e, travel, decision);
      const since = !e?.travelDates && !!previous && (previous.from !== travel.from || previous.to !== travel.to) && kind !== "planning_estimate";
      const datesChanged = moved || (since && dateDependent.includes(line.category));
      // The time limit on a booking is for paying or changing it. The price was agreed.
      const p = e?.party, group = decision.party;
      const partyChanged = (p
        ? p.travelers !== group.travelers || (line.category === "accommodation" && (p.rooms !== undefined ? p.rooms !== group.rooms : !!previous && previous.rooms !== group.rooms))
        : !!previous && partyDependent.includes(line.category) && kind !== "planning_estimate" && (previous.travelers !== group.travelers || (line.category === "accommodation" && previous.rooms !== group.rooms)));
      const routeChanged = (!!e && placesDiffer(e, line, decision)) || !!previous && !(e?.places?.length && decision.allocations.every(a => e.places!.some(p => plain(p) === plain(a.name)))) && ["flights", "intercity", "accommodation", "activities"].includes(line.category) &&
        kind !== "planning_estimate" && previous.stops.join("|") !== decision.allocations.map(a => a.name).join("|");
      const tooOld = limit !== undefined && (age === null || age > limit);
      const quoted = kind === "provider_quote" || kind === "historical_reference";
      freshness = expired ? "expired" : datesChanged || partyChanged || routeChanged || tooOld ? "stale"
        : quoted ? (!future && e?.verification !== "conflicting" && (e?.expiresAt || (limit !== undefined && age !== null)) ? "current" : "unproven")
        : kind === "planning_estimate" ? "unproven" : "not_applicable";
      const facts = { category: line.category, ...(observedOn ? { observedOn } : {}) };
      if (expired) issues.push(issue("PRICE_EXPIRED", "potential_conflict", [id], `The ${what} quote has expired.`, { evidence: cite, facts, needsInput: true }));
      if (future) issues.push(issue("PRICE_DATE_INVALID", "potential_conflict", [id], `The ${what} price is dated in the future.`, { evidence: cite, facts, needsInput: true }));
      if (datesChanged) issues.push(issue("PRICE_DATES_CHANGED", "potential_conflict", [id],
        `Your ${what} price needs checking for the new dates.`,
        { evidence: cite, facts, needsInput: true }));
      if (partyChanged || routeChanged) issues.push(issue("PRICE_PARTY_CHANGED", "potential_conflict", [id],
        `Your ${what} price was for a different ${partyChanged ? "group" : "route"}.`, { evidence: cite, facts, needsInput: true }));
      if (tooOld && !expired) issues.push(issue("PRICE_STALE", "potential_conflict", [id], age === null
        ? `The ${what} price has no date.` : `The ${what} price is ${age} days old.`, { evidence: cite, facts: { ...facts, ...(age === null ? {} : { ageDays: age, limitDays: limit! }) }, needsInput: true }));
      if (e?.verification === "conflicting") {
        conflicts.push(id);
        if (firmSources.includes(e.source)) disputedBy.push({ evidenceId: e.id, amount: null, currency: line.currency });
        issues.push(issue("PRICE_CONFLICT", "potential_conflict", [id, e.id], `The records for your ${what} price disagree.`, { evidence: cite, facts, needsInput: true }));
      }
    }
    const example = kind === "fictional_example", facts = { category: line.category, ...(observedOn ? { observedOn } : {}) };
    if (line.included && line.original) {
      // Other evidence with a different amount. The amount in the engine is never replaced.
      for (const { e: other, ids, amount, atLeast, uses } of records(line)) {
        // A made-up price says nothing against a quote. The customer's own booking still counts.
        if (other === e || ids.every(x => explained.has(x)) || (example && !isFirm(other))) continue;
        const own = uses ?? line.original;
        // Two bookings with their own ids are two costs, even at the same price. A newer one never cancels an older one.
        const second = other.source === "customer_booking" && e?.source === "customer_booking" && other.id !== e.id;
        // One tour or one dinner is part of a budget line that holds several.
        if (other.source === "customer_booking" && amount && !atLeast && partial.includes(line.category) && other.verification !== "conflicting") { const [x, y] = [inTrip(amount, other.currency ?? line.currency), inTrip(own, line.currency)]; if (x && y && x.high < y.low) continue; }
        if (!second && amount && (other.currency ?? line.currency) === line.currency && same(amount, own)) continue;
        // A quote for other dates, places or people says nothing about this trip's price.
        if (!customer.includes(other.source) && (datesDiffer(other, travel, decision) || placesDiffer(other, line, decision) || (!!other.party && other.party.travelers !== decision.party.travelers))) continue;
        const newer = !!other.observedOn && !!observedOn && other.observedOn > observedOn, older = !!other.observedOn && !!observedOn && other.observedOn < observedOn;
        const fromCustomer = customer.includes(other.source);
        // A guess never disputes a firm amount unless it is newer. A quote never disputes a booking.
        // The customer's own booking or payment counts however old it is, unless a record of equal weight is newer.
        const outranks = rank(other.source) < rank(kind), guess = other.source === "customer_estimate";
        if (guess && ["planning_estimate", "historical_reference"].includes(kind)) { if (amount && amount.low >= own.low && amount.high <= own.high) continue; }
        else if (second) { /* always reviewed */ }
        else if ((older && !outranks) || (guess && !newer) || (!fromCustomer && (other.source !== "provider_quote" || kind === "customer_booking"))) continue;
        conflicts.push(id);
        if (firmSources.includes(other.source)) disputedBy.push({ evidenceId: other.id, amount: amount && { ...amount }, currency: other.currency ?? line.currency, ...(uses ? { uses } : {}), ...(atLeast ? { atLeast } : {}) });
        issues.push(issue("PRICE_CONFLICT", "potential_conflict", [id, ...ids], second ? `You have more than one ${what} booking, and this total does not include them all.` : fromCustomer
          ? newer ? `You gave a newer ${what} amount than the one in this total.` : `You recorded a different ${what} amount from the one in this total.`
          : `${newer ? "A newer" : "Another"} quote for ${what} differs from the amount in this total.`,
          { evidence: [...cite, ...ids], facts, needsInput: true }));
      }
      // Several bookings may all be owed, so their sum is one of the possible costs, and it may not pass what the total holds.
      const { split, first, uses, mine } = share(line), booked = evidence.filter(x => x.source === "customer_booking" && mine(x) && x.amount);
      const everywhere = split && first && booked.some(x => stopOf(x, decision) === undefined), all = everywhere ? evidence.filter(x => x.source === "customer_booking" && x.category === line.category && x.amount) : booked;
      const own = everywhere && uses ? uses : line.original, clear = all.every(b => b.verification !== "conflicting" && b.currency === all[0].currency), sum = total(all.map(b => b.amount!));
      const over = clear && all.length > 0 && all[0].currency === line.currency && sum.low > own.high;
      if (all.length > 1 && !all.some(b => b.verification === "conflicting") && (disputedBy.some(d => !d.cancelled) || (over && !disputedBy.length))) {
        const complete = line.stop !== undefined ? !everywhere || all.some(b => stopOf(b, decision) === undefined) : all.some(b => stopOf(b, decision) === undefined) || decision.allocations.every((_, i) => all.some(b => b.stop === i));
        if (!disputedBy.length) { conflicts.push(id); issues.push(issue("PRICE_CONFLICT", "potential_conflict", [id, ...all.map(b => b.id)], `You have more than one ${what} booking, and this total does not include them all.`, { evidence: all.map(b => b.id), facts, needsInput: true })); }
        disputedBy.push({ evidenceId: all.map(b => b.id).sort().join("+"), currency: all[0].currency ?? line.currency, amount: clear ? sum : null, ...(own === uses ? { uses } : {}), ...(complete ? {} : { atLeast: true as const }) });
      }
      // Payments set a floor and nothing else. Their size, date and number never lower a cost, and a deposit is not a dispute.
      // Each id is its own payment, so they add up. Money paid for something cancelled was still spent, and no refund is assumed.
      const spent = (list: PriceEvidence[], source: SourceType) => list.filter(x => x.source === source && x.category === line.category && x.amount && x.verification !== "conflicting"), whole = (x: PriceEvidence) => stopOf(x, decision) === undefined;
      const wide = split && first && !!uses && spent([...evidence, ...refunds], "customer_actual").some(whole), scoped = (x: PriceEvidence) => wide || mine(x);
      const pays = spent(evidence, "customer_actual").filter(scoped), books = spent(evidence, "customer_booking").filter(scoped), back = spent(refunds, "customer_actual").filter(scoped);
      if (pays.length || back.length) {
        const hold = wide ? uses! : line.original, one = [...pays, ...books, ...back].every(x => x.currency === line.currency), currency = one ? line.currency : decision.currency;
        const sumOf = (list: PriceEvidence[]) => { const all = list.map(x => x.currency ? one ? x.amount! : inTrip(x.amount!, x.currency) : null); return all.every((x): x is Range => !!x) ? total(all) : null; };
        const most = (all: Range[]): Range => ({ low: Math.max(...all.map(x => x.low)), high: Math.max(...all.map(x => x.high)) });
        const paid = sumOf(pays), booked = sumOf(books), lost = sumOf(back), base = one ? hold : inTrip(hold, line.currency);
        const floor = paid && booked && base ? most([base, booked, paid, ...(split && !wide ? [] : [total(decision.allocations.map((_, i) => most([pays, books].map(all => sumOf(all.filter(x => x.stop === i && !whole(x)))!))))])]) : null;
        const amount = floor && lost ? total([floor, lost]) : null;
        if (!amount || amount.high > Math.max(base!.high, booked!.high)) {
          const all = [...pays, ...back].map(x => x.id).sort();
          // Payments at some stops say nothing about what the others cost.
          const part = !back.length && (wide || line.stop === undefined) && ![...pays, ...books].some(whole) && !decision.allocations.every((_, i) => [...pays, ...books].some(x => x.stop === i));
          conflicts.push(id);
          disputedBy.push({ evidenceId: all.join("+"), currency, amount, ...(back.length ? { noted: true as const } : {}), ...(wide ? { uses } : {}), ...(part ? { atLeast: true as const } : {}) });
          issues.push(back.length ? issue("PRICE_CANCELLED", "potential_conflict", [id, ...back.map(x => x.id)], `You paid for ${an(what)} you cancelled, and no refund is recorded. This total may leave that money out.`, { evidence: back.map(x => x.id), facts, needsInput: true })
            : issue("PRICE_CONFLICT", "potential_conflict", [id, ...all], pays.length > 1 ? `Your ${what} payments add up to more than this total uses.` : amount ? `You recorded ${an(what)} payment that is more than this total uses.` : `You recorded ${an(what)} payment in ${[...pays, ...back].map(x => x.currency).find(c => c !== line.currency) ?? "another currency"}, and we can't compare it with this total.`, { evidence: all, facts, needsInput: true }));
        }
      }
    }
    // The customer recorded a price, but the total does not have it.
    if (line.included && !line.original) for (const { e: other, ids, amount } of together(records(line))) if (amount && other.currency && customer.includes(other.source))
      issues.push(issue("PRICE_NOT_IN_TOTAL", "potential_conflict", [id, ...ids], `You recorded ${an(what)} amount, but this total does not include it.`,
        { evidence: ids, facts: { category: line.category, ...(line.stop === undefined && stopOf(other, decision) !== undefined ? { stop: other.stop! } : {}), low: amount.low, high: amount.high, currency: other.currency }, needsInput: true }));
    if (line.included && line.original && !line.converted) issues.push(issue("PRICE_CURRENCY_UNKNOWN", "missing_information", [id],
      `Your ${what} price is in ${line.currency}, and there is no ${line.currency} to ${decision.currency} rate.`,
      { evidence: cite, facts: { category: line.category, from: line.currency, to: decision.currency } }));
    return { id, category: line.category, stop: line.stop, label: labels[line.category], kind, kindLabel: kindLabels[kind],
      included: line.included, entered: line.source === "customer" && !line.example && !estimated, amount: line.converted && { ...line.converted },
      original: line.original && { range: { ...line.original }, currency: line.currency },
      explicitZero: !!line.original && line.original.low === 0 && line.original.high === 0,
      paid: line.original ? { minor: line.paid, currency: line.currency } : null, paidConverted: line.paidConverted,
      protected: !!ctx.locked?.includes(line.category), reservation: kind === "customer_booking",
      freshness, evidenceId: e?.id, observedOn, reference: e?.reference ?? (line.source === "provider" ? line.explanation : undefined),
      assumptions: [...(e?.assumptions ?? []), ...(kind === "planning_estimate" ? [line.explanation, "Undated planning range. Not a live price."] : [])],
      covers: [...(e?.covers ?? [])], ...(disputedBy.length ? { disputedBy } : {}) };
  });

  /* Money already paid for the plan's own bookings. The total must hold at least that much for them. */
  const loose: { type: Priced; ids: string[]; amount: Range | null }[] = [];
  let settledShort = 0;
  // Spare local transport money does not explain a dear train ticket, unless its own journey shows it is not between stops.
  const cities = prices.some(p => p.included && p.category === "intercity"), sortOf = (b: Paid) => b.type === "flight" && b.hop ? "hop" : b.type === "train" && (cities ? b.hop !== false : b.hop) ? "rail" : b.type;
  const live3 = (b: Paid) => b.status !== "cancelled", guided = prices.some(p => p.included && p.category === "guide"), sum3 = (list: (Range | null)[]) => list.every((x): x is Range => !!x) ? total(list).high : null;
  type Item = { stop?: number; amount: Range | null; dates?: { from: string; to: string }; places?: string[]; category: Category; /** The costs it could be, when it does not say which. */ kinds?: Category[]; /** Its stop comes from a place name. */ named?: true };
  /** The stops a place names, as "Lisbon", "Lisboa", "Lisbon, Portugal" or "Orlando, FL", and any region it adds. A stop in the country it names comes first. */
  const placed3 = (place: string) => { const [name, ...rest] = place.split(",").map(x => x.trim()), land = rest.at(-1), all = decision.allocations.flatMap((a, i) => sameTown(a.name, name, a.country) ? [i] : []), at = (i: number) => decision.allocations[i].country, exact = all.filter(i => !land || country(land) === country(at(i)));
    const found = exact.length ? exact : isCountry(land) ? [] : all; return { at: found, bare: !rest.length, region: (exact.length ? rest.slice(0, -1) : rest).map(x => plain(x)).join() }; };
  const stopNamed = (place: string) => { const { at } = placed3(place); return at.length === 1 ? at[0] : undefined; };
  /** On a route that comes back, one town is two stops and still one place. "Portland, OR" is not "Portland, ME". */
  const samePlace = (x: string, y: string) => { const a = placed3(x), b = placed3(y); return plain(x) === plain(y) || (a.at.length > 0 && a.at.some(i => b.at.includes(i)) && (a.bare || b.bare || a.region === b.region)); };
  /** Two records that cannot be for one thing: other stops, other named places, or days that do not meet. Nights that only touch are separate stays. */
  const differs = (a: Item, b: Item) => (a.stop !== undefined && b.stop !== undefined && a.stop !== b.stop) || (!!a.places?.length && !!b.places?.length && !a.places.some(x => b.places!.some(y => samePlace(x, y)))) ||
    (!!a.dates && !!b.dates && [[a.dates, b.dates], [b.dates, a.dates]].some(([x, y]) => x.to < y.from || (a.category === "accommodation" && x.to === y.from && x.from < x.to && y.from < y.to)));
  const otherCost = (a: Item, b: Item) => { const [p, q] = [a, b].map(x => x.kinds ?? (x.category ? [x.category] : [])); return p.length > 0 && q.length > 0 && !p.some(c => q.includes(c)); };
  /** A tour can start in one town and visit another. With one price and no other day, two records that only name different towns can be one payment. */
  const separate = (a: Item, b: Item) => otherCost(a, b) || (differs(a, b) && !(!!a.amount && a.amount.low === b.amount?.low && !differs({ ...a, places: undefined, ...(a.named ? { stop: undefined } : {}) }, { ...b, places: undefined, ...(b.named ? { stop: undefined } : {}) })));
  /** The least these lists of the same payments come to. What cannot be in one of the others comes on top of it. */
  const joined = (...lists: Item[][]): number => {
    const from = (base: Item[], rest: Item[][]): number => Math.max(base.reduce((n, x) => n + (x.amount?.low ?? 0), 0), ...rest.map((list, i) => from([...base, ...list.filter(x => base.every(y => separate(x, y)))], rest.filter((_, j) => j !== i))));
    return Math.max(...lists.map((list, i) => from(list, lists.filter((_, j) => j !== i))));
  };
  /** A meal, tour or hotel that names one town on the route is at that stop. */
  const town = (e: PriceEvidence) => ["accommodation", "food", "activities", "guide"].includes(e.category) && e.places?.length === 1 && decision.allocations.length > 1 ? stopNamed(e.places[0]) : undefined;
  const proof = (e: PriceEvidence): Item => ({ stop: stopOf(e, decision) ?? town(e), ...(stopOf(e, decision) === undefined && town(e) !== undefined ? { named: true as const } : {}), amount: converted(e), dates: e.travelDates, places: e.places, category: e.category }), ownPaid = (b: Paid, category: Category): Item => ({ stop: decision.allocations.length > 1 ? b.stop : undefined, amount: inTrip({ low: b.paid!.minor, high: b.paid!.minor }, b.paid!.currency), dates: b.dates, category });
  const only = (b: Paid): Category | undefined => ({ flight: b.hop ? undefined : "flights", stay: "accommodation", restaurant: "food", activity: guided ? undefined : "activities", train: sortOf(b) === "rail" ? "intercity" : undefined, transfer: undefined, other: undefined } as const)[b.type];
  const converted = (e: PriceEvidence) => e.currency && e.amount ? inTrip(e.amount, e.currency) : null, said = (list: PriceEvidence[], source: SourceType, c: Category) => list.filter(e => e.source === source && e.category === c && e.amount && e.verification !== "conflicting");
  const kindsOf = (b: Paid): Category[] => pricedAs[sortOf(b) as Priced];
  // A booking for a cost the budget leaves out is named on its own. It never counts against the costs that are in.
  const left = (c: Category) => prices.some(p => p.category === c) && !prices.some(p => p.included && p.category === c), sorts = (b: Paid) => only(b) ? [only(b)!] : b.type === "other" ? [] : kindsOf(b);
  const allPaid = (ctx.bookings ?? []).filter(b => (b.paid?.minor ?? 0) > 0), outside = new Map<string, Category>();
  { const kept = [...evidence, ...refunds].filter(e => e.source === "customer_actual" && e.amount && e.currency && e.verification !== "conflicting"), used = new Set<string>();
    const costs = (b: Paid) => sorts(b).filter(c => prices.some(p => p.category === c)), sureOut = (b: Paid) => costs(b).length > 0 && costs(b).every(left);
    // Its own payments go with it first, whole or in parts, so none of them can speak for another booking.
    for (const b of allPaid.filter(sureOut)) {
      const own = kept.filter(e => !used.has(e.id) && costs(b).includes(e.category) && e.currency === b.paid!.currency && !separate({ ...ownPaid(b, e.category), amount: converted(e) }, proof(e))), whole = own.find(e => e.amount!.low === b.paid!.minor);
      let room = b.paid!.minor;
      for (const e of whole ? [whole] : own) if (e.amount!.low <= room) { used.add(e.id); room -= e.amount!.low; }
      outside.set(b.id, (whole ?? own.find(e => used.has(e.id)))?.category ?? costs(b)[0]);
    }
    for (const b of allPaid.filter(b => !sureOut(b))) {
      // With no journey linked, a train can be local travel.
      const could = b.type === "train" && b.hop !== true ? pricedAs.train as Category[] : sorts(b);
      if (!could.some(left) && b.type !== "other") continue;
      // It could be in or out. Payments that come to the same amount under a cost that is out say which.
      const as: Item = { ...ownPaid(b, only(b)!), ...(b.type === "other" ? { category: undefined as unknown as Category } : { kinds: could }) };
      const fits = kept.filter(e => !used.has(e.id) && e.currency === b.paid!.currency && !separate({ ...as, amount: converted(e) }, proof(e))), one = (inside: boolean) => fits.find(e => left(e.category) !== inside && e.amount!.low === b.paid!.minor);
      const parts = Object.values(Object.groupBy(fits.filter(e => left(e.category)), e => e.category)).find(list => list!.reduce((n, e) => n + e.amount!.low, 0) === b.paid!.minor), whole = one(false), found = one(true) ? undefined : whole ? [whole] : parts;
      if (found) { for (const e of found) used.add(e.id); outside.set(b.id, found[0].category); }
    } }
  const sumPaid = (list: Pick<Booking, "paid">[]) => { const all = list.map(b => inTrip({ low: b.paid!.minor, high: b.paid!.minor }, b.paid!.currency)); return all.every((x): x is Range => !!x) ? total(all).high : null; };
  const paidFor = allPaid.filter(b => !outside.has(b.id)), room = (own: ClassifiedPrice[]) => { const all = own.map(p => p.original ? p.amount : { low: 0, high: 0 }); return all.every((x): x is Range => !!x) ? total(all).high : null; };
  const short = (all: typeof paidFor, own: ClassifiedPrice[], ids: string[], back: boolean, more: number | null) => {
    const at = own.find(p => p.disputedBy?.length && p.amount) ?? own.find(p => p.original) ?? own[0], what = nouns[at.category];
    conflicts.push(at.id);
    if (!at.original) { const sum = sumPaid(all); issues.push(issue("PRICE_NOT_IN_TOTAL", "potential_conflict", [at.id, ...ids], `You paid for ${an(what)} booking, but this total does not include it.`, { facts: { category: at.category, ...(sum !== null ? { low: sum, high: sum, currency: decision.currency } : {}) }, needsInput: true })); return; }
    (at.disputedBy ??= []).push({ evidenceId: ids.join("+"), currency: decision.currency, ...(back || own.filter(p => p.original).length > 1 ? { noted: true as const } : {}), amount: more !== null && at.amount ? { low: at.amount.low + more, high: at.amount.high + more } : null });
    if (more === null) { issues.push(issue("PRICE_CONFLICT", "potential_conflict", [at.id, ...ids], `You paid for ${an(what)} booking in another currency, and we can't compare it with this total.`, { facts: { category: at.category }, needsInput: true })); return; }
    issues.push(back ? issue("PRICE_CANCELLED", "potential_conflict", [at.id, ...ids], `You paid for ${an(what)} booking you cancelled, and no refund is recorded. This total may leave that money out.`, { facts: { category: at.category }, needsInput: true })
      : issue("PRICE_CONFLICT", "potential_conflict", [at.id, ...ids], `You have paid more for your ${what} ${ids.length > 1 ? "bookings" : "booking"} than this total uses.`, { facts: { category: at.category }, needsInput: true }));
  };
  // Journeys can sit in several categories, so every mix of them is held against all the categories that mix could use.
  for (const types of [["stay"], ["restaurant"], ["activity"], ["flight", "hop", "rail", "train", "transfer"]] as Priced[][]) {
    const all = paidFor.filter(b => (types as string[]).includes(sortOf(b))), live = all.filter(b => b.status !== "cancelled"), back = all.filter(b => b.status === "cancelled");
    if (!all.length) continue;
    const kinds = types.flatMap((t): Category[] => all.some(b => sortOf(b) === t) ? pricedAs[t] : []), own = prices.filter(p => p.included && kinds.includes(p.category));
    if (!own.length) { if (!decision.lines.some(l => kinds.includes(l.category))) loose.push({ type: sortOf(all[0]) as Priced, ids: all.map(b => b.id).sort(), amount: (n => n === null ? null : { low: n, high: n })(sumPaid(all)) }); continue; }
    let more: number | null = 0;
    for (let mix = 1; mix < 1 << types.length; mix++) {
      const some = types.filter((_, i) => mix & (1 << i)), need = sumPaid(live.filter(b => (some as string[]).includes(sortOf(b)))), hold = room(own.filter(p => some.some(t => (pricedAs[t] as Category[]).includes(p.category))));
      more = more === null || need === null || hold === null ? null : Math.max(more, need - hold);
    }
    const lost = sumPaid(back), extra = more === null || lost === null ? null : more + lost;
    settledShort += extra ?? 0;
    if (extra === null || extra > 0) short(all, own, (back.length ? back : live).map(b => b.id).sort(), back.length > 0, extra);
  }
  { const other = paidFor.filter(b => b.type === "other"), own = prices.filter(p => p.included);
    if (other.length && own.length) {
      const live = sumPaid(paidFor.filter(b => b.status !== "cancelled")), lost = sumPaid(paidFor.filter(b => b.status === "cancelled")), hold = room(own), extra = live === null || lost === null || hold === null ? null : Math.max(0, live - hold) + lost - settledShort;
      if (extra === null || extra > 0) short(other, own, other.map(b => b.id).sort(), other.every(b => b.status === "cancelled"), extra);
    } }

  /* One last look over each category, whatever the checks above found. By stop and in the trip's currency, it can cost no less than its bookings, its payments, or what was paid for the plan's own bookings.
     The three can describe the same thing, so the largest counts and they are never added together. */
  /** How much more than its line a cost could be, as far as its records already say. */
  const more = (p: ClassifiedPrice) => Math.max(0, ...(p.disputedBy ?? []).map(d => { const o = d.amount && inTrip(d.amount, d.currency), uses = d.uses && p.original ? inTrip(d.uses, p.original.currency) : p.amount; return !o || !uses ? Infinity : d.atLeast ? o.high : o.high - uses.high; }));
  for (const category of new Set(prices.filter(p => p.included && p.original).map(p => p.category))) {
    const own = prices.filter(p => p.included && p.category === category), at = own.find(p => p.amount);
    if (!at || !own.every(p => p.amount)) continue;
    const mine = paidFor.filter(b => only(b) === category);
    const piles = [said(evidence, "customer_booking", category).map(proof), said(evidence, "customer_actual", category).map(proof), mine.filter(live3).map(b => ownPaid(b, category))];
    const gone = [said(refunds, "customer_actual", category).map(proof), mine.filter(b => !live3(b)).map(b => ownPaid(b, category))], lost = gone.map(list => sum3(list.map(x => x.amount))), sums = piles.map(p => sum3(p.map(x => x.amount)));
    // An amount with no rate was already reported on its own.
    if ([...sums, ...lost].some(n => n === null)) continue;
    const holds = total(own.map(p => p.amount!)).high, split = own.every(p => p.stop !== undefined);
    const byStop = decision.allocations.reduce((n, _, i) => n + Math.max(split ? own.find(p => p.stop === i)?.amount?.high ?? 0 : 0, ...piles.map(p => sum3(p.filter(x => x.stop === i).map(x => x.amount))!)), 0);
    // A record that cannot be for anything in another list comes on top of it.
    const apart = Math.max(...piles.map((p, i) => sums[i]! + Math.max(0, ...piles.map((q, j) => i === j ? 0 : sum3(q.filter(x => p.length > 0 && p.every(y => differs(x, y))).map(x => x.amount))!))));
    // A payment that matches no booking can be for the one that was cancelled. Nothing says it came back. A total that still holds the cancelled booking has no room for its replacement either.
    const books = said(evidence, "customer_booking", category), ends: (Item & { currency?: Currency; low?: number })[] = [...supplied.filter(e => e.source === "customer_booking" && cancelled(e, today) && e.category === category && e.verification !== "conflicting").map(e => ({ ...proof(e), currency: e.currency, low: e.amount?.low })),
      ...(ctx.bookings ?? []).filter(b => !live3(b) && only(b) === category && !b.paid?.minor).map(b => ({ stop: decision.allocations.length > 1 ? b.stop : undefined, amount: null, dates: b.dates, category }))];
    const strays = extra(said(evidence, "customer_actual", category), books).filter(e => ends.some(x => !differs(proof(e), x)) && !(e.reference && books.some(b => b.reference === e.reference)) &&
      !(books.length === 0 && own.some(p => p.original && e.currency === p.original.currency && e.amount!.low === p.original.range.low && p.original.range.low === p.original.range.high) && !ends.some(x => x.currency === e.currency && x.low === e.amount!.low)));
    const ending = sum3(ends.map(x => x.amount)), loose3 = sum3(strays.map(converted))!, stray = Math.min(loose3, ending === null ? Infinity : Math.max(0, ending - lost[0]!));
    // Money lost on two bookings adds up, even when one is kept on the plan and the other as a record.
    const most = (list: Item[]) => list.map(x => ({ ...x, amount: x.amount && { low: x.amount.high, high: x.amount.high } })), losses = Math.max(joined(most(gone[0]), most(gone[1])), joined(most([...gone[0], ...strays.map(proof)]), most(gone[1])) - loose3 + stray);
    const needs = Math.max(holds, byStop, apart, ...sums as number[]) + losses - holds;
    const others = own.filter(p => p !== at).reduce((n, p) => n + more(p), 0), what = nouns[category];
    if (needs <= others + more(at)) continue;
    const ids = [...new Set([...said(evidence, "customer_booking", category), ...said(evidence, "customer_actual", category), ...mine].map(x => x.id))].sort();
    conflicts.push(at.id);
    (at.disputedBy ??= []).push({ evidenceId: ids.join("+"), currency: decision.currency, noted: true, amount: { low: at.amount!.low, high: at.amount!.high + needs - others } });
    if (stray > 0) issues.push(issue("PRICE_CANCELLED", "potential_conflict", [at.id, ...strays.map(e => e.id)], `You cancelled ${an(what)} booking, and a payment may have been for it. No refund is recorded, so this total may leave that money out.`, { evidence: strays.map(e => e.id), facts: { category }, needsInput: true }));
    else if (!issues.some(x => x.code === "PRICE_CONFLICT" && own.some(p => x.affected.includes(p.id)))) issues.push(issue("PRICE_CONFLICT", "potential_conflict", [at.id, ...ids], `Your ${what} bookings and payments come to more than this total uses.`, { facts: { category }, needsInput: true }));
  }

  /* A flight between two stops, a guided tour or a transfer can sit in more than one cost. Those costs are held together against everything recorded for any of them. */
  const vague = paidFor.filter(b => !only(b) && b.type !== "other"), held = (b: Paid): Item => ({ ...ownPaid(b, only(b)!), ...(only(b) ? {} : { kinds: kindsOf(b) }) });
  /** Costs joined by a booking that could be in either. */
  const linked = (sets: Category[][]) => sets.reduce<Category[][]>((all, set) => { const touch = all.filter(x => x.some(c => set.includes(c))); return [...all.filter(x => !touch.includes(x)), [...new Set([...touch.flat(), ...set])]]; }, []);
  // Room in one cost must not hide too little in another, so every mix of them is held, the smallest first.
  const sets = [...new Map(vague.map(b => [kindsOf(b).join(), kindsOf(b)])).values()], mixes = new Map(Array.from({ length: (1 << sets.length) - 1 }, (_, i) => [...new Set(sets.filter((_, j) => (i + 1) & (1 << j)).flat())].sort()).map(g => [g.join(), g]));
  for (const group of [...mixes.values()].sort((a, b) => a.length - b.length || (a.join() < b.join() ? -1 : 1))) {
    const own = prices.filter(p => p.included && group.includes(p.category)), at = own.find(p => p.amount && p.amount.high > 0) ?? own[0];
    if (!at || !own.every(p => p.original && p.amount)) continue;
    const plans = paidFor.filter(b => only(b) ? group.includes(only(b)!) : b.type !== "other" && kindsOf(b).every(c => group.includes(c))), of = (list: PriceEvidence[], source: SourceType) => group.filter(c => !left(c)).flatMap(c => said(list, source, c)).map(proof);
    const lists = [of(evidence, "customer_booking"), of(evidence, "customer_actual"), plans.filter(live3).map(held)], lost = [of(refunds, "customer_actual"), plans.filter(b => !live3(b)).map(held)];
    if ([...lists, ...lost].some(list => list.some(x => !x.amount))) continue;
    const holds = total(own.map(p => p.amount!)).high, needs = Math.max(holds, joined(...lists)) + joined(...lost) - holds;
    const others = own.filter(p => p !== at).reduce((n, p) => n + more(p), 0);
    if (needs <= others + more(at)) continue;
    const ids = [...new Set([...group.flatMap(c => [...said(evidence, "customer_booking", c), ...said(evidence, "customer_actual", c)]), ...plans].map(x => x.id))].sort(), what = nouns[at.category];
    conflicts.push(at.id);
    (at.disputedBy ??= []).push({ evidenceId: ids.join("+"), currency: decision.currency, noted: true, amount: { low: at.amount!.low, high: at.amount!.high + needs - others } });
    if (!issues.some(x => x.code === "PRICE_CONFLICT" && own.some(p => x.affected.includes(p.id)))) issues.push(issue("PRICE_CONFLICT", "potential_conflict", [at.id, ...ids], `Your ${what} bookings and payments come to more than this total uses.`, { facts: { category: at.category }, needsInput: true }));
  }

  /* What the customer recorded as paid, against what this budget counts as paid. Each category stands alone, so a payment for one never hides behind another. */
  // A cost the budget leaves out is named on its own, with what was paid for it.
  const raw = (e: PriceEvidence): Item => ({ ...proof(e), amount: e.amount! }), plain3 = (b: Paid): Item => ({ ...ownPaid(b, only(b)!), amount: { low: b.paid!.minor, high: b.paid!.minor } }), receipts = evidence.filter(e => e.source === "customer_actual" && e.amount && e.currency && e.verification !== "conflicting"), livePaid = allPaid.filter(live3), typed = (p: ClassifiedPrice): Item => ({ stop: p.stop, amount: { low: p.paid!.minor, high: p.paid!.minor }, category: p.category });
  const paidOutside = [...new Set(prices.filter(p => left(p.category)).map(p => p.category))].flatMap(category => {
    const own = prices.filter(p => p.category === category), all = [own.filter(p => p.paid?.minor).map(p => [p.paid!.currency, typed(p)] as const), receipts.filter(e => e.category === category).map(e => [e.currency!, raw(e)] as const), livePaid.filter(b => outside.get(b.id) === category).map(b => [b.paid!.currency, { ...plain3(b), category }] as const)];
    return [...new Set(all.flat().map(x => x[0]))].map(currency => ({ category, label: own[0].label, minor: joined(...all.map(list => list.filter(x => x[0] === currency).map(x => x[1]))), currency })).filter(x => x.minor > 0);
  });
  const inside = livePaid.filter(b => !outside.has(b.id)), sure = (b: Paid) => b.type === "train" && b.hop !== true ? undefined : only(b);
  /** With no journey linked, a train can be local travel. A small ride can also be under "other". */
  const wide = (b: Paid, item: Item): Item => sure(b) ? item : b.type === "other" ? { ...item, category: undefined as unknown as Category } : { ...item, kinds: [...(b.type === "train" ? pricedAs.train : kindsOf(b)), "other"] };
  const loosePaid = inside.filter(b => !sure(b) || !prices.some(p => p.included && p.category === sure(b)));
  const paidPools = [...new Set(prices.filter(p => p.included).map(p => p.category))].map(category => {
    const own = prices.filter(p => p.included && p.category === category), counted = own.reduce((n, p) => n + (p.paidConverted ?? 0), 0);
    const plans = inside.filter(b => sure(b) === category), recorded = Math.max(counted, joined(said(evidence, "customer_actual", category).map(proof), plans.map(b => ownPaid(b, category))));
    // What is left to pay depends on every payment. One that matches no other record by amount may be a separate one.
    const all: Item[] = own.filter(p => p.paidConverted).map(p => ({ stop: p.stop, amount: { low: p.paidConverted!, high: p.paidConverted! }, category }));
    for (const list of [said(evidence, "customer_actual", category).map(proof), plans.map(b => ownPaid(b, category))]) {
      const known = [...all], sum = sum3(list.map(x => x.amount)); if (known.length && sum !== null && sum === sum3(known.map(x => x.amount)) && !list.some(x => known.every(y => differs(x, y))) && list.length + known.length > 2) { if (new Set(list.map(x => x.stop)).size === 1) for (const y of known) y.stop ??= list[0].stop; continue; }
      for (const x of list) { const i = known.findIndex(y => !!x.amount && y.amount?.low === x.amount.low && !differs(x, y)); if (i < 0) { all.push(x); continue; }
        // The same payment, seen twice. What one record says about it then counts for both.
        const [y] = known.splice(i, 1); y.stop ??= x.stop; y.dates ??= x.dates; y.places ??= x.places; } }
    return { id: own[0].id, category, counted, recorded, most: Math.max(recorded, all.reduce((n, x) => n + (x.amount?.low ?? 0), 0)) };
  });
  const countedPaid = paidPools.reduce((n, p) => n + p.counted, 0), allPlan = sumPaid(inside) ?? 0, moving = loosePaid.filter(b => b.type !== "other");
  // Costs that share a booking are added up together, so one payment is not counted under each of them.
  const pooled = linked([...paidPools.map(p => [p.category]), ...moving.map(b => wide(b, plain3(b)).kinds ?? [sure(b)!])]).reduce((n, group) => {
    const pools = paidPools.filter(p => group.includes(p.category)), counted = prices.filter(p => p.included && group.includes(p.category) && p.paidConverted).map((p): Item => ({ stop: p.stop, amount: { low: p.paidConverted!, high: p.paidConverted! }, category: p.category }));
    const plans = inside.filter(b => { const k = b.type === "other" ? [] : wide(b, plain3(b)).kinds ?? [sure(b)!]; return k.some(c => group.includes(c)); }).map(b => wide(b, ownPaid(b, only(b)!)));
    return n + Math.max(pools.reduce((m, p) => m + p.recorded, 0), joined(counted, group.flatMap(c => pools.some(p => p.category === c) || moving.length ? said(evidence, "customer_actual", c) : []).filter(e => !left(e.category)).map(proof), plans));
  }, 0);
  // A booking that could belong to several categories may already be counted. The same amount in one of them says it is.
  const open = paidPools.filter(p => p.counted > 0 && p.recorded === p.counted), spare = receipts.filter(e => !left(e.category)).map(proof), unclear = loosePaid.reduce((n, b) => { const paid = sumPaid([b]) ?? 0, as = wide(b, ownPaid(b, only(b)!)), could = as.kinds ?? (as.category ? [as.category] : undefined), i = open.findIndex(p => p.counted === paid && (!could || could.includes(p.category))), j = spare.findIndex(x => x.amount?.low === paid && !separate(as, x)); if (i >= 0) { open.splice(i, 1); return n; } if (j >= 0) { spare.splice(j, 1); return n; } return n + paid; }, 0);
  /** Without this, "still to pay" would be wrong. */
  const recorded = Math.max(pooled, allPlan), upTo = Math.max(recorded, paidPools.reduce((n, p) => n + p.most, 0) + unclear), over = (test: (p: typeof paidPools[number]) => boolean) => paidPools.filter(test).map(p => p.id), uncounted = [over(p => p.recorded > p.counted), over(p => p.most > p.recorded)].find(x => x.length) ?? [];
  // Payments with no rate are left out of every sum above, so they are named on their own.
  const foreign = new Map<Currency, number>(), lines = prices.filter(p => p.included && p.paid?.minor && p.paidConverted === null);
  const unrated = (minor: number, currency: Currency) => !inTrip({ low: minor, high: minor }, currency), abroad = receipts.filter(e => !left(e.category) && unrated(e.amount!.low, e.currency!)), away = inside.filter(b => unrated(b.paid!.minor, b.paid!.currency));
  for (const c of new Set([...abroad.map(e => e.currency!), ...away.map(b => b.paid!.currency)]))
    foreign.set(c, joined(abroad.filter(e => e.currency === c).map(raw), away.filter(b => b.paid!.currency === c).map(b => wide(b, plain3(b))), lines.filter(p => p.paid!.currency === c).map(typed)));
  const paidForeign = [...foreign].filter(([c, n]) => n > lines.reduce((sum, p) => sum + (p.paid!.currency === c ? p.paid!.minor : 0), 0)).map(([currency, minor]) => ({ minor, currency }));
  const paidMore = upTo > countedPaid ? { ids: uncounted, counted: countedPaid, recorded, upTo } : undefined;

  /* A booking for something the trip does not list at all. The total cannot include it. */
  const unlisted: Unlisted[] = [];
  for (const { type, ids, amount } of loose) {
    const category = pricedAs[type][0];
    if (orphans.some(e => e.category === category)) continue;
    unlisted.push({ category, evidence: ids, amounts: [{ amount, currency: decision.currency }] }); conflicts.push(category);
    issues.push(issue("PRICE_NOT_IN_TOTAL", "potential_conflict", [category, ...ids], `This total does not include the ${nouns[category]} booking you paid for.`, { facts: { category, unlisted: 1, ...(amount ? { ...amount, currency: decision.currency } : {}) }, needsInput: true }));
  }
  for (const category of [...new Set(orphans.map(e => e.category))].sort()) {
    const all = orphans.filter(e => e.category === category), ids = all.map(e => e.id).sort(), clear = all.every(e => e.amount && e.currency && e.currency === all[0].currency && e.verification !== "conflicting");
    // The bookings or the payments for them, whichever is more, and anything paid for one that was cancelled.
    const part = (keep: (e: PriceEvidence) => boolean) => total(all.filter(keep).map(e => e.amount!)), books = clear ? part(e => e.source === "customer_booking") : null, pays = clear ? part(e => e.source !== "customer_booking" && !refunds.includes(e)) : null;
    const amounts: Unlisted["amounts"] = books && pays ? [{ amount: total([{ low: Math.max(books.low, pays.low), high: Math.max(books.high, pays.high) }, part(e => refunds.includes(e))]), currency: all[0].currency! }] : all.map(e => ({ amount: e.verification === "conflicting" || !e.amount ? null : { ...e.amount }, currency: e.currency ?? null })), sum = clear ? amounts[0].amount : null;
    if (sum && sum.high === 0) continue;
    unlisted.push({ category, evidence: ids, amounts }); conflicts.push(category);
    issues.push(issue("PRICE_NOT_IN_TOTAL", "potential_conflict", [category, ...ids], `This total does not include the ${nouns[category]} cost you recorded.`,
      { evidence: ids, facts: { category, unlisted: 1, ...(sum ? { low: sum.low, high: sum.high, currency: amounts[0].currency! } : {}) }, needsInput: true }));
  }

  const counted = prices.filter(p => p.included);
  const ids = (test: (p: ClassifiedPrice) => boolean) => counted.filter(test).map(p => p.id);
  const firm = (p: ClassifiedPrice) => p.kind === "customer_booking" || p.kind === "customer_actual";
  const examples = ids(p => p.kind === "fictional_example"), missing = ids(p => !p.amount);
  const stale = ids(p => p.freshness === "expired" || p.freshness === "stale");
  const summary: EvidenceSummary = {
    quality: examples.length ? "example" : missing.length || decision.incomplete ? "incomplete" : counted.every(firm) ? "confirmed"
      : counted.some(firm) ? "mixed" : "estimated",
    needsReview: stale.length > 0 || conflicts.length > 0,
    known: ids(p => !!p.amount && firm(p)), assumed: ids(p => !!p.amount && !firm(p)), missing, stale,
    paid: ids(p => !!p.paid?.minor), unverified: ids(p => !!p.amount && !p.reservation && !p.explicitZero),
    conflicts: [...new Set(conflicts)].sort(), examples, ...(unlisted.length ? { unlisted } : {}), ...(paidMore ? { paidMore } : {}), ...(paidForeign.length ? { paidForeign } : {}), ...(paidOutside.length ? { paidOutside } : {}),
  };
  return { prices, issues: tidy([...issues, ...duplicateCosts(prices)]), summary };
}

/** The same leg priced twice, for example inside a multi-city fare and again as intercity travel. */
function duplicateCosts(prices: ClassifiedPrice[]): Issue[] {
  const legs = new Map<string, ClassifiedPrice[]>();
  for (const p of prices) if (p.included) for (const leg of new Set(p.covers)) legs.set(leg, [...(legs.get(leg) ?? []), p]);
  return [...legs].filter(([, list]) => list.length > 1).map(([leg, list]) => issue("TRANSPORT_COST_DUPLICATED",
    "confirmed_conflict", [leg, ...list.map(p => p.id)], `${list.map(p => p.label).join(" and ")} both include the same journey.`,
    { severity: "important", needsInput: true, facts: { leg } }));
}

/** Amounts the customer confirmed or paid must survive a recalculation unless they changed them. */
export function lostAmounts(before: ClassifiedPrice[], after: ClassifiedPrice[], changedByCustomer: Category[] = []): Issue[] {
  const issues: Issue[] = [];
  for (const old of before) {
    // A quote for the same amount can relabel a line. The customer still entered it.
    const marked = old.kind === "customer_booking" || old.kind === "customer_actual", firm = marked || old.entered;
    if (!old.original || changedByCustomer.includes(old.category) || (old.included ? !firm && !old.paid?.minor : !old.paid?.minor)) continue;
    const now = after.find(p => p.id === old.id && (p.included || !old.included));
    const what = nouns[old.category];
    if (!now?.original || (firm && (!same(now.original.range, old.original.range) || now.original.currency !== old.original.currency)))
      issues.push(issue("PRICE_LOST", "confirmed_conflict", [old.id], `Your ${what} amount was changed or dropped without your say.`));
    else if (old.paid!.minor > (now.paid?.minor ?? 0) || (old.paid!.minor && old.paid!.currency !== now.paid?.currency))
      issues.push(issue("BOOKING_PAYMENT_LOST", "confirmed_conflict", [old.id], `The amount you already paid for ${what} is missing.`));
    else if (marked && !["customer_booking", "customer_actual"].includes(now.kind) && (now.kind === "customer_estimate" || !now.entered))
      issues.push(issue("PRICE_LOST", "confirmed_conflict", [old.id], `Your ${what} amount is no longer marked as yours.`));
  }
  return tidy(issues);
}
