import {landing,referrer,segment} from "./landing";
import type {Name, Method, Dimensions} from "./contract";
import type { TripResponse, TripInputData } from "@/types/trip";

const storageKey = "snaptrip_local_measurement_v1";
const timeout = 30 * 60_000;
type State = { salt: string; session: string; person: string; member: boolean; last: number; seen: string[] };
let state: State | undefined;
let epoch = 0;
let chain = Promise.resolve();
let linkGuest = false;
let pendingAuth: { name: Name; link: boolean } | undefined;
let inputMethod: Method | undefined;
const rendered = new Map<string, { method?: Method; action: string }>();

export function localEnabled() {
  return (
    process.env.NEXT_PUBLIC_ST1D_LOCAL === "1" &&
    typeof window !== "undefined" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)
  );
}
export function consented() {
  try {
    return localEnabled() && !!sessionStorage.getItem(storageKey);
  } catch {
    return false;
  }
}
export function forget() {
  epoch++;
  state = undefined;
  pendingAuth = undefined;
  linkGuest = false;
  inputMethod = undefined;
  rendered.clear();
  try {
    if (localEnabled()) sessionStorage.removeItem(storageKey);
  } catch {}
}
export function attachGuest(yes: boolean) {
  linkGuest = yes;
}
export function authentication(signup: boolean) {
  if (!consented()) return;
  pendingAuth = { name: signup ? "signup_completed" : "login_return_completed", link: linkGuest };
}
function queue(task: (revision: number) => Promise<void>) {
  const revision = epoch;
  chain = chain
    .then(async () => {
      if (epoch === revision) await task(revision);
    })
    .catch(() => {});
  return chain;
}
async function opaque(salt: string, kind: string, key: string) {
  const bytes = new TextEncoder().encode(JSON.stringify([salt, kind, key]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
}
function fresh() {
  return {
    salt: crypto.randomUUID(),
    session: crypto.randomUUID(),
    person: "",
    member: false,
    last: Date.now(),
    seen: [] as string[],
  };
}

// A successful credential flow is the only possible guest bridge. Other switches reset the session.
export function bind(account?: string, grant = false) {
  if (!localEnabled() || (!grant && !consented())) return;
  return queue(async (revision) => {
    const next: State = grant ? fresh() : JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (!next) return;
    const member = !!account;
    const actor = (s: State) => opaque(s.salt, member ? "account" : "guest", account ?? s.session);
    const person = await actor(next);
    if (epoch !== revision) return;
    const attach =
      !!pendingAuth && member && !next.member && pendingAuth.link && Date.now() - next.last < timeout;
    if (!grant && next.person !== person && !attach) {
      forget();
      return;
    }
    if (Date.now() - next.last >= timeout) {
      next.session = crypto.randomUUID();
      next.seen = [];
    }
    next.person = member ? person : await actor(next);
    if (epoch !== revision) return;
    next.member = member;
    sessionStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    if (member && pendingAuth) {
      const name = pendingAuth.name;
      pendingAuth = undefined;
      linkGuest = false;
      note(name);
    }
  });
}

export function note(name: Name, details: Dimensions = {}, trip?: string, action?: string) {
  if (!consented()) return;
  const time = Date.now();
  return queue(async (revision) => {
    const s = state;
    if (!s || !consented()) return;
    if (time - s.last >= timeout) {
      s.session = crypto.randomUUID();
      s.seen = [];
      if (!s.member) s.person = await opaque(s.salt, "guest", s.session);
    }
    const {observation,identity}=await import("./contract");
    if(revision!==epoch || !consented())return;
    const parsed = observation.safeParse({
      ...details,
      v: 1,
      source: "local_synthetic",
      name,
      time,
      session: s.session,
      person: s.person,
      member: s.member,
      device: window.innerWidth < 768 ? "mobile" : "desktop",
      decision: trip ? await opaque(s.salt, "trip", trip) : undefined,
      action: action ? await opaque(s.salt, "action", action) : undefined,
    });
    if (!parsed.success || revision !== epoch || !consented()) return;
    const row = parsed.data;
    const id = await opaque(s.salt, "event", identity(row));
    if (revision !== epoch || !consented() || s.seen.includes(id)) return;
    s.last = time;
    s.seen = [...s.seen.slice(-499), id];
    sessionStorage.setItem(storageKey, JSON.stringify(s));
    // Only the isolated test harness listens. No network, transport, SDK or DOM capture.
    window.dispatchEvent(new CustomEvent("snaptrip:local:v1", { detail: row }));
  });
}
export function view(path: string) {
  if (!consented()) return;
  const page = landing(path);
  if (page) {
    note("eligible_landing_viewed", { page, channel: referrer(document.referrer, location.origin) });
    if (page.startsWith("/destinations/")) note("destination_guide_viewed", { page });
    if (page.startsWith("/blog/")) note("article_viewed", { page });
    if (segment(page) === "nepal") note("nepal_guide_viewed", { page });
    if (page === "/pricing") note("pricing_viewed");
  }
  if (path === "/auth/signup") note("signup_started");
}
export function start(method: Method) {
  if (!consented()) return;
  inputMethod = method;
  note("planning_started", { method });
  note("input_method_selected", { method });
}
export function requested(input: TripInputData, action: string) {
  if (!consented()) return;
  const method = location.pathname === "/snap-trip" ? inputMethod : "text";
  if (method) start(method);
  if (method === "text") note("text_input_submitted", { method }, undefined, action);
  if (input.destinationCountry || input.specificDestination)
    note("destination_confirmed", { method }, undefined, action);
  if (input.details?.confirmed) {
    note("traveler_details_confirmed", { method }, undefined, action);
    note("budget_confirmed", { method }, undefined, action);
    if (input.details.costs?.length) note("expense_confirmed", { method }, undefined, action);
  }
  note("decision_requested", { method }, undefined, action);
}
export function generated(trip: TripResponse, action: string) {
  if (consented() && trip.role === "owner" && trip.decision)
    rendered.set(trip.id, { method: inputMethod, action });
}
export function present(trip: TripResponse) {
  const entry = rendered.get(trip.id);
  if (!entry || !trip.decision || trip.role !== "owner") return;
  rendered.delete(trip.id);
  const details = {
    method: entry.method,
    verdict: trip.decision.state,
    incomplete: trip.decision.incomplete,
  };
  note("decision_rendered", details, trip.id, entry.action);
  if (details.incomplete) note("decision_incomplete", { method: entry.method }, trip.id, entry.action);
  note("budget_verdict_presented", details, trip.id, entry.action);
}

// Preserve fetch behavior even if the local observation sink is absent or blocked.
export async function saveRequest(id: string, body: object) {
  const action = attempt();
  note("save_requested", {}, id, action);
  try {
    const res = await fetch("/api/trip/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) note("trip_save_failed", { failure: "rejected" }, id, action);
    else if (consented()) {
      try {
        void res
          .clone()
          .json()
          .then((data) => {
            if (data.saved === true) note("trip_saved", {}, id, action);
          })
          .catch(() => {});
      } catch {}
    }
    return res;
  } catch (error) {
    note("trip_save_failed", { failure: "unavailable" }, id, action);
    throw error;
  }
}
export function attempt() {
  try {
    return consented() ? crypto.randomUUID() : undefined;
  } catch {
    return undefined;
  }
}
