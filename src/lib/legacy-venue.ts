// Pre-ST-1A rows lack provenance. Suppress known templates without deleting stored plans.
export function legacyVenue(name: string, city: string) {
  const template = name.replace(city, "#");
  return [
    "Boutique Hotel #", "Budget Stay #", "# Luxury Suites", "Local Kitchen #",
    "Morning Café #", "Street Food Market", "Fine Dining #",
    "# Family Suites", "# Budget Family Inn", "Cozy # Apartment", "# Resort & Spa",
    "Hotel Central #", "# Backpacker's Haven", "Stylish # Loft", "# Boutique Hotel", "# Luxury Stay",
    "The Family Table #", "Sunny Side Café", "Little Chef's Kitchen", "Piazza Gelato & More",
    "# Food Court", "Garden Bistro", "# Street Food Market", "Café #", "The Local Kitchen",
    "Rooftop Bites", "Market Fresh Lunch", "Chef's Table #", "Morning Ritual Café", "Noodle House #",
  ].includes(template);
}
