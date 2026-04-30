import type {
  TripInputData,
  DestinationResult,
  ItineraryDay,
  Accommodation,
  Restaurant,
} from "@/types/trip";
import { aiJsonRequest, AI_MODEL_FAST } from "./client";
import { calcTripFitScore } from "@/lib/scoring/engine";
import { calculateBudget } from "@/lib/budget/engine";
import { hashInput, getCachedResult, setCachedResult } from "./cache";
import { isNepalTrip, runNepalPipeline } from "@/lib/nepal";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

// ─── AI Response (lightweight — destinations + recs only) ──

interface AIDestination {
  slug: string;
  name: string;
  country: string;
  continent: string;
  costIndex: number;
  safetyIndex: number;
  infrastructureIdx: number;
  bestMonths: string[];
  peakMonths: string[];
  whyThisDestination: string;
  daysRecommended: number;
  highlights: string[];
  accommodations?: Array<{
    name: string;
    type: string;
    pricePerNight: number;
    neighborhood: string;
    whyRecommended: string;
    rating?: number;
  }>;
  // Legacy format (single object)
  accommodation?: {
    name: string;
    type: string;
    pricePerNight: number;
    neighborhood: string;
    whyRecommended: string;
  };
  topRestaurants: Array<{
    name: string;
    cuisine: string;
    priceLevel: number;
    meal: string;
    neighborhood: string;
    whyRecommended?: string;
  }>;
  explanation: string;
}

// ─── Main Pipeline (Single Fast AI Call) ───────────────────

export async function runTripPipeline(
  input: TripInputData
): Promise<DestinationResult[]> {
  // ── Nepal module: deterministic, no AI cost, higher accuracy ──
  if (isNepalTrip(input)) {
    return runNepalPipeline(input);
  }

  // Check cache first — same inputs = same AI response, saves ~$0.05-0.10
  const cacheKey = hashInput({
    budget: input.budget,
    days: input.days,
    travelerType: input.travelerType,
    interests: input.interests.sort(),
    travelPace: input.travelPace,
    season: input.season,
    destinationCountry: input.destinationCountry,
    kids: input.kids || 0,
  });

  let aiResult = await getCachedResult<{ destinations: AIDestination[] }>(cacheKey, "trip_gen");

  if (!aiResult) {
    aiResult = await aiJsonRequest<{ destinations: AIDestination[] }>(
      buildSystemPrompt(),
      buildUserPrompt(input),
      { model: AI_MODEL_FAST, maxTokens: 3000 }
    );

    // Cache the result for 24h
    if (aiResult.destinations?.length > 0) {
      setCachedResult(cacheKey, "trip_gen", aiResult, AI_MODEL_FAST, 3000);
    }
  }

  if (!aiResult.destinations || aiResult.destinations.length === 0) {
    throw new Error("AI failed to generate trip");
  }

  const destinations = aiResult.destinations.slice(0, 3);

  // ── Smart day allocation: must add up to exactly input.days ──
  const totalRecommended = destinations.reduce(
    (sum, d) => sum + (d.daysRecommended || 1),
    0
  );
  let remainingDays = input.days;
  const dayAllocs: number[] = destinations.map((dest, i) => {
    if (i === destinations.length - 1) {
      // Last destination gets all remaining days
      return Math.max(1, remainingDays);
    }
    const alloc = Math.max(
      1,
      Math.round(input.days * ((dest.daysRecommended || 1) / totalRecommended))
    );
    remainingDays -= alloc;
    return alloc;
  });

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

    const budget = calculateBudget({
      input,
      costIndex: dest.costIndex,
      destContinent: dest.continent,
      peakMonths: dest.peakMonths,
      daysAtDestination: daysAllocated,
    });

    const itinerary = buildItinerary(dest, daysAllocated, input);

    const accommodations = buildAccommodations(dest, input, daysAllocated);
    const restaurants = buildRestaurants(dest, input, daysAllocated);

    const result = {
      destinationSlug: dest.slug,
      name: dest.name,
      country: dest.country,
      continent: dest.continent,
      rank: i + 1,
      daysAllocated,
      scores,
      estimatedTotal: {
        min: budget.totalMin,
        realistic: budget.totalRealistic,
        premium: budget.totalPremium,
      },
      budgetBreakdown: budget.items,
      itinerary,
      accommodations,
      restaurants,
      explanation: dest.explanation ?? dest.whyThisDestination,
      whyThisDestination: dest.whyThisDestination,
    } as DestinationResult;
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

  results.sort((a, b) => b.scores.tripFitScore - a.scores.tripFitScore);
  results.forEach((r, i) => (r.rank = i + 1));

  return results;
}

// ─── Local Itinerary Builder (Full Multi-Day) ──────────────

function buildItinerary(
  dest: AIDestination,
  days: number,
  input: TripInputData
): ItineraryDay[] {
  const hasKids = (input.kids ?? 0) > 0;
  const kidAges = input.kidAges ?? [];
  const hasToddlers = kidAges.some((a) => a < 3);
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

  const costMultiplier = dest.costIndex / 3;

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
        getFallbackActivity(dest, d, dayActivities.length, hasKids)
      );
    }

    const items = buildDayItems(
      dayActivities,
      pace,
      isFirstDay,
      isLastDay,
      costMultiplier,
      dest,
      input,
      hasKids,
      hasToddlers,
      hasSmallKids,
      hasSchoolAge,
      hasTeens
    );

    const dailyCost = items.reduce((sum, it) => sum + it.estimatedCost, 0);

    return {
      dayNumber: d + 1,
      theme,
      summary: `${theme} — est. $${dailyCost} per person`,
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

  // Add context-aware activities
  const genericActivities = hasKids
    ? [
        `Visit ${dest.name} children's museum`,
        `Family-friendly walking tour of ${dest.name}`,
        `Playground and park visit`,
        `Interactive workshop for kids`,
        `Boat tour or scenic ride`,
        `Ice cream tasting in the old town`,
        `Visit local aquarium or zoo`,
        `Family photo walk through scenic spots`,
        `Cooking class (family-friendly)`,
        `Puppet show or kids' theater`,
        `Beach or pool time`,
        `Souvenir shopping at local market`,
        `Visit a local farm or nature reserve`,
        `Sunset watching from a scenic viewpoint`,
        `Bike ride through safe cycling paths`,
      ]
    : [
        `Walking tour of ${dest.name} historic center`,
        `Visit the main museum or gallery`,
        `Local market and street food tour`,
        `Scenic viewpoint and photography`,
        `Cooking class with local chef`,
        `Neighborhood pub or café crawl`,
        `Day trip to nearby attraction`,
        `Sunset at the best panoramic spot`,
        `Live music or cultural performance`,
        `Artisan workshop visit`,
        `Temple, church, or heritage site`,
        `Wine or cocktail tasting`,
        `Guided nature walk or hike`,
        `Local festival or street event`,
        `Boat or bike tour`,
      ];

  // Add interest-based activities
  const interestActivities: Record<string, string[]> = {
    culture: [
      `${dest.name} cultural heritage tour`,
      `Traditional performance`,
      `Local craft workshop`,
    ],
    food: [
      `Street food walking tour`,
      `Local market food tasting`,
      `Fine dining experience`,
    ],
    adventure: [
      `Outdoor adventure excursion`,
      `Hiking to scenic viewpoint`,
      `Water sports or kayaking`,
    ],
    beach: [
      `Beach relaxation and swimming`,
      `Snorkeling or beach activities`,
      `Coastal walk`,
    ],
    nature: [
      `Nature reserve visit`,
      `Botanical garden tour`,
      `Sunrise nature hike`,
    ],
    history: [
      `Historical monument visit`,
      `Guided heritage walking tour`,
      `Ancient ruins exploration`,
    ],
    nightlife: [
      `Evening bar hopping`,
      `Live music venue`,
      `Rooftop cocktails`,
    ],
    shopping: [
      `Local boutique shopping`,
      `Artisan market browsing`,
      `Souvenir shopping`,
    ],
    art: [`Art gallery visit`, `Street art walking tour`, `Studio visit`],
    hiking: [
      `Morning trail hike`,
      `Mountain viewpoint trek`,
      `Coastal path walk`,
    ],
  };

  for (const interest of input.interests) {
    const matching = interestActivities[interest.toLowerCase()];
    if (matching) activities.push(...matching);
  }

  activities.push(...genericActivities);

  // Deduplicate and return enough for all days
  const unique = [...new Set(activities)];
  while (unique.length < needed) {
    unique.push(
      `Explore more of ${dest.name} — ${unique[unique.length % highlights.length] || "free time"}`
    );
  }

  return unique.slice(0, needed);
}

function getFallbackActivity(
  dest: AIDestination,
  dayIndex: number,
  itemIndex: number,
  hasKids: boolean
): string {
  const fallbacks = hasKids
    ? [
        `Family time at a local park in ${dest.name}`,
        `Kid-friendly café and playground`,
        `Explore ${dest.name} waterfront`,
      ]
    : [
        `Free time to explore ${dest.name}`,
        `Café hopping in a local neighborhood`,
        `Evening stroll and street food`,
      ];
  return fallbacks[(dayIndex + itemIndex) % fallbacks.length];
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
  costMultiplier: number,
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
        dinner: "Dinner at a top-rated restaurant",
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
        ? `Start the day with a family-friendly breakfast. ${hasToddlers ? "High chairs available." : ""}`
        : `Fuel up at a local café or bakery popular with residents.`,
      location: `${dest.name}, ${dest.country}`,
      estimatedCost: Math.round(12 * costMultiplier * (hasKids ? 1.5 : 1)),
      duration: hasKids ? 60 : 45,
      tip: hasKids ? "Ask for the kids' menu" : undefined,
    });
    currentHour += 1;
  }

  // Morning activities
  const morningCount = Math.min(2, activities.length);
  for (let i = 0; i < morningCount; i++) {
    const activity = activities[i];
    const duration = hasToddlers ? 60 : hasSmallKids ? 90 : 120;
    items.push({
      orderIndex: orderIndex++,
      timeSlot: timeSlot(currentHour, duration),
      type: "activity",
      title: activity,
      description: buildActivityDescription(
        activity,
        dest,
        hasKids,
        hasToddlers,
        hasSmallKids,
        hasSchoolAge,
        hasTeens
      ),
      location: `${dest.name}, ${dest.country}`,
      estimatedCost: Math.round(
        (15 + i * 10) * costMultiplier * (hasKids ? 1.3 : 1)
      ),
      duration,
      tip: buildTip(i, isFirst, isLast, hasKids, hasToddlers),
    });
    currentHour += Math.ceil(duration / 60) + (hasKids ? 0.5 : 0);
  }

  // Lunch
  const lunchHour = Math.max(12, Math.min(14, currentHour));
  items.push({
    orderIndex: orderIndex++,
    timeSlot: timeSlot(lunchHour, hasKids ? 75 : 60),
    type: "meal",
    title: mealLabels.lunch,
    description: hasKids
      ? `Find a family-friendly restaurant with outdoor seating. ${hasToddlers ? "Look for places with changing facilities." : "Kids' portions available."}`
      : `Try a local favorite — ask your hotel for their top recommendation.`,
    location: `${dest.name}, ${dest.country}`,
    estimatedCost: Math.round(20 * costMultiplier * (hasKids ? 1.5 : 1)),
    duration: hasKids ? 75 : 60,
  });
  currentHour = lunchHour + 1.5;

  // Rest break for toddlers/small kids
  if (hasKids && (hasToddlers || hasSmallKids)) {
    items.push({
      orderIndex: orderIndex++,
      timeSlot: timeSlot(currentHour, 60),
      type: "rest",
      title: hasToddlers
        ? "Nap time & pool/hotel rest"
        : "Rest break & free play",
      description: hasToddlers
        ? "Head back to the hotel for a nap. Use the pool or play area after."
        : "Take a break at a park or the hotel. Kids need downtime to recharge!",
      location: "Hotel / nearby park",
      estimatedCost: 0,
      duration: 60,
      tip: "This break prevents meltdowns and keeps everyone happy for the evening!",
    });
    currentHour += 1.5;
  }

  // Afternoon activities
  const afternoonStart = Math.max(2, morningCount);
  const afternoonCount = Math.min(
    pace.items - morningCount - (hasKids && (hasToddlers || hasSmallKids) ? 1 : 0),
    activities.length - morningCount
  );

  for (
    let i = afternoonStart;
    i < afternoonStart + Math.max(1, afternoonCount);
    i++
  ) {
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
        estimatedCost: Math.round(10 * costMultiplier),
        duration: 90,
      });
    } else {
      const activity = activities[i] || `Explore ${dest.name}`;
      const duration = hasToddlers ? 60 : hasSmallKids ? 75 : 120;
      items.push({
        orderIndex: orderIndex++,
        timeSlot: timeSlot(currentHour, duration),
        type: "activity",
        title: activity,
        description: buildActivityDescription(
          activity,
          dest,
          hasKids,
          hasToddlers,
          hasSmallKids,
          hasSchoolAge,
          hasTeens
        ),
        location: `${dest.name}, ${dest.country}`,
        estimatedCost: Math.round(
          (20 + (i - afternoonStart) * 5) *
            costMultiplier *
            (hasKids ? 1.3 : 1)
        ),
        duration,
        tip: buildTip(i, isFirst, isLast, hasKids, hasToddlers),
      });
      currentHour += duration / 60 + 0.5;
    }
  }

  // Dinner (unless last day and late departure)
  if (!(isLast && currentHour > 18)) {
    const dinnerHour = Math.max(18, Math.min(20, Math.floor(currentHour)));
    items.push({
      orderIndex: orderIndex++,
      timeSlot: timeSlot(dinnerHour, hasKids ? 75 : 120),
      type: "meal",
      title: mealLabels.dinner,
      description: hasKids
        ? `End the day with a relaxed family dinner. ${hasTeens ? "Teens might enjoy the local specialties!" : "Many restaurants offer kids' menus."}`
        : `End the day with a memorable dinner. Try the local specialty and soak in the atmosphere.`,
      location: `${dest.name}, ${dest.country}`,
      estimatedCost: Math.round(35 * costMultiplier * (hasKids ? 1.5 : 1)),
      duration: hasKids ? 75 : 120,
      tip: hasKids
        ? "Book early — families do better with 6-7 PM reservations"
        : "Make reservations in advance during peak season",
    });
  }

  return items;
}

function buildActivityDescription(
  activity: string,
  dest: AIDestination,
  hasKids: boolean,
  hasToddlers: boolean,
  hasSmallKids: boolean,
  hasSchoolAge: boolean,
  hasTeens: boolean
): string {
  const base = `${activity} — a must-do experience in ${dest.name}.`;

  if (!hasKids) return base;

  if (hasToddlers)
    return `${base} Stroller accessible. Look for shaded rest spots nearby.`;
  if (hasSmallKids)
    return `${base} Great for young kids — interactive and engaging. Keep an eye on little ones.`;
  if (hasSchoolAge)
    return `${base} Educational and fun for school-age kids. Consider the audio guide or scavenger hunt.`;
  if (hasTeens)
    return `${base} Teens will enjoy this — Instagrammable and interesting. Give them some independence here.`;
  return `${base} Family-friendly and suitable for all ages.`;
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

function buildAccommodations(
  dest: AIDestination,
  input: TripInputData,
  daysAllocated: number
): Accommodation[] {
  const hasKids = (input.kids ?? 0) > 0;
  const costMult = dest.costIndex / 3;
  // Handle both array format and legacy single-object format
  const aiAccom = dest.accommodations
    ?? (dest.accommodation ? [dest.accommodation] : []);

  // Start with AI-provided accommodations
  const results: Accommodation[] = aiAccom.map((a) => ({
    name: a.name,
    type: (a.type || "hotel") as Accommodation["type"],
    pricePerNight: a.pricePerNight || Math.round(80 * costMult),
    rating: ("rating" in a ? (a as { rating?: number }).rating : undefined) ?? 4.3,
    neighborhood: a.neighborhood || `${dest.name} Center`,
    whyRecommended: a.whyRecommended || "Great location and value.",
  }));

  // Generate additional options to have at least 4 choices
  const budgetPerNight = Math.round(input.budget / input.travelers / daysAllocated * 0.35);

  const templates: Array<{
    name: string;
    type: Accommodation["type"];
    priceFactor: number;
    rating: number;
    neighborhood: string;
    why: string;
  }> = hasKids
    ? [
        { name: `${dest.name} Family Suites`, type: "hotel", priceFactor: 1.0, rating: 4.5, neighborhood: `${dest.name} City Center`, why: "Spacious family rooms with kitchenette, kids' club, and pool. Walking distance to main attractions." },
        { name: `${dest.name} Budget Family Inn`, type: "hotel", priceFactor: 0.6, rating: 4.0, neighborhood: `${dest.name} Old Town`, why: "Affordable family-friendly hotel with free breakfast. Great for families on a budget." },
        { name: `Cozy ${dest.name} Apartment`, type: "airbnb", priceFactor: 0.8, rating: 4.4, neighborhood: `${dest.name} Residential Quarter`, why: "Full kitchen and separate bedrooms — perfect for families. Laundry facilities and a safe neighborhood." },
        { name: `${dest.name} Resort & Spa`, type: "resort", priceFactor: 1.5, rating: 4.7, neighborhood: `${dest.name} Waterfront`, why: "Premium family resort with waterpark, kids' activities, and babysitting service. Worth the splurge." },
      ]
    : [
        { name: `Hotel Central ${dest.name}`, type: "hotel", priceFactor: 1.0, rating: 4.4, neighborhood: `${dest.name} Downtown`, why: "Modern hotel in the heart of the city. Rooftop bar with panoramic views and excellent breakfast." },
        { name: `${dest.name} Backpacker's Haven`, type: "hostel", priceFactor: 0.3, rating: 4.2, neighborhood: `${dest.name} Arts District`, why: "Social hostel with private rooms available. Great common area, free walking tours, and bar. Budget-friendly." },
        { name: `Stylish ${dest.name} Loft`, type: "airbnb", priceFactor: 0.7, rating: 4.6, neighborhood: `${dest.name} Trendy Quarter`, why: "Designer apartment with local charm. Full kitchen, fast WiFi, and quiet street. Feels like a local." },
        { name: `${dest.name} Boutique Hotel`, type: "hotel", priceFactor: 1.3, rating: 4.7, neighborhood: `${dest.name} Historic Center`, why: "Charming boutique hotel in a restored heritage building. Personalized service and curated local experiences." },
        { name: `${dest.name} Luxury Stay`, type: "resort", priceFactor: 2.0, rating: 4.8, neighborhood: `${dest.name} Premium Area`, why: "Five-star experience with spa, fine dining, and concierge. The ultimate treat-yourself option." },
      ];

  // Add templates that don't duplicate existing names
  const existingNames = new Set(results.map((r) => r.name.toLowerCase()));
  for (const t of templates) {
    if (results.length >= 5) break;
    if (existingNames.has(t.name.toLowerCase())) continue;
    results.push({
      name: t.name,
      type: t.type,
      pricePerNight: Math.round(budgetPerNight * t.priceFactor) || Math.round(80 * costMult * t.priceFactor),
      rating: t.rating,
      neighborhood: t.neighborhood,
      whyRecommended: t.why,
    });
  }

  // Sort by price ascending
  results.sort((a, b) => a.pricePerNight - b.pricePerNight);

  return results;
}

// ─── Restaurant Builder ────────────────────────────────────

function buildRestaurants(
  dest: AIDestination,
  input: TripInputData,
  daysAllocated: number
): Restaurant[] {
  const hasKids = (input.kids ?? 0) > 0;
  const aiResto = dest.topRestaurants ?? [];

  // Start with AI-provided restaurants
  const results: Restaurant[] = aiResto.map((r) => ({
    name: r.name,
    cuisine: r.cuisine || "Local",
    priceLevel: Math.min(4, Math.max(1, r.priceLevel || 2)) as 1 | 2 | 3 | 4,
    meal: (r.meal || "dinner") as Restaurant["meal"],
    whyRecommended: r.whyRecommended || `Top-rated ${r.cuisine || "local"} spot in ${r.neighborhood || dest.name}.`,
    neighborhood: r.neighborhood,
  }));

  // Generate enough restaurants for all meals across all days
  const templates: Array<{
    name: string;
    cuisine: string;
    priceLevel: 1 | 2 | 3 | 4;
    meal: Restaurant["meal"];
    neighborhood: string;
    why: string;
  }> = hasKids
    ? [
        { name: `The Family Table ${dest.name}`, cuisine: `${dest.country} Traditional`, priceLevel: 2, meal: "dinner", neighborhood: `${dest.name} Old Town`, why: "Large portions, kids' menu, outdoor seating with a play area nearby. Local comfort food favorites." },
        { name: `Sunny Side Café`, cuisine: "International", priceLevel: 1, meal: "breakfast", neighborhood: `${dest.name} Center`, why: "Relaxed breakfast spot with pancakes, fresh juices, and high chairs. Opens early — perfect for families." },
        { name: `Little Chef's Kitchen`, cuisine: `${dest.country} Fusion`, priceLevel: 2, meal: "lunch", neighborhood: `${dest.name} Market Area`, why: "Fun family restaurant where kids can watch chefs cook. Interactive dining experience." },
        { name: `Piazza Gelato & More`, cuisine: "Café & Desserts", priceLevel: 1, meal: "lunch", neighborhood: `${dest.name} Waterfront`, why: "Perfect for a quick family bite — sandwiches, gelato, and smoothies. Kids love the ice cream counter." },
        { name: `${dest.name} Food Court`, cuisine: "Mixed Local", priceLevel: 1, meal: "lunch", neighborhood: `${dest.name} Shopping District`, why: "Multiple food stalls with something for everyone. Easy for picky eaters and adventurous kids alike." },
        { name: `Garden Bistro`, cuisine: "Mediterranean", priceLevel: 3, meal: "dinner", neighborhood: `${dest.name} Garden Quarter`, why: "Beautiful garden setting, family-friendly but upscale. Special occasion worthy — great for the last night." },
      ]
    : [
        { name: `${dest.name} Street Food Market`, cuisine: "Street Food", priceLevel: 1, meal: "lunch", neighborhood: `${dest.name} Night Market`, why: "Dozens of stalls with local specialties. The best way to sample everything — budget-friendly and authentic." },
        { name: `Café ${dest.name}`, cuisine: "Café & Bakery", priceLevel: 1, meal: "breakfast", neighborhood: `${dest.name} Arts District`, why: "Local favorite for morning coffee and pastries. Great people-watching spot with sidewalk seating." },
        { name: `The Local Kitchen`, cuisine: `${dest.country} Home Cooking`, priceLevel: 2, meal: "dinner", neighborhood: `${dest.name} Old Town`, why: "Home-style cooking in a cozy setting. The owner's grandmother's recipes — authentic and soulful." },
        { name: `Rooftop Bites`, cuisine: "Contemporary", priceLevel: 3, meal: "dinner", neighborhood: `${dest.name} Downtown`, why: "Stunning city views with creative cocktails and tapas-style dishes. Perfect for a special evening out." },
        { name: `Market Fresh Lunch`, cuisine: "Farm-to-Table", priceLevel: 2, meal: "lunch", neighborhood: `${dest.name} Green Quarter`, why: "Fresh, seasonal ingredients from the morning market. Healthy, creative, and locally sourced." },
        { name: `Chef's Table ${dest.name}`, cuisine: "Fine Dining", priceLevel: 4, meal: "dinner", neighborhood: `${dest.name} Historic Center`, why: "Award-winning chef's tasting menu. Splurge-worthy culinary experience — book well in advance." },
        { name: `Morning Ritual Café`, cuisine: "Brunch", priceLevel: 2, meal: "breakfast", neighborhood: `${dest.name} Trendy Quarter`, why: "Instagram-worthy brunch spot. Amazing avocado toast, specialty coffee, and fresh-baked goods." },
        { name: `Noodle House ${dest.name}`, cuisine: "Asian Fusion", priceLevel: 1, meal: "lunch", neighborhood: `${dest.name} University Area`, why: "Quick, cheap, and delicious. Massive bowls of noodles and dumplings — the locals' lunch spot." },
      ];

  const existingNames = new Set(results.map((r) => r.name.toLowerCase()));
  const targetCount = Math.max(6, daysAllocated * 2);

  for (const t of templates) {
    if (results.length >= targetCount) break;
    if (existingNames.has(t.name.toLowerCase())) continue;
    results.push({
      name: t.name,
      cuisine: t.cuisine,
      priceLevel: t.priceLevel,
      meal: t.meal,
      whyRecommended: t.why,
      neighborhood: t.neighborhood,
    });
  }

  // Sort by meal order: breakfast → lunch → dinner
  const mealOrder = { breakfast: 0, lunch: 1, dinner: 2 };
  results.sort((a, b) => (mealOrder[a.meal] ?? 1) - (mealOrder[b.meal] ?? 1));

  return results;
}

// ─── Prompts ───────────────────────────────────────────────

function buildSystemPrompt(): string {
  return `You are a travel advisor. Pick 3 best city/destination options. ALL destinations MUST be within the specified country. Return ONLY valid JSON, no markdown. Be brief. Use REAL city names and REAL venue names.`;
}

function buildUserPrompt(input: TripInputData): string {
  const hasKids = (input.kids ?? 0) > 0;
  const kidAges = input.kidAges ?? [];
  const country = input.destinationCountry || "any country";
  const daysPerDest = Math.ceil(input.days / 3);
  const specific = input.specificDestination?.trim();
  const isPro = (input as TripInputData & { isPro?: boolean }).isPro;

  const kidsInfo = hasKids
    ? `\nKids: ${input.kids} (ages: ${kidAges.join(", ")}). MUST suggest kid-friendly, safe destinations with family activities.${kidAges.some((a) => a < 3) ? " Need stroller-friendly places." : ""}`
    : "";

  const specificHint = specific
    ? isPro
      ? `\nUSER WANTS: "${specific}". Make "${specific}" your #1 destination. The other 2 must be nearby or complementary within ${country}.`
      : `\nUSER PREFERS: "${specific}". Strongly consider it as one of the 3 destinations if it fits the budget and interests, but you may suggest better alternatives nearby.`
    : "";

  return `Pick 3 DIFFERENT cities/destinations WITHIN ${country}. IMPORTANT: All 3 must be real places in ${country}.
Budget:$${input.budget} ${input.currency}, ${input.travelers} travelers, ${input.days} days total
Type:${input.travelerType}, Pace:${input.travelPace}, Season:${input.season}
Interests:${input.interests.join(",")}
From:${input.departureCity}${input.departureCountry ? `,${input.departureCountry}` : ""}${kidsInfo}${specificHint}
${input.dietaryNeeds.length ? `Diet:${input.dietaryNeeds.join(",")}` : ""}

IMPORTANT: daysRecommended for all 3 destinations must add up to exactly ${input.days}. Each destination should get at least 1 day.

Return JSON:
{"destinations":[{"slug":"city-country-kebab","name":"Real City Name","country":"${country}","continent":"Continent","costIndex":1-5,"safetyIndex":1-5,"infrastructureIdx":1-5,"bestMonths":["jan"],"peakMonths":["jul"],"whyThisDestination":"1-2 sentences","daysRecommended":${daysPerDest},"highlights":["Real attraction 1","Real attraction 2","${hasKids ? "Kid-friendly activity" : "Must-try local food"}","Real cultural site","Real scenic spot","Real local market"],"accommodations":[{"name":"Real Hotel Name","type":"hotel","pricePerNight":85,"neighborhood":"Real Area","whyRecommended":"Why","rating":4.5},{"name":"Budget Option","type":"hostel","pricePerNight":35,"neighborhood":"Real Area","whyRecommended":"Why","rating":4.1}],"topRestaurants":[{"name":"Real Restaurant","cuisine":"Local Cuisine","priceLevel":2,"meal":"dinner","neighborhood":"Area","whyRecommended":"Why"},{"name":"Real Café","cuisine":"Café","priceLevel":1,"meal":"breakfast","neighborhood":"Area","whyRecommended":"Why"},{"name":"Real Lunch Spot","cuisine":"Street Food","priceLevel":1,"meal":"lunch","neighborhood":"Area","whyRecommended":"Why"}],"explanation":"2 sentence personalized explanation${hasKids ? " mentioning family-friendliness" : ""}"}]}`;
}
