import type { DestinationResult, TripInputData } from "@/types/trip";
import { calcTripFitScore } from "@/lib/scoring/engine";
import { calculateBudget } from "@/lib/budget/engine";

// ─── Country-specific mock destinations ───────────────────

interface MockDest {
  slug: string;
  name: string;
  country: string;
  continent: string;
  costIndex: number;
  safetyIndex: number;
  infrastructureIdx: number;
  bestMonths: string[];
  peakMonths: string[];
  knownFor: string[];
  whyThisDestination: string;
}

const MOCK_DB: Record<string, MockDest[]> = {
  "United States": [
    { slug: "new-york-usa", name: "New York City", country: "United States", continent: "North America", costIndex: 5, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["april", "may", "september", "october"], peakMonths: ["december", "july"], knownFor: ["culture", "food", "shopping", "nightlife", "art", "museums"], whyThisDestination: "The city that never sleeps offers world-class museums, iconic landmarks, and an unmatched food scene spanning every cuisine on Earth." },
    { slug: "san-francisco-usa", name: "San Francisco", country: "United States", continent: "North America", costIndex: 5, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["september", "october", "may", "june"], peakMonths: ["july", "august"], knownFor: ["culture", "food", "nature", "hiking", "art", "history"], whyThisDestination: "From the Golden Gate Bridge to Fisherman's Wharf, SF blends stunning natural beauty with innovative cuisine and a thriving arts scene." },
    { slug: "new-orleans-usa", name: "New Orleans", country: "United States", continent: "North America", costIndex: 3, safetyIndex: 3, infrastructureIdx: 4, bestMonths: ["february", "march", "october", "november"], peakMonths: ["february", "march"], knownFor: ["food", "music", "culture", "nightlife", "history", "festivals"], whyThisDestination: "Jazz, Cajun cuisine, and French Quarter charm make NOLA one of America's most vibrant and unique cultural destinations." },
    { slug: "hawaii-usa", name: "Honolulu", country: "United States", continent: "North America", costIndex: 4, safetyIndex: 5, infrastructureIdx: 4, bestMonths: ["april", "may", "september", "october"], peakMonths: ["december", "january"], knownFor: ["beach", "nature", "hiking", "culture", "adventure", "relaxation"], whyThisDestination: "Paradise beaches, volcanic landscapes, and Polynesian culture create an unforgettable tropical getaway without leaving the US." },
    { slug: "chicago-usa", name: "Chicago", country: "United States", continent: "North America", costIndex: 4, safetyIndex: 3, infrastructureIdx: 5, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["food", "architecture", "culture", "music", "museums", "shopping"], whyThisDestination: "Deep-dish pizza, stunning architecture, and world-class museums along a beautiful lakefront — Chicago delivers big-city excitement with Midwestern warmth." },
  ],
  "Japan": [
    { slug: "tokyo-japan", name: "Tokyo", country: "Japan", continent: "Asia", costIndex: 4, safetyIndex: 5, infrastructureIdx: 5, bestMonths: ["march", "april", "october", "november"], peakMonths: ["march", "april"], knownFor: ["food", "culture", "shopping", "technology", "temples", "nightlife"], whyThisDestination: "A mesmerizing blend of ultra-modern technology and ancient traditions, with the world's best food scene and impeccable service." },
    { slug: "kyoto-japan", name: "Kyoto", country: "Japan", continent: "Asia", costIndex: 3, safetyIndex: 5, infrastructureIdx: 5, bestMonths: ["march", "april", "october", "november"], peakMonths: ["april", "november"], knownFor: ["temples", "culture", "history", "nature", "food", "art"], whyThisDestination: "Over 2,000 temples, stunning bamboo groves, and traditional geisha districts make Kyoto Japan's cultural heart." },
    { slug: "osaka-japan", name: "Osaka", country: "Japan", continent: "Asia", costIndex: 3, safetyIndex: 5, infrastructureIdx: 5, bestMonths: ["april", "may", "october", "november"], peakMonths: ["march", "april"], knownFor: ["food", "nightlife", "culture", "shopping", "adventure", "history"], whyThisDestination: "Japan's kitchen — legendary street food, vibrant nightlife, and a more laid-back vibe than Tokyo. Don't miss Dotonbori." },
  ],
  "Italy": [
    { slug: "rome-italy", name: "Rome", country: "Italy", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 4, bestMonths: ["april", "may", "september", "october"], peakMonths: ["june", "july"], knownFor: ["history", "food", "art", "architecture", "culture", "museums"], whyThisDestination: "The Eternal City — walk through 2,500 years of history while enjoying the best pasta, gelato, and espresso on the planet." },
    { slug: "florence-italy", name: "Florence", country: "Italy", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 4, bestMonths: ["april", "may", "september", "october"], peakMonths: ["june", "july"], knownFor: ["art", "food", "culture", "architecture", "shopping", "history"], whyThisDestination: "The birthplace of the Renaissance, packed with masterpiece art, Tuscan cuisine, and stunning cathedral views." },
    { slug: "amalfi-italy", name: "Amalfi Coast", country: "Italy", continent: "Europe", costIndex: 4, safetyIndex: 4, infrastructureIdx: 3, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["beach", "nature", "food", "relaxation", "hiking", "photography"], whyThisDestination: "Dramatic cliffside villages, turquoise waters, and lemon-scented breezes along one of the world's most scenic coastlines." },
  ],
  "France": [
    { slug: "paris-france", name: "Paris", country: "France", continent: "Europe", costIndex: 4, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["april", "may", "june", "september"], peakMonths: ["july", "august"], knownFor: ["art", "food", "culture", "history", "shopping", "architecture"], whyThisDestination: "The City of Light dazzles with iconic landmarks, world-class museums, and a food scene that sets the global standard." },
    { slug: "nice-france", name: "Nice", country: "France", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 4, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["beach", "food", "culture", "art", "nature", "relaxation"], whyThisDestination: "The jewel of the French Riviera — stunning Mediterranean beaches, vibrant old town, and world-class cuisine." },
    { slug: "lyon-france", name: "Lyon", country: "France", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 4, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["food", "culture", "history", "art", "architecture", "nightlife"], whyThisDestination: "France's gastronomic capital with a stunning old town, vibrant food halls, and fewer tourists than Paris." },
  ],
  "Thailand": [
    { slug: "bangkok-thailand", name: "Bangkok", country: "Thailand", continent: "Asia", costIndex: 1, safetyIndex: 3, infrastructureIdx: 4, bestMonths: ["november", "december", "january", "february"], peakMonths: ["december", "january"], knownFor: ["food", "temples", "culture", "shopping", "nightlife", "adventure"], whyThisDestination: "Bangkok is a sensory feast — ornate temples, floating markets, Michelin-starred street food, and rooftop bars at incredible value." },
    { slug: "chiang-mai-thailand", name: "Chiang Mai", country: "Thailand", continent: "Asia", costIndex: 1, safetyIndex: 4, infrastructureIdx: 3, bestMonths: ["november", "december", "january", "february"], peakMonths: ["november", "december"], knownFor: ["culture", "temples", "nature", "food", "adventure", "hiking"], whyThisDestination: "A laid-back northern gem with hundreds of temples, cooking classes, ethical elephant sanctuaries, and mountain treks." },
    { slug: "phuket-thailand", name: "Phuket", country: "Thailand", continent: "Asia", costIndex: 2, safetyIndex: 3, infrastructureIdx: 3, bestMonths: ["november", "december", "january", "february", "march"], peakMonths: ["december", "january"], knownFor: ["beach", "adventure", "nightlife", "nature", "food", "relaxation"], whyThisDestination: "Thailand's largest island with stunning beaches, vibrant nightlife, island-hopping day trips, and excellent seafood." },
  ],
  "Spain": [
    { slug: "barcelona-spain", name: "Barcelona", country: "Spain", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["architecture", "food", "beach", "nightlife", "culture", "art"], whyThisDestination: "Gaudí's masterpieces, Mediterranean beaches, world-class tapas, and electric nightlife make Barcelona irresistible." },
    { slug: "madrid-spain", name: "Madrid", country: "Spain", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["april", "may", "september", "october"], peakMonths: ["july", "august"], knownFor: ["art", "food", "culture", "nightlife", "history", "museums"], whyThisDestination: "Spain's vibrant capital — the Prado, tapas crawls through La Latina, and a nightlife scene that doesn't start until midnight." },
    { slug: "seville-spain", name: "Seville", country: "Spain", continent: "Europe", costIndex: 2, safetyIndex: 4, infrastructureIdx: 4, bestMonths: ["march", "april", "october", "november"], peakMonths: ["april", "may"], knownFor: ["culture", "history", "food", "flamenco", "architecture", "festivals"], whyThisDestination: "Flamenco, tapas, and Moorish architecture under the Andalusian sun — Seville is Spain at its most passionate." },
  ],
  "United Kingdom": [
    { slug: "london-uk", name: "London", country: "United Kingdom", continent: "Europe", costIndex: 5, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["may", "june", "september"], peakMonths: ["july", "august"], knownFor: ["culture", "history", "museums", "food", "shopping", "nightlife"], whyThisDestination: "A global capital with world-class museums (many free!), royal palaces, diverse food, and cutting-edge theater." },
    { slug: "edinburgh-uk", name: "Edinburgh", country: "United Kingdom", continent: "Europe", costIndex: 4, safetyIndex: 5, infrastructureIdx: 4, bestMonths: ["may", "june", "august", "september"], peakMonths: ["august"], knownFor: ["history", "culture", "architecture", "nature", "festivals", "food"], whyThisDestination: "A dramatic castle-topped city with medieval charm, whisky heritage, and the world's biggest arts festival." },
    { slug: "bath-uk", name: "Bath", country: "United Kingdom", continent: "Europe", costIndex: 3, safetyIndex: 5, infrastructureIdx: 4, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["history", "architecture", "relaxation", "culture", "food", "nature"], whyThisDestination: "Roman baths, Georgian architecture, and Jane Austen heritage in one of England's most elegant cities." },
  ],
  "Mexico": [
    { slug: "mexico-city-mexico", name: "Mexico City", country: "Mexico", continent: "North America", costIndex: 2, safetyIndex: 3, infrastructureIdx: 3, bestMonths: ["march", "april", "may", "october", "november"], peakMonths: ["december", "march"], knownFor: ["food", "culture", "history", "art", "architecture", "museums"], whyThisDestination: "One of the world's great cultural capitals with pre-Columbian ruins, world-class museums, and an extraordinary food scene." },
    { slug: "cancun-mexico", name: "Cancún", country: "Mexico", continent: "North America", costIndex: 3, safetyIndex: 3, infrastructureIdx: 4, bestMonths: ["december", "january", "february", "march"], peakMonths: ["march", "december"], knownFor: ["beach", "adventure", "nightlife", "nature", "relaxation", "culture"], whyThisDestination: "Turquoise Caribbean waters, ancient Mayan ruins, and vibrant nightlife — the ultimate beach and culture combo." },
    { slug: "oaxaca-mexico", name: "Oaxaca", country: "Mexico", continent: "North America", costIndex: 1, safetyIndex: 4, infrastructureIdx: 3, bestMonths: ["october", "november", "march", "april"], peakMonths: ["october", "november"], knownFor: ["food", "culture", "art", "history", "nature", "festivals"], whyThisDestination: "Mexico's culinary capital with indigenous culture, mezcal distilleries, colorful markets, and Day of the Dead celebrations." },
  ],
  "India": [
    { slug: "delhi-india", name: "Delhi", country: "India", continent: "Asia", costIndex: 1, safetyIndex: 3, infrastructureIdx: 3, bestMonths: ["october", "november", "february", "march"], peakMonths: ["december", "january"], knownFor: ["history", "food", "culture", "temples", "shopping", "architecture"], whyThisDestination: "India's capital layers Mughal splendor, British colonial architecture, and vibrant street food markets across Old and New Delhi." },
    { slug: "jaipur-india", name: "Jaipur", country: "India", continent: "Asia", costIndex: 1, safetyIndex: 3, infrastructureIdx: 3, bestMonths: ["october", "november", "february", "march"], peakMonths: ["december", "january"], knownFor: ["history", "architecture", "culture", "shopping", "art", "food"], whyThisDestination: "The Pink City dazzles with grand palaces, vibrant bazaars, and Rajasthani hospitality — a photographer's paradise." },
    { slug: "goa-india", name: "Goa", country: "India", continent: "Asia", costIndex: 1, safetyIndex: 4, infrastructureIdx: 3, bestMonths: ["november", "december", "january", "february"], peakMonths: ["december", "january"], knownFor: ["beach", "food", "nightlife", "relaxation", "culture", "adventure"], whyThisDestination: "Portuguese-influenced architecture, palm-fringed beaches, seafood shacks, and a famously relaxed vibe on India's tropical coast." },
  ],
  "Australia": [
    { slug: "sydney-australia", name: "Sydney", country: "Australia", continent: "Oceania", costIndex: 4, safetyIndex: 5, infrastructureIdx: 5, bestMonths: ["september", "october", "november", "march"], peakMonths: ["december", "january"], knownFor: ["beach", "culture", "food", "nature", "adventure", "nightlife"], whyThisDestination: "The iconic Opera House, stunning harbor, golden beaches, and one of the world's most multicultural food scenes." },
    { slug: "melbourne-australia", name: "Melbourne", country: "Australia", continent: "Oceania", costIndex: 4, safetyIndex: 5, infrastructureIdx: 5, bestMonths: ["march", "april", "november", "december"], peakMonths: ["december", "january"], knownFor: ["food", "culture", "art", "coffee", "nightlife", "shopping"], whyThisDestination: "Australia's cultural capital — hidden laneway cafés, world-class street art, sporting events, and the best coffee scene outside Italy." },
    { slug: "cairns-australia", name: "Cairns", country: "Australia", continent: "Oceania", costIndex: 3, safetyIndex: 5, infrastructureIdx: 4, bestMonths: ["june", "july", "august", "september"], peakMonths: ["july", "august"], knownFor: ["nature", "adventure", "beach", "diving", "hiking", "wildlife"], whyThisDestination: "Gateway to the Great Barrier Reef and Daintree Rainforest — snorkeling, wildlife encounters, and tropical adventures." },
  ],
  "Portugal": [
    { slug: "lisbon-portugal", name: "Lisbon", country: "Portugal", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 4, bestMonths: ["april", "may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["culture", "food", "history", "nightlife", "beach", "architecture"], whyThisDestination: "Lisbon offers historic charm, world-class cuisine, and vibrant nightlife at prices well below Western European averages." },
    { slug: "porto-portugal", name: "Porto", country: "Portugal", continent: "Europe", costIndex: 2, safetyIndex: 5, infrastructureIdx: 4, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["food", "culture", "history", "architecture", "wine", "nature"], whyThisDestination: "Port wine cellars, azulejo-tiled buildings, and riverside dining — Porto is Portugal's charming northern gem." },
    { slug: "algarve-portugal", name: "Algarve", country: "Portugal", continent: "Europe", costIndex: 2, safetyIndex: 5, infrastructureIdx: 3, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["beach", "nature", "relaxation", "food", "hiking", "adventure"], whyThisDestination: "Dramatic sea caves, golden cliffs, and stunning beaches make the Algarve one of Europe's top coastal destinations." },
  ],
  "Germany": [
    { slug: "berlin-germany", name: "Berlin", country: "Germany", continent: "Europe", costIndex: 3, safetyIndex: 4, infrastructureIdx: 5, bestMonths: ["may", "june", "september"], peakMonths: ["july", "august"], knownFor: ["history", "nightlife", "culture", "art", "food", "museums"], whyThisDestination: "A city of reinvention — Cold War history, cutting-edge art, legendary nightlife, and an increasingly diverse food scene." },
    { slug: "munich-germany", name: "Munich", country: "Germany", continent: "Europe", costIndex: 4, safetyIndex: 5, infrastructureIdx: 5, bestMonths: ["may", "june", "september", "october"], peakMonths: ["september", "october"], knownFor: ["culture", "food", "history", "nature", "beer", "architecture"], whyThisDestination: "Beer gardens, Bavarian charm, Alpine day trips, and world-class art museums — Munich blends tradition with sophistication." },
    { slug: "heidelberg-germany", name: "Heidelberg", country: "Germany", continent: "Europe", costIndex: 3, safetyIndex: 5, infrastructureIdx: 4, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["history", "culture", "nature", "architecture", "hiking", "romance"], whyThisDestination: "A storybook university town with a hilltop castle, old bridge, and the scenic Neckar River — pure German romance." },
  ],
  "Nepal": [
    { slug: "kathmandu-nepal", name: "Kathmandu", country: "Nepal", continent: "Asia", costIndex: 1, safetyIndex: 3, infrastructureIdx: 2, bestMonths: ["october", "november", "march", "april"], peakMonths: ["october", "november"], knownFor: ["culture", "temples", "history", "adventure", "hiking", "food"], whyThisDestination: "Ancient temples, bustling bazaars, and a gateway to the Himalayas — Kathmandu is a spiritual and cultural treasure." },
    { slug: "pokhara-nepal", name: "Pokhara", country: "Nepal", continent: "Asia", costIndex: 1, safetyIndex: 4, infrastructureIdx: 2, bestMonths: ["october", "november", "march", "april"], peakMonths: ["october", "november"], knownFor: ["nature", "adventure", "hiking", "relaxation", "lake", "mountains"], whyThisDestination: "Lakeside tranquility with Annapurna mountain views, paragliding, trekking trails, and a laid-back traveler vibe." },
    { slug: "chitwan-nepal", name: "Chitwan", country: "Nepal", continent: "Asia", costIndex: 1, safetyIndex: 4, infrastructureIdx: 2, bestMonths: ["october", "november", "february", "march"], peakMonths: ["october", "november"], knownFor: ["nature", "wildlife", "adventure", "culture", "safari", "birdwatching"], whyThisDestination: "Nepal's top wildlife destination — spot rhinos, tigers, and exotic birds in lush subtropical jungle." },
  ],
};

// Generic fallback for countries not in MOCK_DB
function generateGenericMock(country: string): MockDest[] {
  return [
    { slug: `${country.toLowerCase().replace(/\s+/g, "-")}-capital`, name: `${country} Capital Region`, country, continent: "Unknown", costIndex: 3, safetyIndex: 3, infrastructureIdx: 3, bestMonths: ["april", "may", "september", "october"], peakMonths: ["july", "august"], knownFor: ["culture", "food", "history", "art", "architecture", "shopping"], whyThisDestination: `Explore the vibrant capital region of ${country} with its cultural landmarks, local cuisine, and rich history.` },
    { slug: `${country.toLowerCase().replace(/\s+/g, "-")}-coast`, name: `${country} Coastal Area`, country, continent: "Unknown", costIndex: 2, safetyIndex: 3, infrastructureIdx: 3, bestMonths: ["may", "june", "september", "october"], peakMonths: ["july", "august"], knownFor: ["beach", "nature", "food", "relaxation", "adventure", "culture"], whyThisDestination: `${country}'s coastal region offers beautiful scenery, fresh seafood, and a more relaxed pace of travel.` },
    { slug: `${country.toLowerCase().replace(/\s+/g, "-")}-countryside`, name: `${country} Countryside`, country, continent: "Unknown", costIndex: 1, safetyIndex: 4, infrastructureIdx: 2, bestMonths: ["april", "may", "september", "october"], peakMonths: ["july", "august"], knownFor: ["nature", "hiking", "culture", "food", "relaxation", "adventure"], whyThisDestination: `Get off the beaten path in ${country}'s countryside — rolling landscapes, traditional villages, and authentic local experiences.` },
  ];
}

function getMockDestinations(input: TripInputData): MockDest[] {
  const country = input.destinationCountry;
  if (country && MOCK_DB[country]) {
    return MOCK_DB[country].slice(0, 3);
  }
  if (country) {
    return generateGenericMock(country);
  }
  // No country specified — pick from global pool
  return [
    MOCK_DB["Portugal"][0],  // Lisbon
    MOCK_DB["Thailand"][0],  // Bangkok
    MOCK_DB["Mexico"][0],    // Mexico City
  ];
}

export function generateMockTrip(input: TripInputData): DestinationResult[] {
  const mockDestinations = getMockDestinations(input);

  // ── Smart day allocation: must add up to exactly input.days ──
  const totalDays = input.days;
  let remaining = totalDays;
  const dayAllocs: number[] = mockDestinations.map((_, i) => {
    if (i === mockDestinations.length - 1) return Math.max(1, remaining);
    const alloc = Math.max(1, Math.round(totalDays / mockDestinations.length));
    remaining -= alloc;
    return alloc;
  });

  return mockDestinations.map((dest, i) => {
    const daysAllocated = dayAllocs[i];

    const scores = calcTripFitScore(input, {
      costIndex: dest.costIndex,
      safetyIndex: dest.safetyIndex,
      infrastructureIdx: dest.infrastructureIdx,
      bestMonths: dest.bestMonths,
      peakMonths: dest.peakMonths,
      continent: dest.continent,
      interests: dest.knownFor,
    });

    const budget = calculateBudget({
      input,
      costIndex: dest.costIndex,
      destContinent: dest.continent,
      peakMonths: dest.peakMonths,
      daysAtDestination: daysAllocated,
    });

    const hasKids = (input.kids ?? 0) > 0;

    return {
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
      itinerary: Array.from({ length: daysAllocated }, (_, d) => {
        const isFirst = d === 0;
        const isLast = d === daysAllocated - 1;
        const themes = hasKids
          ? ["Arrival & Family Fun", "Family Adventure Day", "Culture & Discovery", "Nature & Relaxation", "Farewell Day"]
          : ["Arrival & Neighborhood Discovery", "Deep Cultural Immersion", "Local Flavors & Hidden Gems", "Adventure & Exploration", "Hidden Gems & Departure"];
        return {
          dayNumber: d + 1,
          theme: isFirst ? themes[0] : isLast ? themes[themes.length - 1] : themes[(d % (themes.length - 2)) + 1],
          summary: `Day ${d + 1} exploring ${dest.name} — est. $95 per person`,
          items: [
            {
              orderIndex: 0,
              timeSlot: isFirst ? "11:00-12:30" : "09:00-10:00",
              type: "meal" as const,
              title: isFirst ? "Arrival & first meal" : (hasKids ? "Family breakfast" : "Breakfast at a local café"),
              description: isFirst
                ? `Arrive in ${dest.name} and grab your first local meal.`
                : `Start the day with a hearty breakfast.${hasKids ? " Kid-friendly options available." : ""}`,
              location: `${dest.name} Center`,
              estimatedCost: 15,
              duration: isFirst ? 90 : 60,
            },
            {
              orderIndex: 1,
              timeSlot: isFirst ? "13:00-15:00" : "10:30-12:30",
              type: "activity" as const,
              title: hasKids ? `Family-friendly tour of ${dest.name}` : `Morning exploration in ${dest.name}`,
              description: `${hasKids ? "Kid-friendly" : "Guided"} walking tour of the historic center.`,
              location: `${dest.name} Historic Center`,
              estimatedCost: 20,
              duration: 120,
              tip: hasKids ? "Bring snacks and water for the kids" : "Wear comfortable walking shoes",
            },
            {
              orderIndex: 2,
              timeSlot: "12:30-13:45",
              type: "meal" as const,
              title: hasKids ? "Family lunch at local favorite" : "Lunch at local favorite",
              description: `Authentic local cuisine.${hasKids ? " Kids' menu available." : ""}`,
              location: `${dest.name} Food District`,
              estimatedCost: 25,
              duration: 75,
            },
            {
              orderIndex: 3,
              timeSlot: "14:30-17:00",
              type: "activity" as const,
              title: hasKids ? `Afternoon family activity` : `Afternoon cultural experience`,
              description: hasKids
                ? `Visit a family-friendly attraction.`
                : `Visit a major cultural site or museum.`,
              location: `${dest.name} Cultural Quarter`,
              estimatedCost: 25,
              duration: 150,
            },
            {
              orderIndex: 4,
              timeSlot: hasKids ? "18:00-19:30" : "19:00-21:00",
              type: "meal" as const,
              title: hasKids ? "Early family dinner" : "Dinner at recommended restaurant",
              description: `${hasKids ? "Relaxed family dinner — early seating works best with kids." : "End the day with a memorable dinner."}`,
              location: `${dest.name} Dining District`,
              estimatedCost: 35,
              duration: hasKids ? 75 : 120,
              tip: hasKids ? "Book early — 6 PM works best with kids" : "Make reservations in advance during peak season",
            },
          ],
        };
      }),
      accommodations: [
        {
          name: `Boutique Hotel ${dest.name}`,
          type: "hotel" as const,
          pricePerNight: Math.round(budget.items.find((b) => b.category === "accommodation")?.amount.realistic ?? 80 / daysAllocated),
          rating: 4.3,
          neighborhood: `${dest.name} Center`,
          whyRecommended: "Great location, excellent reviews, good value for the quality.",
        },
        {
          name: `Budget Stay ${dest.name}`,
          type: "hostel" as const,
          pricePerNight: Math.round((budget.items.find((b) => b.category === "accommodation")?.amount.min ?? 40) / daysAllocated),
          rating: 4.0,
          neighborhood: `${dest.name} Old Town`,
          whyRecommended: "Affordable option with great location and social atmosphere.",
        },
        {
          name: `${dest.name} Luxury Suites`,
          type: "hotel" as const,
          pricePerNight: Math.round((budget.items.find((b) => b.category === "accommodation")?.amount.premium ?? 200) / daysAllocated),
          rating: 4.7,
          neighborhood: `${dest.name} Premium District`,
          whyRecommended: "Premium experience with top-notch amenities and service.",
        },
      ],
      restaurants: [
        {
          name: `Local Kitchen ${dest.name}`,
          cuisine: "Local",
          priceLevel: 2 as const,
          meal: "dinner" as const,
          whyRecommended: "Authentic local flavors with a modern twist.",
          neighborhood: `${dest.name} Old Town`,
        },
        {
          name: `Morning Café ${dest.name}`,
          cuisine: "Café",
          priceLevel: 1 as const,
          meal: "breakfast" as const,
          whyRecommended: "Best coffee and fresh pastries in the neighborhood.",
          neighborhood: `${dest.name} Center`,
        },
        {
          name: `Street Food Market`,
          cuisine: "Street Food",
          priceLevel: 1 as const,
          meal: "lunch" as const,
          whyRecommended: "Multiple stalls with incredible variety — the locals' favorite lunch spot.",
          neighborhood: `${dest.name} Market Quarter`,
        },
        {
          name: `Fine Dining ${dest.name}`,
          cuisine: "Contemporary",
          priceLevel: 3 as const,
          meal: "dinner" as const,
          whyRecommended: "Special occasion restaurant with stunning ambiance and creative menu.",
          neighborhood: `${dest.name} Waterfront`,
        },
      ],
      explanation: dest.whyThisDestination,
      whyThisDestination: dest.whyThisDestination,
    };
  });
}
