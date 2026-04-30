import type { SmartRewriteType, TripInputData } from "@/types/trip";

export function smartRewriteAdjustments(
  input: TripInputData,
  type: SmartRewriteType
): Partial<TripInputData> {
  switch (type) {
    case "make_cheaper":
      return {
        budget: Math.max(300, Math.round(input.budget * 0.82)),
        travelPace: input.travelPace === "packed" ? "moderate" : input.travelPace,
        flexibility: "flexible",
      };
    case "make_easier":
      return {
        travelPace: "relaxed",
        flexibility: "moderate",
        accessibility: Array.from(new Set([...input.accessibility, "easy transfers", "low walking"])),
      };
    case "more_romantic":
      return {
        travelerType: "couple",
        travelPace: input.travelPace === "packed" ? "moderate" : input.travelPace,
        interests: Array.from(new Set([...input.interests, "romance", "food", "scenic views"])),
      };
    case "family_friendly":
      return {
        travelerType: "family",
        travelPace: "relaxed",
        interests: Array.from(new Set([...input.interests, "family-friendly", "parks", "easy logistics"])),
        accessibility: Array.from(new Set([...input.accessibility, "kid-friendly", "short transfers"])),
      };
    case "rain_safe":
      return {
        interests: Array.from(new Set([...input.interests, "museums", "indoor activities", "food"])),
        flexibility: "flexible",
      };
    case "reduce_walking":
      return {
        travelPace: "relaxed",
        accessibility: Array.from(new Set([...input.accessibility, "low walking", "transit-friendly"])),
      };
    case "avoid_crowds":
      return {
        travelPace: input.travelPace === "packed" ? "moderate" : input.travelPace,
        interests: Array.from(new Set([...input.interests, "local neighborhoods", "crowd avoidance"])),
        flexibility: "flexible",
      };
    case "add_adventure":
      return {
        interests: Array.from(new Set([...input.interests, "adventure", "outdoors", "hiking"])),
        travelPace: input.travelPace === "relaxed" ? "moderate" : input.travelPace,
      };
    case "slow_down":
      return {
        travelPace: "relaxed",
        days: Math.max(input.days, Math.ceil(input.days * 1.15)),
      };
  }
}

export function smartRewriteFeedback(type: SmartRewriteType): string {
  const map: Record<SmartRewriteType, string> = {
    make_cheaper: "Keep the destination idea, but lower realistic total cost and call out cheaper tradeoffs.",
    make_easier: "Reduce transfers, walking, hotel changes, and decision fatigue.",
    more_romantic: "Tune the trip for a couple with scenic meals, calmer pacing, and memorable moments.",
    family_friendly: "Make the plan realistic for a family with breaks, kid-safe activities, and early dinners.",
    rain_safe: "Make the itinerary weather-safe with indoor swaps and rainy-day alternatives.",
    reduce_walking: "Reduce walking distance and cluster activities near transit or the hotel area.",
    avoid_crowds: "Avoid peak hours, tourist traps, and high-crowd neighborhoods where possible.",
    add_adventure: "Add outdoor and active experiences while keeping safety and logistics realistic.",
    slow_down: "Slow the trip down with fewer daily commitments and more recovery time.",
  };
  return map[type];
}
