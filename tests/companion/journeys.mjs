import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest } from "next/server.js";

const socket = process.env.SOCKET;
assert.match(socket, /^\/private\/tmp\/snaptrip-local\.\w{8}$/);
assert(!process.env.DATABASE_URL && !process.env.VERCEL);
const dep = createRequire(process.env.FIXTURES + "/package.json");
const { PrismaPg } = dep("@prisma/adapter-pg");
const pool = new (dep("pg").Pool)({ host: socket, port: 54963, user: "companion", database: "postgres" });
const [identity] = (await pool.query("SELECT current_setting('data_directory') dir,inet_server_addr() address"))
  .rows;
assert.equal(identity.dir, socket + "/data");
assert.equal(identity.address, null);
await pool.query(readFileSync(socket + "/schema.sql", "utf8"));
await pool.end();

Object.assign(process.env, {
  SNAPTRIP_ENV: "local",
  LOCAL_AI_MODE: "fixture",
  LOCAL_DATABASE_URL: "postgres://localhost/app",
  LOCAL_APP_ORIGIN: "http://127.0.0.1:3881",
  LOCAL_JWT_SECRET: randomBytes(40).toString("hex"),
});
const { PrismaClient } = await import("../../src/generated/prisma/client.ts");
const db = (globalThis.prisma = new PrismaClient({
  adapter: new PrismaPg({ host: socket, port: 54963, user: "companion", database: "postgres" }),
}));
const realDate = Date;
let clock = "2031-01-08T14:00:00Z";
globalThis.Date = class extends realDate {
  constructor(...args) {
    super(...(args.length ? args : [clock]));
  }
  static now() {
    return realDate.parse(clock);
  }
};
const origin = process.env.LOCAL_APP_ORIGIN;
const candidate = (name, country, daysRecommended) => ({
  name,
  country,
  daysRecommended,
  slug: name.toLowerCase(),
  continent: country === "Japan" ? "Asia" : "Europe",
  costIndex: 3,
  safetyIndex: 4,
  infrastructureIdx: 4,
  bestMonths: ["jan"],
  peakMonths: ["jul"],
  highlights: ["Local museum", "Town square", "City park"],
  whyThisDestination: "Synthetic family plan",
  accommodations: [{ name: "Fixture Lodge", type: "hotel" }],
  topRestaurants: [{ name: "Synthetic cafe", meal: "lunch", cuisine: "Local", priceLevel: 1 }],
});
let calls = 0,
  receivedImage = false;
globalThis.fetch = async (input, options) => {
  const u = new URL(input.url ?? input);
  assert.equal(u.origin, "http://127.0.0.1:3880");
  if (u.pathname === "/metadata/instagram") return new Response('<meta property="og:title" content="Lisbon">');
  assert.equal(u.pathname, "/v1/responses");
  calls++;
  const body = JSON.parse(options.body);
  const prompt = body.input;
  const image = Array.isArray(prompt);
  if (image) {
    const jpeg = Buffer.from(prompt[0].content[1].image_url.split(",")[1], "base64");
    const meta = await (await import("sharp")).default(jpeg).metadata();
    assert(!meta.exif && meta.format === "jpeg");
    receivedImage = true;
  }
  let output;
  if (image || String(body.instructions).includes("URL metadata"))
    output = {
      imageType: "screenshot",
      location: { city: "Porto", country: "Portugal" },
      altLocations: [{ city: "Lisbon", country: "Portugal" }],
      confidence: "medium",
      confidenceScore: 68,
      detectedText: ["private-test-ocr"],
      activities: ["City walk"],
      description: "City by the river",
      suggestedDays: 4,
      suggestedInterests: ["culture"],
      suggestedPace: "moderate",
      suggestedSeason: "winter",
    };
  else if (body.text) {
    const cities = JSON.parse(prompt.match(/exact stops in order: (\[.*\])/)[1]);
    output = {
      destinations: cities.map((city) =>
        candidate(city, city === "Tokyo" ? "Japan" : "Portugal", 4 / cities.length),
      ),
    };
  } else if (body.instructions.startsWith("Classify one travel")) {
    assert.equal(body.input, "Are we stretching ourselves thin?");
    output = "affordability";
  } else output = "What destination would you like to visit?";
  return Response.json({
    status: "completed",
    output_text: typeof output === "string" ? output : JSON.stringify(output),
  });
};
const { createToken } = await import("../../src/lib/auth.ts");
const tokens = {};
for (const id of ["A", "B", "free"]) {
  const u = await db.user.create({
    data: {
      id,
      email: id + "@example.invalid",
      passwordHash: "x",
      name: id,
      plan: id === "free" ? "free" : "pro",
      tripCredits: 2,
    },
  });
  tokens[id] = await createToken({ id, email: u.email, name: id });
}
const handlers = {};
for (const path of [
  "companion",
  "chat",
  "trip/save",
  "trip/generate",
  "trip/from-image",
  "trip/from-url",
  "trip/[id]",
  "trip/share",
  "trip/customize",
]) {
  handlers[path] = await import("../../src/app/api/" + path + "/route.ts");
}
async function call(path, body, actor = "A", status = 200) {
  const res = await handlers[path].POST(
    new NextRequest(origin + "/api/" + path, {
      method: "POST",
      headers: { origin, cookie: "token=" + (tokens[actor] ?? "expired"), "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  const data = await res.json();
  assert.equal(res.status, status, path + " " + JSON.stringify(data).slice(0, 200));
  return data;
}
const open = (tripId, date) => call("companion", { action: "open", tripId, date });
const ask = async (tripId, question, date) =>
  (await call("chat", { mode: "saved", tripId, question, date })).answer;
const makeInput = (cities, budget = 6500) => ({
  departureCity: "Dallas",
  destinationCountry: cities[0] === "Tokyo" ? "Japan" : "Portugal",
  days: 4,
  budget,
  currency: "USD",
  travelers: 4,
  kids: 2,
  kidAges: [6, 9],
  travelerType: "family",
  travelPace: "moderate",
  season: "winter",
  interests: ["culture"],
  accessibility: [],
  dietaryNeeds: [],
  departureDate: "2031-01-08",
  details: {
    destinations: cities,
    confirmed: true,
    adults: 2,
    rooms: 2,
    mode: "air",
    arrivalMinute: 480,
    departureMinute: 1380,
    transitMinutes: 0,
    costs: Object.entries({
      flights: 3100,
      accommodation: 1400,
      food: 500,
      activities: 300,
      transport: 200,
      airport_transfer: 100,
      taxes: 130,
      visa_permits: 0,
      intercity: 0,
    }).map(([category, price]) => ({
      category,
      price,
      unit: "trip",
      currency: "USD",
      paid: category === "accommodation" ? 400 : 0,
    })),
  },
});
async function generate(input) {
  const { id } = await call("trip/generate", { operationId: randomUUID(), input, confirmCredit: false });
  assert.ok(id);
  await call("trip/save", { tripId: id, keep: true });
  return id;
}

try {
  const japan = await generate(makeInput(["Tokyo"]));
  const a = await ask(japan, "Can we afford this trip?");
  assert.equal(a.calculation.budget, 650000);
  assert.match(a.direct, /4 travelers/);
  assert.equal(a.calculation.state, "WITHIN_BUDGET");
  console.log("A", a.direct);
  const portugal = await generate(makeInput(["Lisbon"], 2000));
  const b = await ask(portugal, "Does this fit our budget?");
  assert.equal(b.calculation.difference.low, 373000);
  assert.match((await ask(portugal, "Can we reduce the cost?")).direct, /Compare/);
  console.log("B", b.direct);
  const pair = await generate(makeInput(["Lisbon", "Porto"]));
  const pairDay = await db.itineraryDay.findFirstOrThrow({
    where: { tripDestination: { tripId: pair }, dayNumber: 3 },
  });
  await db.itineraryItem.create({
    data: {
      itineraryDayId: pairDay.id,
      orderIndex: -1,
      type: "transport",
      timeSlot: "06:00-08:30",
      title: "Lisbon to Porto train",
      duration: 150,
      description: "Synthetic planned transfer",
    },
  });
  const pairView = await open(pair);
  assert.match((await ask(pair, "Which cities and transfers?")).direct, /Day 3 Porto · Lisbon to Porto train/);
  assert.equal((await open(pair, "2031-01-10")).today.destination, "Porto");
  assert.deepEqual(
    pairView.context.days.map((d) => d.city),
    ["Lisbon", "Lisbon", "Porto", "Porto"],
  );
  console.log("C", (await ask(pair, "Which cities and transfers?")).direct);
  console.log("diagnostics", pairView.context.routeStatus, pairView.context.review, pairView.canAdjust);
  const family = makeInput(["Lisbon"]);
  family.details.mode = "local";
  const active = await generate(family);
  const days = await db.itineraryDay.findMany({
    where: { tripDestination: { tripId: active } },
    orderBy: { dayNumber: "asc" },
  });
  const stop = async (i, n, timeSlot, title, duration) =>
    db.itineraryItem.create({
      data: {
        itineraryDayId: days[i].id,
        orderIndex: n,
        type: "activity",
        timeSlot,
        title,
        duration,
        description: "Test stop",
      },
    });
  await db.itineraryItem.deleteMany({ where: { itineraryDay: { tripDestination: { tripId: active } } } });
  const done = await stop(0, 0, "10:00-11:00", "Breakfast walk", 60);
  const park = await stop(0, 1, "14:15-15:00", "Outdoor garden", 45);
  const locked = await stop(0, 2, "16:00-17:00", "Locked museum", 60);
  for (let d = 1; d < 4; d++) await stop(d, 0, "11:00-12:00", "Gallery " + d, 60);
  const date = "2031-01-08",
    expires = "2031-01-09T12:00:00Z";
  const indoor = (duration, costMinor = 0) => ({
    title: "Indoor " + duration,
    start: 855,
    duration,
    open: 800,
    close: 1100,
    verifiedOpenOn: date,
    expires,
    sameTransferPoint: true,
    currency: "USD",
    costMinor,
    partySize: 4,
    access: [],
    walk: 2,
  });
  const evidence = {
    version: 1,
    source: "fixture",
    destinations: { lisbon: { zone: "Europe/Lisbon" } },
    items: {
      [done.id]: { completed: true },
      [park.id]: {
        outdoor: true,
        expires,
        flexibleWindow: { on: date, open: 810, close: 960 },
        walkingMinutes: 35,
        allocatedMinor: 2000,
        alternatives: [indoor(90), indoor(40, 100000), indoor(45, 1000)],
      },
      [locked.id]: { booked: true, locked: true, expires, transfer: { minutes: 25, buffer: 15 } },
    },
  };
  await db.companionEvidence.create({ data: { tripId: active, payload: evidence } });
  const original = await open(active, date);
  console.log(
    "D initial",
    original.today.leaveBy,
    original.today.actions,
    original.context.routeStatus,
    original.context.preferenceIssues,
    original.canAdjust,
  );
  assert.equal(original.today.leaveBy, "15:20");
  assert.match((await ask(active, "When should we leave?")).direct, /15:20/);
  assert.equal((await ask(active, "What are we doing tomorrow?")).intent, "day");
  const request = { tripId: active, date, trigger: "rain" };
  const preview = async (req) => call("companion", { action: "preview", request: req });
  for (const trigger of [
    "late",
    "rain",
    "tired_children",
    "less_walking",
    "closed",
    "missed_transport",
    "spend_less",
    "break",
    "skip",
    "other",
  ]) {
    const option = await preview({
      ...request,
      trigger,
      itemId: park.id,
      detail: "Return to our group",
      delayMinutes: 0,
    });
    assert(option.recommended, trigger + " " + option.conflict);
    assert(option.recommended.stays.includes("Locked museum"));
  }
  const later = await preview({ ...request, trigger: "late", delayMinutes: 25 });
  assert.equal(later.recommended.variant, "later");
  assert.equal(later.recommended.after[1].timeSlot, "14:25-15:10");
  assert((await preview({ ...request, trigger: "late", delayMinutes: 85 })).conflict);
  assert((await preview({ ...request, trigger: "skip", itemId: locked.id })).conflict);
  assert((await preview({ ...request, trigger: "skip", itemId: done.id })).conflict);
  assert((await ask(active, "Can we reduce walking?")).proposal.recommended);
  const easier = await ask(active, "Can we make Day 3 easier?");
  assert(easier.proposal.recommended, easier.proposal.conflict);
  for (const [text, intent] of [
    ["What expenses are missing?", "budget"],
    ["What should we book first?", "priority"],
    ["Is this itinerary too busy?", "pace"],
    ["What happens if we miss this activity?", "protection"],
    ["Which reservations would be affected?", "protection"],
  ])
    assert.equal((await ask(active, text)).intent, intent);
  console.log("Ten disruptions, locked/completed holds and saved-trip question handlers passed.");
  const proposal = await preview(request);
  console.log("D preview", proposal.conflict, proposal.recommended?.variant, proposal.fallback?.variant);
  assert.equal(proposal.recommended?.variant, "indoor");
  assert.equal(proposal.fallback?.variant, "open_time");
  assert.equal(proposal.recommended.after[1].title, "Indoor 45");
  assert.equal(proposal.recommended.costDeltaMinor, -1000);
  const apply = ({ request, variant, tripId, token, expires }) => ({
    action: "apply",
    request,
    variant,
    approval: { tripId, token, expires },
    confirm: true,
  });
  const confirmation = apply(proposal.recommended);
  assert.equal((await open(active)).context.version, 1);
  clock = "2031-01-08T15:30:00Z";
  assert.match((await preview(request)).conflict, /15:20/);
  await call("companion", confirmation, "A", 409);
  clock = "2031-01-08T14:00:00Z";
  await call("companion", { ...confirmation, confirm: false }, "A", 400);
  const [receipt, retry] = await Promise.all([
    call("companion", confirmation),
    call("companion", confirmation),
  ]);
  assert.equal(receipt.tripId, retry.tripId);
  const revised = await open(receipt.tripId);
  assert.equal(revised.context.version, 2);
  assert.equal(
    (
      await handlers["trip/[id]"].GET(
        new NextRequest(origin + "/api/trip/" + receipt.tripId, { headers: { cookie: "token=" + tokens.A } }),
        { params: Promise.resolve({ id: receipt.tripId }) },
      )
    ).status,
    200,
  );
  assert.equal(revised.today.next.title, "Indoor 45");
  assert.equal(revised.today.leaveBy, "15:20");
  assert.equal(revised.context.budget.total.low, 572000);
  assert.equal(revised.context.budget.paid, 40000);
  assert(revised.today.protected.some((i) => i.locked && i.booked && i.title === "Locked museum"));
  assert(revised.today.completed.some((i) => i.title === "Breakfast walk"));
  assert(revised.undo);
  await call("companion", apply(proposal.fallback), "A", 409);
  await call("companion", { action: "undo", approval: revised.undo, confirm: true }, "B", 404);
  const undone = await call("companion", { action: "undo", approval: revised.undo, confirm: true });
  assert.equal(undone.tripId, active);
  assert.equal((await open(active)).today.next.title, "Outdoor garden");
  assert.equal((await open(active)).context.sequence, 3);
  await call("companion", apply(proposal.fallback), "A", 409);
  console.log("D changed/reopened/undone", revised.context.version, (await open(active)).context.sequence);
  if (process.argv.includes("--browser")) {
    const { browserJourney } = await import("./browser.mjs");
    await browserJourney({ dep, handlers, tokens, origin, input: makeInput(["Lisbon"]), active, db });
    assert(receivedImage);
  }
  const paidInput = makeInput(["Lisbon"]);
  paidInput.details.costs.find((l) => l.category === "activities").paid = 100;
  const paid = await generate(paidInput);
  const paidView = await open(paid);
  const paidItem = paidView.context.days[0].items.find((i) => i.type === "activity");
  const obligation = (type, category, minor, amount) => ({
    id: type,
    status: "provider_confirmed",
    type,
    paid: { minor: amount, currency: "USD" },
    payments: [{ id: "receipt-" + type, minor: amount, currency: "USD" }],
    link: {
      costIndex: paidView.context.budget.lines.findIndex((l) => l.category === category),
      sourceId: "source-" + type,
      bookingId: type,
      verification: "verified",
      category,
      currency: "USD",
      minor,
      ...(type === "stay"
        ? {
            coverage: {
              adults: 2,
              children: 2,
              infants: 0,
              rooms: 2,
              taxesIncluded: true,
              mandatoryFeesIncluded: true,
              pricing: { basis: "total" },
            },
          }
        : {}),
    },
  });
  const payload = {
    version: 1,
    source: "fixture",
    items: { [paidItem.id]: { paid: true, booked: true } },
    destinations: {},
    obligations: [
      obligation("stay", "accommodation", 140000, 40000),
      obligation("activity", "activities", 30000, 10000),
    ],
  };
  await db.companionEvidence.create({ data: { tripId: paid, payload } });
  const payments = await ask(paid, "What have we already paid?");
  assert.equal(payments.calculation.paid, 50000);
  assert.equal(payments.calculation.remaining.low, 523000);
  assert.equal(payments.calculation.total.low, 573000);
  assert.equal(payments.calculation.comparable, true);
  assert.equal((await open(paid)).context.bookings.length, 2);
  assert(!JSON.stringify(payments).includes("receipt-"));
  assert((await preview({ tripId: paid, trigger: "skip", date, itemId: paidItem.id })).conflict);
  payload.obligations[1].payments[0].minor = 1;
  await db.companionEvidence.update({ where: { tripId: paid }, data: { payload } });
  assert.equal((await open(paid)).context.budget.comparable, false);
  assert.equal((await ask(paid, "What have I paid?")).intent, "protection");
  assert.equal((await ask(paid, "What are we doing tomorrow?")).intent, "day");
  console.log("E", payments.direct, "Mismatch held.");
  const questionOnly = { mode: "saved", question: "Are we stretching ourselves thin?", tripId: portugal };
  const count = calls;
  assert.equal((await call("chat", questionOnly)).answer.intent, "unknown");
  assert.equal(calls, count);
  assert.equal(
    (await call("chat", { ...questionOnly, interpretConsent: "question-only-v1" })).answer.calculation
      .difference.low,
    373000,
  );
  assert.equal(calls, count + 1);
  const beforeCalls = calls;
  await db.tripNote.create({ data: { userId: "A", tripId: active, content: "private-note-a" } });
  await db.userProfile.create({
    data: { userId: "A", preferredPace: "moderate", interests: ["private-interest-a"] },
  });
  const share = await call("trip/share", { tripId: active });
  const publicView = await handlers["trip/share"].GET(
    new NextRequest(origin + "/api/trip/share?shareId=" + share.shareId),
  );
  assert.equal(publicView.status, 200);
  assert.doesNotMatch(
    await publicView.text(),
    /private-note-a|private-interest-a|evidence|booking|transfer|receipt|confirmation|Indoor 45/i,
  );
  for (const body of [{ action: "open", tripId: active }, { action: "preview", request }, confirmation]) {
    await call("companion", body, "B", 404);
  }
  await call("chat", { mode: "active", tripId: active, question: "Tomorrow?" }, "B", 404);
  await call("chat", { mode: "active", tripId: active, question: "budget", owner: "A", budget: 99 }, "B", 400);
  await call("companion", { action: "open", tripId: active }, "expired", 401);
  assert(!JSON.stringify(await ask(active, "What are we doing tomorrow?")).includes("private-note-a"));
  assert.equal((await ask(japan, "Which cities?")).facts[0], "Tokyo");
  assert.equal(calls, beforeCalls);
  console.log("G cross-account denies, public projection, forged totals and fresh context passed.");
  process.env.LOCAL_AI_MODE = "off";
  assert.equal((await ask(portugal, "Can we afford this?")).calculation.difference.high, 373000);
  assert.equal((await ask(portugal, "Live weather?")).intent, "unknown");
  assert.equal((await ask(portugal, "Is Everest base camp safe?")).intent, "restricted");
  await call("chat", { mode: "general", question: "Help" }, "A", 503);
  await call("trip/from-image", {}, "A", 503);
  await call("trip/generate", { input: makeInput(["Tokyo"]), operationId: randomUUID() }, "A", 503);
  assert.equal(calls, beforeCalls);
  process.env.LOCAL_AI_MODE = "fixture";
  assert((await call("chat", { mode: "planning", question: "Plan a trip" })).answer.intent === "planning");
  await db.user.update({
    where: { id: "free" },
    data: { mayaMessagesUsed: 4, mayaMessagesResetAt: new Date() },
  });
  const free = { mode: "general", question: "Suggest a travel season" };
  await call("chat", free, "free");
  await call("chat", free, "free", 403);
  console.log("H provider off, Nepal restriction, general/planning and monthly limit passed.");
  const oldFlags = await handlers.companion.GET();
  assert((await oldFlags.json()).contextual);
  process.env.SNAP_FIX = "off";
  await call("companion", { action: "preview", request }, "A", 503);
  assert((await open(active)).today);
  delete process.env.SNAP_FIX;
  const currentPreview = await preview(request);
  const retryBody = apply(currentPreview.recommended);
  await db.user.update({ where: { id: "A" }, data: { plan: "free" } });
  await call("companion", retryBody, "A", 403);
  assert.equal((await db.user.findUnique({ where: { id: "A" } })).tripCredits, 2);
  await db.user.update({ where: { id: "A" }, data: { plan: "pro" } });
  const beforeVersion = await open(active);
  await db.$executeRawUnsafe(
    "CREATE FUNCTION reject_test_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test-only failure'; END $$",
  );
  await db.$executeRawUnsafe(
    'CREATE TRIGGER fail_once BEFORE INSERT ON "TripOperation" FOR EACH ROW EXECUTE FUNCTION reject_test_write()',
  );
  await call("companion", retryBody, "A", 500);
  await db.$executeRawUnsafe('DROP TRIGGER fail_once ON "TripOperation"');
  const failed = await open(active);
  assert.deepEqual(failed.history, beforeVersion.history);
  assert.equal(failed.context.sequence, beforeVersion.context.sequence);
  await call("companion", { ...retryBody, variant: "open_time" }, "A", 409);
  const success = await call("companion", retryBody);
  const saved = await open(success.tripId);
  assert.equal(saved.history.length, failed.history.length + 1);
  assert.equal((await db.user.findUnique({ where: { id: "A" } })).tripCredits, 2);
  const restore = { action: "undo", approval: saved.undo, confirm: true };
  assert.equal((await call("companion", restore)).tripId, active);
  assert.equal((await call("companion", restore)).tripId, active);
  console.log("I injected rollback preserved history, retry and Undo idempotent, credit balance unchanged.");
  clock = "2031-01-07T15:15:00Z";
  assert.equal((await open(japan)).today.date, date);
  assert.equal((await open(active)).today.state, "before");
  clock = "2031-01-10T06:15:00Z";
  assert.equal((await open(pair)).today.state, "between");
  clock = "2031-01-16T12:00:00Z";
  await call("companion", { action: "open", tripId: active }, "A", 401);
  clock = "2031-01-13T12:00:00Z";
  assert.equal((await open(active)).today.state, "completed");
  clock = "2031-01-08T14:00:00Z";
  const noFlight = makeInput(["Tokyo"]);
  delete noFlight.details.arrivalMinute;
  const incomplete = await generate(noFlight);
  assert((await open(incomplete)).context.review.some((s) => s.includes("Flight connections")));
  const unknown = {
    version: 1,
    source: "fixture",
    items: {},
    destinations: { tokyo: { zone: "Unavailable/Clock" } },
  };
  await db.companionEvidence.create({ data: { tripId: incomplete, payload: unknown } });
  assert.equal((await open(incomplete, date)).today.state, "uncertain_time");
  await db.itineraryDay.deleteMany({ where: { tripDestination: { tripId: incomplete } } });
  assert.equal((await open(incomplete, date)).today.state, "missing_itinerary");
  assert.equal(original.destinations[0].directionBasis, "search");
  assert.equal(original.destinations[0].point, undefined);
  assert.equal(original.destinations[0].media.kind, "illustration");
  const otherEdit = await call("trip/customize", {
    tripId: active,
    adjustments: { budget: 8000 },
    operationId: randomUUID(),
  });
  const held = await open(otherEdit.id);
  assert(held.context.bookingReview && !held.canAdjust);
  assert.equal((await ask(otherEdit.id, "What have we paid?")).intent, "protection");
  assert((await preview({ ...request, tripId: otherEdit.id })).conflict);
  console.log("Unbound evidence on later budget revision held for review.");
  const dst = structuredClone(original.context);
  dst.days[0].date = "2031-03-30";
  const { summarize } = await import("../../src/lib/companion/today.ts");
  const transition = summarize(dst, new Date("2031-03-30T14:00:00Z"), "2031-03-30", true);
  assert.equal(transition.state, "uncertain_time");
  assert.equal(transition.leaveBy, undefined);
  console.log(
    "J calendar boundary, before/transfer/completed, unknown clock, missing days and incomplete flights passed.",
  );
} finally {
  await db.$disconnect();
}
process.exit(0);
