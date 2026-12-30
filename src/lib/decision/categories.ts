export const categories = ["flights", "accommodation", "food", "transport", "intercity", "activities",
  "airport_transfer", "taxes", "visa_permits", "insurance", "emergency_buffer", "other", "guide"] as const;
export type Category = typeof categories[number];
export const labels: Record<Category, string> = {
  flights: "Flights", accommodation: "Lodging", food: "Food", transport: "Local transport",
  intercity: "Intercity travel", activities: "Activities", airport_transfer: "Airport transfers",
  taxes: "Taxes and fees", visa_permits: "Entry and permits", insurance: "Insurance",
  emergency_buffer: "Contingency", other: "Other costs", guide: "Guides and porters",
};
