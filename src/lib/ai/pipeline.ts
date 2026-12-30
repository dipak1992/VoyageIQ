import type {
  TripInputData,
  DestinationResult,
  ItineraryDay,
  Accommodation,
  Restaurant,
} from "@/types/trip";
import { aiJsonRequest, AI_MODEL_FAST } from "./client";
import { calcTripFitScore } from "@/lib/scoring/engine";
import type { Rate } from "../decision/money";
import { calculate } from "@/lib/decision/engine";
import { allocateDays } from "@/lib/decision/calendar";
import { z } from "zod";
import { enrichDestinationsWithImages } from "@/lib/unsplash";
import { isNepalTrip, runNepalPipeline } from "@/lib/nepal";
import { NepalSelectionError } from "@/lib/nepal/safety";
import { checkGenericRoute } from "@/lib/nepal/identity";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

// ─── AI Response (lightweight — destinations + recs only) ──

const text = z.string().trim().min(1);
const index = z.number().int().min(1).max(5);
const stay = z.object({
  name: text, type: z.enum(["hostel", "hotel", "airbnb", "resort"]),
  neighborhood: text.optional(),
});
const dining = z.object({
  name: text, cuisine: text, priceLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  meal: z.enum(["breakfast", "lunch", "dinner"]), neighborhood: text.optional(),
});
const candidate = z.object({
  slug: text.regex(/^[a-z0-9-]+$/), name: text, country: text.catch(""), continent: text,
  costIndex: index, safetyIndex: index, infrastructureIdx: index,
  bestMonths: z.array(text), peakMonths: z.array(text), whyThisDestination: text,
  daysRecommended: z.number().int().positive(), highlights: z.array(text).min(1),
  accommodations: z.array(stay).optional().catch([]), topRestaurants: z.array(dining).optional().catch([]),
  explanation: text.optional(),
});
type AIDestination = z.infer<typeof candidate>;

// ─── Main Pipeline (Single Fast AI Call) ───────────────────

export async function runTripPipeline(
  input: TripInputData & { isPro?: boolean }
) {
  return (await buildPlan(input)).destinations;
}

export async function buildPlan(input: TripInputData & { isPro?: boolean }) {
  const destinations = await generateDestinations(input);
  let dayNumber = 0;
  for (const dest of destinations) {
    for (const day of dest.itinerary) {
      if (!day.items.length) throw Error("Incomplete plan");
      day.dayNumber = ++dayNumber;
      if (input.departureDate) {
        const date = new Date(input.departureDate);
        date.setUTCDate(date.getUTCDate() + dayNumber - 1);
        day.date = date.toISOString().slice(0, 10);
      } else delete day.date;
      day.items.forEach((item, index) => {
        if (!item.title?.trim() || !Number.isSafeInteger(item.duration) || item.duration < 0) throw Error("Invalid activity");
        item.orderIndex = index;
        item.estimatedCost = 0; // Unused required legacy column
      });
    }
  }
  const rates: Rate[] = [];
  const decision = calculate(input, destinations, rates);
  const enriched = await enrichDestinationsWithImages(destinations).catch(() => destinations);
  return { destinations: enriched, decision };
}

async function generateDestinations(input: TripInputData): Promise<DestinationResult[]> {
  // ── Nepal module: deterministic, no AI cost, higher accuracy ──
  if (isNepalTrip(input)) {
    const route = await runNepalPipeline(input);
    const last = route[route.length - 1];
    const assigned = route.reduce((sum, stop) => sum + stop.itinerary.length, 0);
    for (let i = assigned; i < input.days; i++) {
      last.itinerary.push({ dayNumber: i + 1, theme: "Open day", summary: "Unscheduled",
        items: [{ title: "Open time", type: "rest", duration: 0, description: "Confirm plans locally.",
          timeSlot: "Flexible", orderIndex: 0, estimatedCost: 0 }] });
      last.daysAllocated++;
    }
    return route;
  }

  checkGenericRoute(input);
  // Personalized outputs must never be reused across accounts.
  const response = await aiJsonRequest<unknown>(buildSystemPrompt(), buildUserPrompt(input), {
    model: AI_MODEL_FAST, maxTokens: 3000, trip: input,
  });
  const { destinations: suggestions } = z.object({ destinations: z.array(candidate).min(1).max(3) }).parse(response);

  const destinations = suggestions.slice(0, input.days);
  for (const d of destinations) {
    checkGenericRoute(input, d.country, d.name, d.slug, ...d.highlights, d.explanation, d.whyThisDestination,
      ...[...(d.accommodations ?? []), ...(d.topRestaurants ?? [])].map(place => place.neighborhood));
    if (!d.country) throw new NepalSelectionError("Destination country is unconfirmed. Check the location and try again.");
  }
  if (new Set(destinations.map(d => d.slug)).size !== destinations.length) throw Error("Duplicate stop");
  const dayAllocs = allocateDays(input.days, destinations.map(d => d.daysRecommended));

  const results: DestinationResult[] = destinations.map((dest, i) => {
    const daysAllocated = dayAllocs[i];

    const scores = calcTripFitScore(input, {
      costIndex: dest.costIndex,
      safetyIndex: dest.safetyIndex,
      infrastructureIdx: dest.infrastructureIdx,
      bestMonths: dest.bestMonths,
      peakMonths: dest.peakMonths,
      continent: dest.continent,
      interests: dest.highlights ?? [],
    });

    const itinerary = buildItinerary(dest, daysAllocated, input);

    const accommodations = buildAccommodations(dest);
    const restaurants = buildRestaurants(dest);

    const result = {
      destinationSlug: dest.slug,
      name: dest.name,
      country: dest.country,
      continent: dest.continent,
      rank: i + 1,
      daysAllocated,
      scores,
      costIndex: dest.costIndex,
      estimatedTotal: { min: 0, realistic: 0, premium: 0 },
      budgetBreakdown: [],
      itinerary,
      accommodations,
      restaurants,
      explanation: dest.explanation ?? dest.whyThisDestination,
      whyThisDestination: dest.whyThisDestination,
    } satisfies Omit<DestinationResult, "confidence" | "decisionSignals" | "smartRewriteActions">;
    return enrichDestinationWithConfidence({
      destination: result,
      input,
      source: {
        name: dest.name,
        country: dest.country,
        continent: dest.continent,
        costIndex: dest.costIndex,
        safetyIndex: dest.safetyIndex,
        infrastructureIdx: dest.infrastructureIdx,
        bestMonths: dest.bestMonths,
        peakMonths: dest.peakMonths,
        knownFor: dest.highlights,
        daysAllocated,
      },
    });
  });

  return results;
}

// ─── Local Itinerary Builder (Full Multi-Day) ──────────────

function buildItinerary(
  dest: AIDestination,
  days: number,
  input: TripInputData
): ItineraryDay[] {
  const hasKids = (input.kids ?? 0) + (input.details?.infants ?? 0) > 0;
  const kidAges = input.kidAges ?? [];
  const hasToddlers = !!input.details?.infants || kidAges.some((a) => a < 3);
  const hasSmallKids = kidAges.some((a) => a >= 3 && a < 6);
  const hasSchoolAge = kidAges.some((a) => a >= 6 && a < 12);
  const hasTeens = kidAges.some((a) => a >= 12);

  const highlights = dest.highlights ?? [];

  // Expand highlights to cover all days with variety
  const allActivities = expandActivities(
    highlights,
    dest,
    days,
    input,
    hasKids
  );


  // Build day templates based on pace
  const paceConfig = {
    relaxed: { items: 3, startTime: 10, restBreak: true },
    moderate: { items: 4, startTime: 9, restBreak: false },
    packed: { items: 5, startTime: 8, restBreak: false },
  };
  const pace = paceConfig[input.travelPace] || paceConfig.moderate;

  return Array.from({ length: days }, (_, d) => {
    const isFirstDay = d === 0;
    const isLastDay = d === days - 1;

    const theme = getTheme(d, days, isFirstDay, isLastDay, hasKids);

    const dayActivities = allActivities.slice(
      d * pace.items,
      d * pace.items + pace.items
    );

    // Ensure we always have enough activities
    while (dayActivities.length < pace.items) {
      dayActivities.push(
        getFallbackActivity(dest)
      );
    }

    const items = buildDayItems(
      dayActivities,
      pace,
      isFirstDay,
      isLastDay,
      dest,
      input,
      hasKids,
      hasToddlers,
      hasSmallKids,
      hasSchoolAge,
      hasTeens
    );

    return {
      dayNumber: d + 1,
      theme,
      summary: theme,
      items,
    };
  });
}

function getTheme(
  d: number,
  totalDays: number,
  isFirst: boolean,
  isLast: boolean,
  hasKids: boolean
): string {
  if (isFirst) return "Arrival & Neighborhood Discovery";
  if (isLast) return "Final Highlights & Departure";

  const themes = hasKids
    ? [
        "Family Fun & Sightseeing",
        "Adventure & Outdoor Activities",
        "Culture & Learning Day",
        "Nature & Relaxation",
        "Local Life & Markets",
        "Theme Park & Entertainment",
        "Beach & Water Activities",
      ]
    : [
        "Deep Cultural Immersion",
        "Local Flavors & Hidden Gems",
        "Adventure & Exploration",
        "Art, History & Architecture",
        "Nature & Scenic Routes",
        "Nightlife & Local Scene",
        "Off-the-Beaten-Path",
      ];

  return themes[(d - 1) % themes.length];
}

function expandActivities(
  highlights: string[],
  dest: AIDestination,
  days: number,
  input: TripInputData,
  hasKids: boolean
): string[] {
  const needed = days * 5;
  const activities: string[] = [...highlights];

  const ideas = hasKids
    ? ["Family break", "Look for a play area", "Explore at your own pace"]
    : ["Explore at your own pace", "Look for a local café", "Allow time for transit"];
  if (input.interests.includes("food")) ideas.push("Look for local dishes");
  while (activities.length < needed) {
    activities.push(`${ideas[activities.length % ideas.length]} · ${dest.name}`);
  }
  return activities.slice(0, needed);
}

function getFallbackActivity(dest: AIDestination): string {
  return `Free time in ${dest.name}`;
}

function fmtTime(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function timeSlot(startHour: number, durationMin: number): string {
  const endHour = startHour + durationMin / 60;
  return `${fmtTime(startHour)}-${fmtTime(endHour)}`;
}

function buildDayItems(
  activities: string[],
  pace: { items: number; startTime: number; restBreak: boolean },
  isFirst: boolean,
  isLast: boolean,
  dest: AIDestination,
  input: TripInputData,
  hasKids: boolean,
  hasToddlers: boolean,
  hasSmallKids: boolean,
  hasSchoolAge: boolean,
  hasTeens: boolean
) {
  const items: ItineraryDay["items"] = [];
  let currentHour = pace.startTime;
  let orderIndex = 0;

  // First day starts later (arrival)
  if (isFirst) currentHour = Math.max(currentHour, 11);

  const mealLabels = hasKids
    ? {
        breakfast: "Family breakfast",
        lunch: `Lunch — kid-friendly ${dest.country} cuisine`,
        dinner: "Family dinner at a recommended restaurant",
      }
    : {
        breakfast: "Breakfast at a local spot",
        lunch: `Lunch — authentic ${dest.country} cuisine`,
        dinner: "Look for a local dinner spot",
      };

  // Morning activity
  if (!isFirst) {
    // Breakfast
    items.push({
      orderIndex: orderIndex++,
      timeSlot: timeSlot(currentHour, hasKids ? 60 : 45),
      type: "meal",
      title: mealLabels.breakfast,
      description: hasKids
        ? `Start the day with a family-friendly breakfast. ${hasToddlers ? "Ask about high chairs." : ""}`
        : `Fuel up at a local café or bakery popular with residents.`,
      location: `${dest.name}, ${dest.country}`,
      estimatedCost: 0,
      duration: hasKids ? 60 : 45,
      tip: hasKids ? "Ask for the kids' menu" : undefined,
    });
    currentHour += 1;
  }

  // Morning activities
  const morningCount = Math.min(currentHour > 10 ? 1 : 2, activities.length);
  for (let i = 0; i < morningCount; i++) {
    const activity = activities[i];
    const duration = hasToddlers ? 60 : hasSmallKids ? 90 : 120;
    items.push({
      orderIndex: orderIndex++,
      timeSlot: timeSlot(currentHour, duration),
      type: "activity",
      title: activity,
      description: `Suggested activity in ${dest.name}. Check access, costs and opening times.`,
      location: `${dest.name}, ${dest.country}`,
      estimatedCost: 0,
      duration,
      tip: buildTip(i, isFirst, isLast, hasKids, hasToddlers),
    });
    currentHour += Math.ceil(duration / 60) + (hasKids ? 0.5 : 0);
  }

  // Lunch
  const lunchHour = Math.max(12, currentHour);
  items.push({
    orderIndex: orderIndex++,
    timeSlot: timeSlot(lunchHour, hasKids ? 75 : 60),
    type: "meal",
    title: mealLabels.lunch,
    description: hasKids
      ? `Find a family-friendly restaurant with outdoor seating. ${hasToddlers ? "Look for places with changing facilities." : "Kids' portions available."}`
      : `Try a local favorite — ask your hotel for their top recommendation.`,
    location: `${dest.name}, ${dest.country}`,
    estimatedCost: 0,
    duration: hasKids ? 75 : 60,
  });
  currentHour = lunchHour + 1.5;

  // Rest break for toddlers/small kids
  const rest = input.details?.restMinutes ?? (hasToddlers || hasSmallKids || pace.restBreak ? 60 : 0);
  if (rest > 0 && currentHour + rest / 60 < 24) {
    items.push({
      orderIndex: orderIndex++, timeSlot: timeSlot(currentHour, rest), type: "rest",
      title: "Rest and free time", description: "Reserve a break before the next activity.",
      estimatedCost: 0, duration: rest,
    });
    currentHour += rest / 60 + 0.5;
  }

  const afternoonStart = morningCount;
  const afternoonCount = Math.min(
    pace.items - morningCount - (rest > 0 ? 1 : 0),
    activities.length - morningCount
  );

  for (
    let i = afternoonStart;
    i < afternoonStart + Math.max(1, afternoonCount);
    i++
  ) {
    if (currentHour > 19) break;
    if (isLast && i === afternoonStart + Math.max(1, afternoonCount) - 1) {
      // Last activity on last day: departure prep
      items.push({
        orderIndex: orderIndex++,
        timeSlot: timeSlot(currentHour, 90),
        type: "activity",
        title: hasKids
          ? "Last-minute souvenirs & departure"
          : "Final neighborhood stroll & souvenirs",
        description: `Soak in the last moments of ${dest.name}. Pick up souvenirs and head to the airport.`,
        location: `${dest.name}, ${dest.country}`,
        estimatedCost: 0,
        duration: 90,
      });
      currentHour += 1.5;
    } else {
      const activity = activities[i] || `Explore ${dest.name}`;
      const duration = hasToddlers ? 60 : hasSmallKids ? 75 : 120;
      items.push({
        orderIndex: orderIndex++,
        timeSlot: timeSlot(currentHour, duration),
        type: "activity",
        title: activity,
        description: `Suggested activity in ${dest.name}. Check access, costs and opening times.`,
        location: `${dest.name}, ${dest.country}`,
        estimatedCost: 0,
        duration,
        tip: buildTip(i, isFirst, isLast, hasKids, hasToddlers),
      });
      currentHour += duration / 60 + 0.5;
    }
  }

  // Dinner (unless last day and late departure)
  if (!isLast && currentHour <= 21) {
    const dinnerHour = Math.max(18, currentHour);
    items.push({
      orderIndex: orderIndex++,
      timeSlot: timeSlot(dinnerHour, hasKids ? 75 : 120),
      type: "meal",
      title: mealLabels.dinner,
      description: hasKids
        ? `End the day with a relaxed family dinner. ${hasTeens ? "Teens might enjoy the local specialties!" : "Many restaurants offer kids' menus."}`
        : `End the day with a memorable dinner. Try the local specialty and soak in the atmosphere.`,
      location: `${dest.name}, ${dest.country}`,
      estimatedCost: 0,
      duration: hasKids ? 75 : 120,
      tip: hasKids
        ? "Book early — families do better with 6-7 PM reservations"
        : "Make reservations in advance during peak season",
    });
  }

  return items;
}

function buildTip(
  itemIndex: number,
  isFirst: boolean,
  isLast: boolean,
  hasKids: boolean,
  hasToddlers: boolean
): string | undefined {
  if (isFirst && itemIndex === 0)
    return hasKids
      ? "Arrive early — kids do better with morning activities"
      : "Start early to beat the crowds";
  if (isLast && itemIndex === 0) return "Pack your bags before heading out";
  if (hasToddlers && itemIndex === 1)
    return "Bring snacks and water for the little ones";
  if (hasKids && itemIndex === 2)
    return "Let the kids lead — they'll enjoy exploring at their own pace";
  return undefined;
}

// ─── Accommodation Builder ─────────────────────────────────

function buildAccommodations(dest: AIDestination): Accommodation[] {
  return (dest.accommodations ?? []).map(stay => ({
    ...stay, pricePerNight: 0, whyRecommended: "AI suggestion. Check location, price and availability directly.",
  }));
}

function buildRestaurants(dest: AIDestination): Restaurant[] {
  return (dest.topRestaurants ?? []).map(place => ({
    ...place, whyRecommended: "AI suggestion. Check opening hours and menu directly.",
  }));
}

// ─── Prompts ───────────────────────────────────────────────

function buildSystemPrompt(): string {
  return `You are a travel advisor. Plan one route with up to three stops. ALL destinations MUST be within the specified country. Return ONLY valid JSON, no markdown. Be brief. Use real places only. Omit uncertain venues. Never claim availability, ratings, affordability, opening times or confirmed bookings. Omit personal details from place names and titles.`;
}

function buildUserPrompt(input: TripInputData): string {
  const hasKids = (input.kids ?? 0) + (input.details?.infants ?? 0) > 0;
  const kidAges = input.kidAges ?? [];
  const country = input.destinationCountry || "any country";
  const daysPerDest = Math.ceil(input.days / 3);
  const specific = input.specificDestination?.trim();
  const isPro = (input as TripInputData & { isPro?: boolean }).isPro;

  const kidsInfo = hasKids
    ? `\nInfants: ${input.details?.infants ?? 0}, Kids: ${input.kids ?? 0} (ages: ${kidAges.join(", ")}). MUST suggest kid-friendly, safe destinations with family activities.${kidAges.some((a) => a < 3) ? " Need stroller-friendly places." : ""}`
    : "";

  const specificHint = specific
    ? isPro
      ? `\nUSER WANTS: "${specific}". Make "${specific}" your #1 destination. Other stops must be nearby or complementary within ${country}.`
      : `\nUSER PREFERS: "${specific}". Strongly consider it as one of the destinations if it fits the budget and interests, but you may suggest better alternatives nearby.`
    : "";

  return `Pick up to ${Math.min(3, input.days)} DIFFERENT stops WITHIN ${country}. All must be real places in ${country}.
Budget:${input.budget} ${input.currency}, ${input.travelers} travelers, ${input.days} days total
Type:${input.travelerType}, Pace:${input.travelPace}, Season:${input.season}
Interests:${input.interests.join(",")}
From:${input.departureCity}${input.departureCountry ? `,${input.departureCountry}` : ""}${kidsInfo}${specificHint}
${input.dietaryNeeds.length ? `Diet:${input.dietaryNeeds.join(",")}` : ""}

${input.details?.destinations ? "Use these exact stops in order: " + JSON.stringify(input.details.destinations) : ""}
IMPORTANT: daysRecommended for all stops must add up to exactly ${input.days}. Each destination should get at least 1 day.

Return JSON:
{"destinations":[{"slug":"city-country-kebab","name":"Real City Name","country":"${country}","continent":"Continent","costIndex":1-5,"safetyIndex":1-5,"infrastructureIdx":1-5,"bestMonths":["jan"],"peakMonths":["jul"],"whyThisDestination":"1-2 sentences","daysRecommended":${daysPerDest},"highlights":["Real attraction 1","Real attraction 2","${hasKids ? "Kid-friendly activity" : "Must-try local food"}","Real cultural site","Real scenic spot","Real local market"],"accommodations":[{"name":"Real Hotel Name","type":"hotel","neighborhood":"Real Area","whyRecommended":"Why"},{"name":"Budget Option","type":"hostel","neighborhood":"Real Area","whyRecommended":"Why"}],"topRestaurants":[{"name":"Real Restaurant","cuisine":"Local Cuisine","priceLevel":2,"meal":"dinner","neighborhood":"Area","whyRecommended":"Why"},{"name":"Real Café","cuisine":"Café","priceLevel":1,"meal":"breakfast","neighborhood":"Area","whyRecommended":"Why"},{"name":"Real Lunch Spot","cuisine":"Street Food","priceLevel":1,"meal":"lunch","neighborhood":"Area","whyRecommended":"Why"}],"explanation":"2 sentence personalized explanation${hasKids ? " mentioning family-friendliness" : ""}"}]}`;
}
