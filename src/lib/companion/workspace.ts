import { assessTrip, planFromSnapshot, checkProtection, type TripPlan } from "@/travel-intelligence";
import { assessRoute, reconcile } from "@/travel-routing";
import { assessPreferences, PROFILE_VERSION, type Preference } from "@/travel-personalization";
import { Conflict, type Tx } from "../commerce/core";
import { tripScope } from "../trip-access";
import { checkTripAccess, rights } from "../trip-limits";
import { snapshot, type Snapshot } from "../decision/snapshot";
import { shiftDate } from "../decision/calendar";
import { currencies, minor } from "../decision/money";
import { financialQuestion, limited } from "../st4b/financial";
import { digest } from "../st4b/store";
import { hasNepalEvidence } from "../nepal/identity";
import { legacyVenue } from "../legacy-venue";
import { getContinentImage } from "../unsplash";
import { EDITORIAL_IMAGES } from "../editorial-images";
import { environment } from "../environment";
import { capabilities } from "./capabilities";
import { evidenceSchema, zoneFor, type Evidence } from "./evidence";
import { slot, summarize } from "./today";
import type { Budget, Day, MayaContext, Place, StopItem, Workspace } from "./contracts";

export function balance(s: Snapshot, records: Evidence["obligations"] = []): Budget {
  const reason = financialQuestion(s, records);
  const d = (reason ? limited(s, reason) : s).decision;
  const {
    currency,
    budget,
    state,
    gaps,
    scope,
    total,
    paid,
    remaining,
    difference,
    incomplete,
    uncertainty,
    comparable,
    nextAction,
  } = d;
  return {
    paymentReview: reason,
    currency,
    budget,
    state,
    gaps,
    scope,
    total,
    paid,
    remaining,
    difference,
    incomplete,
    uncertainty,
    comparable,
    nextAction,
    lines: d.lines.map((l) => ({
      category: l.category,
      amount: l.converted,
      paid: l.paidConverted,
      source: l.source,
      included: l.included,
      protected:
        !!records.some((r) => r.link?.category === l.category) ||
        !!l.paid ||
        !!s.input.details?.locked?.includes(l.category),
    })),
  };
}

function place(name: string, record?: Place, city = false): Place {
  const { point, media } = record ?? {};
  const art = EDITORIAL_IMAGES.destinations.find((x) => x.name === name);
  const query = point ? [point.latitude, point.longitude].join(",") : name;
  return {
    point,
    directionBasis: point ? "verified_point" : name ? "search" : undefined,
    media:
      media ??
      (art
        ? { kind: "illustration", src: art.src, alt: "Illustration for " + name }
        : city
          ? { kind: "illustration", src: getContinentImage(name), alt: "Travel illustration" }
          : undefined),
    directions: query
      ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(query)
      : undefined,
  };
}

export const legacyDays = (days: Day[]) =>
  days.map((d) => ({
    dayNumber: d.number,
    theme: d.theme,
    summary: "",
    date: d.date,
    items: d.items.map((i) => ({ ...i, estimatedCost: 0 })),
  }));
export function assessment(s: Snapshot, c: MayaContext, now: Date, previous?: TripPlan) {
  const tripId = c.tripId,
    revision = c.revision,
    stamp = now.toISOString();
  const plan = planFromSnapshot(s, {
    id: tripId,
    revision,
    itinerary: legacyDays(c.days),
    zones: c.destinations.map((d) => d.zone),
  });
  const protection = checkProtection(previous ?? plan, plan);
  const route = assessRoute({ plan, now: stamp });
  const decision = assessTrip({
    snapshot: s,
    plan,
    now: stamp,
    rates: s.decision.lines.flatMap((l) => (l.rate ? [l.rate] : [])),
  });
  const combined = reconcile(decision, route, protection);
  const base = { answer: "stated", scope: "group", source: "customer", strength: "essential" } as const;
  const preferences: Preference[] = [
    { ...base, id: "pace", kind: "pace", value: { pace: s.input.travelPace } },
  ];
  for (const need of c.preferences.accessibility)
    preferences.push({ ...base, id: "access-" + preferences.length, kind: "access", value: { need } });
  const personal = assessPreferences({
    plan,
    decision,
    route,
    now: stamp,
    preferences: { tripId, revision, version: PROFILE_VERSION, preferences },
    combined: { tripId, revision, value: combined },
    protection: { tripId, revision, value: protection },
  });
  return { plan, combined, personal, protection };
}
export async function workspace(db: Tx, userId: string, id: string, now: Date, date?: string) {
  const unavailable = () => new Conflict("Trip unavailable.", 404);
  if (id.startsWith("check-st4b-")) throw unavailable();
  const trip = await db.trip.findFirst({
    where: { id, ...tripScope(userId, "owner") },
    include: {
      input: true,
      series: true,
      companionEvidence: true,
      notes: { where: { userId }, select: { content: true } },
      user: { select: { profile: true } },
      destinations: {
        orderBy: { rank: "asc" },
        include: {
          destination: true,
          accommodations: true,
          restaurants: true,
          itineraryDays: {
            orderBy: { dayNumber: "asc" },
            include: { items: { orderBy: { orderIndex: "asc" } } },
          },
        },
      },
    },
  });
  if (!trip?.input || !trip.user || (trip.series && trip.series.userId !== userId)) throw unavailable();
  if (trip.series && trip.series.headId !== trip.id)
    throw new Conflict("Reopen the latest version of this trip.");
  const current = trip.decisionStale ? null : snapshot(trip.decisionSnapshot, trip.seriesId);
  const input = current?.input ?? trip.input;
  const details = current?.input.details;
  const raw = trip.companionEvidence?.payload;
  // Other revision tools can copy a schedule without rebinding supplier IDs.
  // Absence on a newer version must not imply that previous obligations vanished.
  const needsReconciliation =
    !raw &&
    trip.seriesId &&
    trip.parentId &&
    (await db.trip.findFirst({
      where: {
        userId,
        seriesId: trip.seriesId,
        version: { lt: trip.version },
        companionEvidence: { isNot: null },
      },
      select: { id: true },
    }));
  const parsed = raw != null ? evidenceSchema.safeParse(raw) : null;
  if (
    parsed &&
    (!parsed.success || (parsed.data.source === "fixture" && (!environment().local || process.env.VERCEL)))
  )
    throw new Conflict("Review the saved evidence for this version.");
  const evidence: Evidence = parsed?.data ?? { version: 1, source: "verified", destinations: {}, items: {} };
  const caps = capabilities(),
    review: string[] = [];
  const revision = digest([
    trip.id,
    trip.updatedAt.toISOString(),
    trip.series?.sequence,
    trip.decisionSnapshot,
    trip.destinations,
    raw,
    trip.user.profile,
  ]);
  const profile = trip.user.profile;
  const destinations = trip.destinations.map(
    ({ destination: { name, country, timezone }, destinationSlug: slug }) => ({
      name,
      country,
      slug,
      zone: zoneFor(name, country, evidence.destinations[slug]?.zone ?? timezone ?? undefined),
    }),
  );
  const days: Day[] = trip.destinations.flatMap((td, k) =>
    td.itineraryDays.map((day) => {
      const { name: city, zone } = destinations[k];
      const items = day.items.map((i): StopItem => {
        const e = evidence.items[i.id];
        const { start, end } = slot(i.timeSlot);
        const overlaps = details?.bookings?.some(
          (b) => b.day === day.dayNumber && (start == null || end == null || (b.end > start && b.start < end)),
        );
        const type = i.type === "activity" || i.type === "rest" || i.type === "meal" ? i.type : "transport";
        const usable = e?.expires && Date.parse(e.expires) > now.getTime();
        return {
          id: i.id,
          type,
          title: i.title,
          description: i.description,
          location: i.location ?? undefined,
          ...place(i.location ? i.location + ", " + city : "", e),
          timeSlot: i.timeSlot,
          start,
          end,
          duration: i.duration,
          orderIndex: i.orderIndex,
          paid: !!e?.paid,
          booked: !!e?.booked,
          locked: !!(
            overlaps ||
            e?.locked ||
            i.bookingUrl ||
            (type === "activity" && details?.locked?.includes("activities"))
          ),
          completed: !!e?.completed,
          outdoor: e?.outdoor,
          walkingMinutes: e?.walkingMinutes,
          costMinor: e?.allocatedMinor,
          transfer: caps.routeEvidence && usable ? e?.transfer : undefined,
        };
      });
      return {
        id: day.id,
        number: day.dayNumber,
        date: day.date ?? undefined,
        city,
        zone,
        theme: day.theme,
        items,
      };
    }),
  );
  const from = current?.input.departureDate ?? days[0]?.date;
  const aligned = days.every(
    (day, index) => day.number === index + 1 && (!from || day.date === shiftDate(from, index)),
  );
  if (!aligned) review.push("Check calendar dates against the saved day order.");
  const restricted = hasNepalEvidence(
    input.destinationCountry,
    input.departureCity,
    current?.input.specificDestination,
    ...destinations.flatMap((d) => [d.name, d.country]),
    ...days.flatMap((d) => d.items.flatMap((i) => [i.title, i.location, i.description])),
  );
  const identifiers = new Set(days.flatMap((d) => d.items.map((i) => i.id)));
  if (Object.keys(evidence.items).some((id) => !identifiers.has(id)))
    throw new Conflict("Reconcile outdated activity evidence.");
  const currency = currencies.find((c) => c === input.currency);
  const c: MayaContext = {
    tripId: id,
    revision,
    sequence: trip.series?.sequence ?? 0,
    version: trip.version,
    origin: input.departureCity,
    travelers: input.travelers,
    kids: current?.input.kids,
    infants: details?.infants,
    preferences: {
      pace: input.travelPace,
      interests: input.interests,
      accessibility: input.accessibility ?? [],
      dietary: input.dietaryNeeds ?? [],
    },
    constraints: details?.constraints ?? [],
    destinations,
    days,
    budget: current ? balance(current, evidence.obligations) : undefined,
    currency: input.currency,
    budgetMinor: currency ? minor(input.budget, currency) : undefined,
    dates: { from, to: details?.returnDate ?? (from ? shiftDate(from, input.days - 1) : undefined) },
    lodging: trip.destinations.flatMap((d) =>
      d.accommodations
        .filter((a) => !legacyVenue(a.name, d.destination.name))
        .map((a) => ({
          name: a.name,
          type: a.type,
          neighborhood: a.neighborhood ?? undefined,
          stop: d.destinationSlug,
        })),
    ),
    bookings: (evidence.obligations ?? []).map((b) => ({
      type: b.type,
      status: b.status,
      protected: b.status !== "unconfirmed" || !!b.paid?.minor,
    })),
    savedPreferences: profile
      ? {
          pace: profile.preferredPace ?? undefined,
          interests: profile.interests,
          travelerType: profile.travelerType ?? undefined,
        }
      : undefined,
    reservations: details?.bookings ?? [],
    arrival: details?.arrivalMinute,
    departure: details?.departureMinute,
    transferMinutes: details?.transitMinutes,
    restricted,
    review,
    routeStatus: "not_checked",
    preferenceIssues: [],
    feasibility: current?.decision.feasibility,
  };
  if (
    needsReconciliation ||
    (days.some((d) => d.items.some((i) => i.paid)) &&
      !evidence.obligations?.some((b) => b.paid?.minor && b.type === "activity"))
  ) {
    c.bookingReview = true;
    review.push(
      "Reconcile the previous booking or payment evidence with this itinerary before making changes.",
    );
    delete c.budget;
  }
  if (c.budget) {
    const allocated = Object.values(evidence.items).reduce((sum, i) => sum + (i.allocatedMinor ?? 0), 0);
    const activities = c.budget.lines.find((l) => l.category === "activities" && l.included);
    if (allocated > (activities?.amount?.low ?? 0) - (activities?.paid ?? 0))
      throw new Conflict("Review the activity allocations.");
  }
  if (!current) review.push("A current estimate is missing. Review costs before comparing.");
  if (current?.decision.lines.some((l) => l.example)) {
    review.push("Example prices need verification.");
    delete c.budget;
  }
  if (!details?.mode || (details.mode === "air" && (c.arrival == null || c.departure == null)))
    review.push("Travel times are incomplete. Flight connections are unverified.");
  if (destinations.length > 1) review.push("Confirm transfers between destinations separately.");
  if (!days.every((d) => d.zone)) review.push("Destination time zone unknown.");
  if (c.lodging.length) review.push("Lodging suggestions are not reservations.");
  let assessed: ReturnType<typeof assessment> | undefined;
  if (current && !restricted) {
    try {
      assessed = assessment(current, c, now);
      c.preferenceIssues = assessed.personal.issues.map((i) => i.code);
      c.routeStatus = assessed.combined.status;
      if (assessed.combined.holds.includes("nepal_review")) c.restricted = true;
    } catch {
      review.push("Route or preference checks are incomplete.");
    }
  }
  const access = rights(await checkTripAccess(userId, db), trip);
  const canAdjust = !!(
    caps.fix &&
    aligned &&
    !c.bookingReview &&
    (!current || !financialQuestion(current, evidence.obligations ?? [])) &&
    access.canModify &&
    !access.creditRequired &&
    current &&
    c.budget &&
    !c.restricted &&
    assessed &&
    !assessed.combined.holds.length &&
    assessed.personal.status !== "invalid_input" &&
    trip.series &&
    days.length === input.days
  );
  const versions = trip.seriesId
    ? await db.trip.findMany({
        where: { seriesId: trip.seriesId, userId },
        select: { id: true, version: true },
        orderBy: { version: "desc" },
      })
    : [{ id, version: trip.version }];
  const view: Workspace = {
    context: c,
    role: "owner",
    shared: !!trip.shareId,
    public: trip.isPublic,
    canAdjust,
    today: summarize(c, now, date, canAdjust),
    history: versions.map((v) => ({ ...v, current: v.id === id })),
    destinations: trip.destinations.map(
      ({ destinationSlug: slug, destination, restaurants, itineraryDays }) => ({
        slug,
        ...place(destination.name + ", " + destination.country, evidence.destinations[slug], true),
        days: itineraryDays.map((d) => d.dayNumber),
        restaurants: restaurants
          .filter((r) => !legacyVenue(r.name, destination.name))
          .map(({ name, meal, cuisine }) => ({ name, meal, cuisine })),
      }),
    ),
    notes: [
      ...trip.notes.map((n) => ({ text: n.content })),
      ...trip.destinations.flatMap((td) =>
        td.itineraryDays.flatMap((d) => (d.note ? [{ day: d.dayNumber, text: d.note }] : [])),
      ),
    ],
  };
  return { view, current, trip, evidence, assessed };
}
export type Loaded = Awaited<ReturnType<typeof workspace>>;
