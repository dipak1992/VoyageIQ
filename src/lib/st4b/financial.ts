import { z } from "zod";
import type { Snapshot } from "../decision/snapshot";

const observed=z.iso.date();
const expiry=z.iso.datetime({offset:true});
export function currentPrice(p:{observedOn?:string; expiresAt?:string}, now:number) {
  return Number.isFinite(now) &&
    (p.observedOn===undefined || (observed.safeParse(p.observedOn).success && Date.parse(p.observedOn)<=now)) &&
    (p.expiresAt===undefined || (expiry.safeParse(p.expiresAt).success && Date.parse(p.expiresAt)>now));
}

const id = z.string().regex(/^[A-Za-z0-9_.:-]{1,80}$/);
const minor = z.number().int().nonnegative().safe();
const payment = z.object({ id, minor: minor.positive(), currency: z.string() }).strict();
// A verified link covers a whole calculated line. Travel and room charges
// additionally need gross pricing for this party, including mandatory fees.
const coverage = z.object({
  adults:minor, children:minor, infants:minor, rooms:minor,
  taxesIncluded:z.literal(true), mandatoryFeesIncluded:z.literal(true),
  pricing:z.discriminatedUnion("basis",[
    z.object({basis:z.literal("total")}).strict(),
    z.object({basis:z.literal("passenger"),adult:minor,child:minor,infant:minor}).strict(),
    z.object({basis:z.literal("room-night"),rate:minor,nights:minor.positive()}).strict()
  ])
}).strict();
export type Coverage=z.infer<typeof coverage>;

function covers(c:Coverage, snapshot:Snapshot, amount:number, lodging:boolean) {
  const p=snapshot.decision.party;
  if (c.adults!==p.adults || c.children!==p.kids || c.infants!==p.infants || c.rooms!==p.rooms) return false;
  const q=c.pricing;
  if (q.basis==="total") return true;
  const total=q.basis==="room-night"
    ? lodging && q.nights===snapshot.decision.nights && q.nights*q.rate*p.rooms
    : !lodging && (q.adult*p.adults + q.child*p.kids + q.infant*p.infants);
  return total===amount && Number.isSafeInteger(total);
}
const record = z.object({
  id, type: z.enum(["activity","train","stay","restaurant","flight","transfer","other"]),
  status: z.enum(["customer_confirmed","provider_confirmed","cancelled","unconfirmed"]),
  paid: z.object({ minor, currency: z.string() }).strict().optional(),
  payments: z.array(payment).max(40).optional(),
  link: z.object({
    costIndex: minor, sourceId: id, bookingId: id, verification: z.literal("verified"),
    coverage:coverage.optional(), category: z.string(), currency: z.string(), minor,
  }).strict().optional(),
}).strict();
export const obligations = z.array(record).max(40);
const classes: Record<z.infer<typeof record>["type"], string[]> = {
  activity:["activities"], stay:["accommodation"], flight:["flights","intercity"],
  train:["transport","intercity"], restaurant:["food"], transfer:["airport_transfer","transport"], other:[]
};
export const clarify = "Which cost includes this reservation and its payments? Confirm the link before comparing.";

// Independent of optional intelligence. An owner import is scoped to one exact
// check receipt. Its costIndex identifies a line in that immutable calculation.
// Verification is a server assertion. No request field supplies these records.
export function financialQuestion(snapshot: Snapshot, rows: unknown): string | undefined {
  if (snapshot.input.details?.bookings?.length) return clarify;
  const parsed = obligations.safeParse(rows);
  if (!parsed.success) return clarify;
  const ids = new Set<string>(), costs = new Set<number>();
  function fresh(key:string) {
    if (ids.has(key)) return false;
    ids.add(key);
    return true;
  }
  for (const b of parsed.data) {
    if (!fresh(b.id)) return clarify;
    if (b.status === "cancelled") return "What loss and refund can you verify for the cancelled reservation?";
    if (b.status === "unconfirmed" && !b.paid && !b.payments?.length && !b.link) continue;
    const a = b.link;
    if (!a || !fresh(a.sourceId) || a.bookingId !== b.id || costs.has(a.costIndex)) return clarify;
    costs.add(a.costIndex);
    const line = snapshot.decision.lines[a.costIndex];
    if (!line || !classes[b.type].includes(line.category) || a.category !== line.category ||
        a.currency !== line.currency || line.source !== "customer" || line.example ||
        a.minor !== line.original?.low || a.minor !== line.original.high ||
        (line.included ? !line.converted || line.paidConverted === null :
          !snapshot.input.details?.excluded?.includes(line.category)) ||
        line.paid !== (b.paid?.minor ?? 0) || line.paid > a.minor ||
        (b.paid && b.paid.currency !== a.currency)) return clarify;
    if ((a.coverage || ["stay","flight","train","transfer"].includes(b.type)) &&
        (!a.coverage || !covers(a.coverage,snapshot,a.minor,b.type==="stay")))
      return "Confirm the full party price, rooms, taxes and mandatory fees.";
    const parts = b.payments ?? [];
    if (parts.some(p=>!fresh(p.id) || p.currency !== a.currency) ||
        parts.reduce((n,p)=>n+p.minor,0) !== line.paid) return clarify;
  }
}

export function limited(snapshot: Snapshot, reason:string): Snapshot {
  const d=snapshot.decision;
  const decision: Snapshot["decision"] & {comparisonOnHold:true}={...d,comparisonOnHold:true,state:d.state==="OVER_BUDGET" ? d.state : "INCOMPLETE",
    incomplete:true,comparable:false,difference:null,gaps:[reason,...d.gaps.filter(g=>g!==reason)],
    nextAction:reason,uncertainty:reason,reliability:"Limited information"};
  return {input:snapshot.input,decision};
}
