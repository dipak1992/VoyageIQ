import { verdictLabel } from "./decision/display";
import type { TripResponse } from "@/types/trip";
import { routePlaces, savedNepalRoute } from "./nepal/identity";
import { firstBestMonth } from "./trip-confidence";

const omit = <T extends object, K extends keyof T>(value: T, key: K) => {
  const copy = { ...value } as Partial<T>;
  delete copy[key];
  return copy;
};

function exceedsBudget(trip: Pick<TripResponse, "input" | "destinations" | "decision" | "estimateState">) {
  const amounts = trip.destinations.map(d => d.estimatedTotal?.realistic);
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  const comparable = trip.input.currency === "USD" && trip.input.budget > 0 &&
    amounts.length && amounts.every(n => Number.isFinite(n) && n > 0);
  return comparable && total > trip.input.budget;
}

export function estimateNotice(trip: Pick<TripResponse, "input" | "destinations" | "decision" | "estimateState">) {
  if (trip.estimateState === "stale") return "Itinerary changed. Recheck costs and timing before booking.";
  const d = trip.decision;
  if (d) {
    const risk = d.comparable && d.compared && d.compared.high > d.budget
      ? d.compared.low > d.budget ? "Combined estimates exceed your budget." : "Combined estimates exceed your budget at the upper end."
      : "";
    return [verdictLabel[d.state] + ".", risk, d.uncertainty + ".", "Verify prices and times before booking."].filter(Boolean).join(" ");
  }
  if (trip.estimateState === "legacy") return "This view has no current party estimate. Recheck all costs.";
  const cost = exceedsBudget(trip)
    ? "Combined estimates exceed your budget."
    : "Affordability is unconfirmed.";
  const size = trip.input.travelers;
  const party = size === 1 && trip.input.travelerType !== "solo"
    ? "Party size unconfirmed. Costs may cover only one traveler."
    : "Check party size and departure city before using these estimates.";
  return cost + " " + party + " Costs may be incomplete. Verify prices, times and availability before booking.";
}

// Retain internal ranking data for calculation work, omit unsupported scores on the wire.
export function planningView(trip: TripResponse) {
  const over = trip.decision ? trip.decision.state === "OVER_BUDGET" : exceedsBudget(trip);
  return {
    ...trip,
    destinations: trip.destinations.map(destination => {
      const { decisionSignals } = destination;
      const plan = { ...destination } as Partial<typeof destination>;
      if (trip.decision || trip.estimateState) {
        plan.whyThisDestination = plan.explanation = "Suggested stop. Check the whole trip budget and timing before booking.";
      } else if (over) {
        plan.whyThisDestination = plan.explanation = "Combined estimates exceed your budget. Review costs before choosing this plan.";
      }
      // Legacy numeric columns have no representation for unknown prices.
      delete plan.estimatedTotal;
      delete plan.budgetBreakdown;
      const itinerary = destination.itinerary?.map(day => ({ ...day, items: day.items.map(i => omit(i,"estimatedCost")) }));
      const accommodations = destination.accommodations?.map(stay => omit(stay,"pricePerNight"));
      delete plan.scores;
      delete plan.confidence;
      delete plan.nepalReadiness;
      const signals = { ...decisionSignals } as Partial<typeof decisionSignals>;
      delete signals.bestMonth;
      delete signals.weatherRisk;
      delete signals.crowdLevel;
      delete signals.airportTransferScore;
      delete signals.hiddenCostRisk;
      delete signals.hiddenCostWarnings;
      const route = savedNepalRoute(destination.destinationSlug, destination.name, destination.country, [
        trip.input.destinationCountry, trip.input.specificDestination, trip.input.details?.destinations?.[destination.rank - 1],
        ...routePlaces(destination.itinerary ?? []),
      ], trip.input);
      if (route) {
        const { trek } = route;
        plan.nepalWarnings = route.warnings;
        plan.whyThisDestination = plan.explanation = plan.nepalWarnings[0];
        signals.bestMonth = trek ? firstBestMonth(trek.bestSeasons, trip.input.season) : "Unconfirmed";
        signals.familyRealityLabel = signals.travelEaseLabel = "Unconfirmed";
        signals.familyRealitySummary = signals.stressFreeSummary = plan.explanation;
        signals.bestFor = ["Route research only"];
        signals.watchOutFor = ["Check altitude, difficulty, season and permit rules."];
        signals.betterIf = ["Confirm suitability with a qualified local guide."];
      }
      return { ...plan, itinerary, accommodations, decisionSignals: signals };
    }),
  };
}
