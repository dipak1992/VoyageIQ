import type { TripInputData } from "@/types/trip";

export function destinationSelectionSystemPrompt(): string {
  return `You are an expert travel advisor AI. Your role is to select the BEST travel destinations based on user preferences.

RULES:
- Return ONLY valid JSON, no markdown, no explanation outside JSON
- Select exactly 3 destinations, ranked by fit
- Each destination must be a REAL place
- Consider budget, season, travel difficulty, and interests
- Be practical — no unrealistic suggestions for the budget
- Factor in visa requirements, safety, and infrastructure
- Prefer diverse options (don't suggest 3 beach destinations if user has mixed interests)`;
}

export function destinationSelectionUserPrompt(input: TripInputData): string {
  return `Select 3 best travel destinations for this traveler:

Budget: $${input.budget} ${input.currency} total for ${input.travelers} traveler(s)
Duration: ${input.days} days
Traveler type: ${input.travelerType} (${input.travelers} people)
Interests: ${input.interests.join(", ")}
Travel pace: ${input.travelPace}
Season: ${input.season}
Departing from: ${input.departureCity}${input.departureCountry ? `, ${input.departureCountry}` : ""}
Flexibility: ${input.flexibility}
${input.dietaryNeeds.length > 0 ? `Dietary needs: ${input.dietaryNeeds.join(", ")}` : ""}
${input.accessibility.length > 0 ? `Accessibility: ${input.accessibility.join(", ")}` : ""}

Return JSON:
{
  "destinations": [
    {
      "slug": "city-country (kebab-case)",
      "name": "City Name",
      "country": "Country",
      "continent": "Continent",
      "costIndex": 1-5,
      "safetyIndex": 1-5,
      "infrastructureIdx": 1-5,
      "bestMonths": ["month1", "month2"],
      "peakMonths": ["month1"],
      "knownFor": ["interest1", "interest2"],
      "whyThisDestination": "2-3 sentence explanation",
      "daysRecommended": number,
      "travelDifficulty": "easy|moderate|challenging"
    }
  ]
}`;
}

export function itinerarySystemPrompt(): string {
  return `You are an expert travel itinerary planner. Create detailed, realistic day-by-day itineraries.

RULES:
- Return ONLY valid JSON
- Each day must have a theme
- Include specific, REAL places (restaurants, attractions, etc.)
- Time slots must be realistic (travel time between locations)
- Match the user's travel pace
- Include a mix of activities, meals, and rest
- Estimate costs in USD
- Duration in minutes
- Include practical tips`;
}

export function itineraryUserPrompt(
  input: TripInputData,
  destination: { name: string; country: string; daysAllocated: number }
): string {
  return `Create a ${destination.daysAllocated}-day itinerary for ${destination.name}, ${destination.country}.

Traveler: ${input.travelerType} (${input.travelers} people)
Budget: $${Math.round(input.budget / 3)} allocated for this destination
Pace: ${input.travelPace}
Interests: ${input.interests.join(", ")}
Season: ${input.season}
${input.dietaryNeeds.length > 0 ? `Dietary needs: ${input.dietaryNeeds.join(", ")}` : ""}

Return JSON:
{
  "days": [
    {
      "dayNumber": 1,
      "theme": "Arrival & City Center Exploration",
      "summary": "One sentence summary",
      "items": [
        {
          "orderIndex": 0,
          "timeSlot": "09:00-11:00",
          "type": "activity|meal|transport|rest",
          "title": "Visit the Grand Palace",
          "description": "Detailed description",
          "location": "Address or area",
          "estimatedCost": 15,
          "duration": 120,
          "tip": "Arrive early to avoid crowds"
        }
      ]
    }
  ],
  "accommodations": [
    {
      "name": "Hotel Name",
      "type": "hotel|hostel|airbnb|resort",
      "pricePerNight": 85,
      "rating": 4.5,
      "neighborhood": "Area Name",
      "whyRecommended": "Why this place"
    }
  ],
  "restaurants": [
    {
      "name": "Restaurant Name",
      "cuisine": "Thai",
      "priceLevel": 1-4,
      "meal": "breakfast|lunch|dinner",
      "whyRecommended": "Why this place",
      "neighborhood": "Area"
    }
  ]
}`;
}

export function explanationSystemPrompt(): string {
  return `You are a travel advisor writing personalized explanations of trip recommendations.

RULES:
- Return ONLY valid JSON
- Be specific to the user's profile
- Mention budget fit, interest alignment, and practical considerations
- Be honest about trade-offs
- Keep each explanation 3-5 sentences`;
}

export function explanationUserPrompt(
  input: TripInputData,
  destinations: Array<{
    name: string;
    country: string;
    scores: Record<string, number>;
  }>
): string {
  return `Write personalized explanations for these trip recommendations:

Traveler profile:
- Budget: $${input.budget} for ${input.days} days, ${input.travelers} traveler(s)
- Type: ${input.travelerType}
- Interests: ${input.interests.join(", ")}
- Pace: ${input.travelPace}
- Season: ${input.season}

Destinations:
${destinations.map((d, i) => `${i + 1}. ${d.name}, ${d.country} — scores: ${JSON.stringify(d.scores)}`).join("\n")}

Return JSON:
{
  "explanations": [
    {
      "destination": "City Name",
      "explanation": "Personalized 3-5 sentence explanation"
    }
  ]
}`;
}
