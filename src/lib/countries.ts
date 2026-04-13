export interface Country {
  code: string;
  name: string;
  continent: string;
  emoji: string;
  popular?: boolean;
  imageUrl?: string;
}

export const countries: Country[] = [
  // Popular destinations
  { code: "JP", name: "Japan", continent: "Asia", emoji: "\uD83C\uDDEF\uD83C\uDDF5", popular: true, imageUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=80&auto=format&fit=crop" },
  { code: "FR", name: "France", continent: "Europe", emoji: "\uD83C\uDDEB\uD83C\uDDF7", popular: true, imageUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80&auto=format&fit=crop" },
  { code: "IT", name: "Italy", continent: "Europe", emoji: "\uD83C\uDDEE\uD83C\uDDF9", popular: true, imageUrl: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=600&q=80&auto=format&fit=crop" },
  { code: "TH", name: "Thailand", continent: "Asia", emoji: "\uD83C\uDDF9\uD83C\uDDED", popular: true, imageUrl: "https://images.unsplash.com/photo-1528181304800-259b08848526?w=600&q=80&auto=format&fit=crop" },
  { code: "ES", name: "Spain", continent: "Europe", emoji: "\uD83C\uDDEA\uD83C\uDDF8", popular: true, imageUrl: "https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=600&q=80&auto=format&fit=crop" },
  { code: "GR", name: "Greece", continent: "Europe", emoji: "\uD83C\uDDEC\uD83C\uDDF7", popular: true, imageUrl: "https://images.unsplash.com/photo-1533105079780-92b9be482077?w=600&q=80&auto=format&fit=crop" },
  { code: "MX", name: "Mexico", continent: "North America", emoji: "\uD83C\uDDF2\uD83C\uDDFD", popular: true, imageUrl: "https://images.unsplash.com/photo-1518638150340-f706e86654de?w=600&q=80&auto=format&fit=crop" },
  { code: "PT", name: "Portugal", continent: "Europe", emoji: "\uD83C\uDDF5\uD83C\uDDF9", popular: true, imageUrl: "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=600&q=80&auto=format&fit=crop" },
  { code: "TR", name: "Turkey", continent: "Asia", emoji: "\uD83C\uDDF9\uD83C\uDDF7", popular: true, imageUrl: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=600&q=80&auto=format&fit=crop" },
  { code: "ID", name: "Indonesia", continent: "Asia", emoji: "\uD83C\uDDEE\uD83C\uDDE9", popular: true, imageUrl: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&q=80&auto=format&fit=crop" },
  { code: "US", name: "United States", continent: "North America", emoji: "\uD83C\uDDFA\uD83C\uDDF8", popular: true, imageUrl: "https://images.unsplash.com/photo-1501466044931-62695aada8e9?w=600&q=80&auto=format&fit=crop" },
  { code: "AU", name: "Australia", continent: "Oceania", emoji: "\uD83C\uDDE6\uD83C\uDDFA", popular: true, imageUrl: "https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?w=600&q=80&auto=format&fit=crop" },

  // Europe
  { code: "GB", name: "United Kingdom", continent: "Europe", emoji: "\uD83C\uDDEC\uD83C\uDDE7" },
  { code: "DE", name: "Germany", continent: "Europe", emoji: "\uD83C\uDDE9\uD83C\uDDEA" },
  { code: "NL", name: "Netherlands", continent: "Europe", emoji: "\uD83C\uDDF3\uD83C\uDDF1" },
  { code: "CH", name: "Switzerland", continent: "Europe", emoji: "\uD83C\uDDE8\uD83C\uDDED" },
  { code: "AT", name: "Austria", continent: "Europe", emoji: "\uD83C\uDDE6\uD83C\uDDF9" },
  { code: "CZ", name: "Czech Republic", continent: "Europe", emoji: "\uD83C\uDDE8\uD83C\uDDFF" },
  { code: "HR", name: "Croatia", continent: "Europe", emoji: "\uD83C\uDDED\uD83C\uDDF7" },
  { code: "IE", name: "Ireland", continent: "Europe", emoji: "\uD83C\uDDEE\uD83C\uDDEA" },
  { code: "SE", name: "Sweden", continent: "Europe", emoji: "\uD83C\uDDF8\uD83C\uDDEA" },
  { code: "NO", name: "Norway", continent: "Europe", emoji: "\uD83C\uDDF3\uD83C\uDDF4" },
  { code: "DK", name: "Denmark", continent: "Europe", emoji: "\uD83C\uDDE9\uD83C\uDDF0" },
  { code: "PL", name: "Poland", continent: "Europe", emoji: "\uD83C\uDDF5\uD83C\uDDF1" },
  { code: "HU", name: "Hungary", continent: "Europe", emoji: "\uD83C\uDDED\uD83C\uDDFA" },
  { code: "IS", name: "Iceland", continent: "Europe", emoji: "\uD83C\uDDEE\uD83C\uDDF8" },
  { code: "FI", name: "Finland", continent: "Europe", emoji: "\uD83C\uDDEB\uD83C\uDDEE" },
  { code: "RO", name: "Romania", continent: "Europe", emoji: "\uD83C\uDDF7\uD83C\uDDF4" },
  { code: "BG", name: "Bulgaria", continent: "Europe", emoji: "\uD83C\uDDE7\uD83C\uDDEC" },
  { code: "ME", name: "Montenegro", continent: "Europe", emoji: "\uD83C\uDDF2\uD83C\uDDEA" },

  // Asia
  { code: "KR", name: "South Korea", continent: "Asia", emoji: "\uD83C\uDDF0\uD83C\uDDF7" },
  { code: "VN", name: "Vietnam", continent: "Asia", emoji: "\uD83C\uDDFB\uD83C\uDDF3" },
  { code: "IN", name: "India", continent: "Asia", emoji: "\uD83C\uDDEE\uD83C\uDDF3" },
  { code: "SG", name: "Singapore", continent: "Asia", emoji: "\uD83C\uDDF8\uD83C\uDDEC" },
  { code: "MY", name: "Malaysia", continent: "Asia", emoji: "\uD83C\uDDF2\uD83C\uDDFE" },
  { code: "PH", name: "Philippines", continent: "Asia", emoji: "\uD83C\uDDF5\uD83C\uDDED" },
  { code: "LK", name: "Sri Lanka", continent: "Asia", emoji: "\uD83C\uDDF1\uD83C\uDDF0" },
  { code: "NP", name: "Nepal", continent: "Asia", emoji: "\uD83C\uDDF3\uD83C\uDDF5" },
  { code: "KH", name: "Cambodia", continent: "Asia", emoji: "\uD83C\uDDF0\uD83C\uDDED" },
  { code: "MM", name: "Myanmar", continent: "Asia", emoji: "\uD83C\uDDF2\uD83C\uDDF2" },
  { code: "CN", name: "China", continent: "Asia", emoji: "\uD83C\uDDE8\uD83C\uDDF3" },
  { code: "TW", name: "Taiwan", continent: "Asia", emoji: "\uD83C\uDDF9\uD83C\uDDFC" },

  // Americas
  { code: "CA", name: "Canada", continent: "North America", emoji: "\uD83C\uDDE8\uD83C\uDDE6" },
  { code: "BR", name: "Brazil", continent: "South America", emoji: "\uD83C\uDDE7\uD83C\uDDF7" },
  { code: "AR", name: "Argentina", continent: "South America", emoji: "\uD83C\uDDE6\uD83C\uDDF7" },
  { code: "CO", name: "Colombia", continent: "South America", emoji: "\uD83C\uDDE8\uD83C\uDDF4" },
  { code: "PE", name: "Peru", continent: "South America", emoji: "\uD83C\uDDF5\uD83C\uDDEA" },
  { code: "CL", name: "Chile", continent: "South America", emoji: "\uD83C\uDDE8\uD83C\uDDF1" },
  { code: "CR", name: "Costa Rica", continent: "North America", emoji: "\uD83C\uDDE8\uD83C\uDDF7" },
  { code: "CU", name: "Cuba", continent: "North America", emoji: "\uD83C\uDDE8\uD83C\uDDFA" },
  { code: "EC", name: "Ecuador", continent: "South America", emoji: "\uD83C\uDDEA\uD83C\uDDE8" },

  // Africa
  { code: "MA", name: "Morocco", continent: "Africa", emoji: "\uD83C\uDDF2\uD83C\uDDE6" },
  { code: "ZA", name: "South Africa", continent: "Africa", emoji: "\uD83C\uDDFF\uD83C\uDDE6" },
  { code: "EG", name: "Egypt", continent: "Africa", emoji: "\uD83C\uDDEA\uD83C\uDDEC" },
  { code: "KE", name: "Kenya", continent: "Africa", emoji: "\uD83C\uDDF0\uD83C\uDDEA" },
  { code: "TZ", name: "Tanzania", continent: "Africa", emoji: "\uD83C\uDDF9\uD83C\uDDFF" },
  { code: "ET", name: "Ethiopia", continent: "Africa", emoji: "\uD83C\uDDEA\uD83C\uDDF9" },

  // Middle East
  { code: "AE", name: "United Arab Emirates", continent: "Asia", emoji: "\uD83C\uDDE6\uD83C\uDDEA" },
  { code: "JO", name: "Jordan", continent: "Asia", emoji: "\uD83C\uDDEF\uD83C\uDDF4" },
  { code: "IL", name: "Israel", continent: "Asia", emoji: "\uD83C\uDDEE\uD83C\uDDF1" },
  { code: "OM", name: "Oman", continent: "Asia", emoji: "\uD83C\uDDF4\uD83C\uDDF2" },

  // Oceania
  { code: "NZ", name: "New Zealand", continent: "Oceania", emoji: "\uD83C\uDDF3\uD83C\uDDFF" },
  { code: "FJ", name: "Fiji", continent: "Oceania", emoji: "\uD83C\uDDEB\uD83C\uDDEF" },
];

export function getCountryByCode(code: string): Country | undefined {
  return countries.find((c) => c.code === code);
}

export function getCountryByCodeOrName(input: string): Country | undefined {
  const upper = input.toUpperCase();
  const byCode = countries.find((c) => c.code === upper);
  if (byCode) return byCode;
  const lower = input.toLowerCase();
  return countries.find((c) => c.name.toLowerCase() === lower);
}

export function getPopularCountries(): Country[] {
  return countries.filter((c) => c.popular);
}

export function searchCountries(query: string): Country[] {
  const q = query.toLowerCase();
  return countries.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.continent.toLowerCase().includes(q) ||
      c.code.toLowerCase() === q
  );
}

export function getCountriesByContinent(): Record<string, Country[]> {
  const grouped: Record<string, Country[]> = {};
  for (const c of countries) {
    if (!grouped[c.continent]) grouped[c.continent] = [];
    grouped[c.continent].push(c);
  }
  return grouped;
}
