const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

// Cache in memory to avoid repeated API calls
const imageCache = new Map<string, string>();

/**
 * Server-side: fetch a real destination image from Unsplash API.
 * Falls back to curated images if no API key or no results.
 */
export async function getDestinationImage(
  cityName: string,
  country: string
): Promise<string> {
  const key = `${cityName}-${country}`.toLowerCase();
  if (imageCache.has(key)) return imageCache.get(key)!;

  // Check curated first — faster and more reliable
  const curated = getCuratedImage(cityName, country);
  if (curated) {
    imageCache.set(key, curated);
    return curated;
  }

  // Try Unsplash API if key available
  if (UNSPLASH_ACCESS_KEY) {
    try {
      const query = encodeURIComponent(`${cityName} ${country} landmark`);
      const res = await fetch(
        `https://api.unsplash.com/search/photos?query=${query}&per_page=1&orientation=landscape`,
        {
          headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` },
          next: { revalidate: 86400 }, // Cache for 24h
        }
      );

      if (res.ok) {
        const data = await res.json();
        const photo = data.results?.[0];
        if (photo?.urls?.regular) {
          const url = photo.urls.regular;
          imageCache.set(key, url);
          return url;
        }
      }
    } catch {
      // Fall through to continent fallback
    }
  }

  // Final fallback: continent-based
  const fallback = getContinentImage(country);
  imageCache.set(key, fallback);
  return fallback;
}

/**
 * Enrich an array of destinations with real images (server-side).
 * Call this after AI generation.
 */
export async function enrichDestinationsWithImages<
  T extends { name: string; country: string; imageUrl?: string | null }
>(destinations: T[]): Promise<T[]> {
  const results = await Promise.allSettled(
    destinations.map(async (dest) => {
      const imageUrl = await getDestinationImage(dest.name, dest.country);
      return { ...dest, imageUrl };
    })
  );

  return results.map((r, i) =>
    r.status === "fulfilled" ? r.value : destinations[i]
  );
}

// ── Curated landmark images (Unsplash photo IDs — reliable, no API needed) ──

const curatedImages: Record<string, string> = {
  // Asia
  tokyo: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80&fit=crop",
  kyoto: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&q=80&fit=crop",
  osaka: "https://images.unsplash.com/photo-1590559899731-a382cb57f8e3?w=800&q=80&fit=crop",
  bangkok: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=800&q=80&fit=crop",
  singapore: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=800&q=80&fit=crop",
  bali: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=800&q=80&fit=crop",
  hanoi: "https://images.unsplash.com/photo-1509030450996-dd1a26dda07a?w=800&q=80&fit=crop",
  seoul: "https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=800&q=80&fit=crop",
  beijing: "https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&q=80&fit=crop",
  shanghai: "https://images.unsplash.com/photo-1474181487882-5abf3f0ba6c2?w=800&q=80&fit=crop",
  "hong kong": "https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80&fit=crop",
  mumbai: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?w=800&q=80&fit=crop",
  delhi: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=800&q=80&fit=crop",
  kathmandu: "https://images.unsplash.com/photo-1558799401-1dcba79834c2?w=800&q=80&fit=crop",
  "kuala lumpur": "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?w=800&q=80&fit=crop",
  dubai: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&q=80&fit=crop",

  // Europe
  paris: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&q=80&fit=crop",
  london: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&q=80&fit=crop",
  rome: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&q=80&fit=crop",
  barcelona: "https://images.unsplash.com/photo-1583422409516-2895a77efded?w=800&q=80&fit=crop",
  amsterdam: "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=800&q=80&fit=crop",
  prague: "https://images.unsplash.com/photo-1519677100203-a0e668c92439?w=800&q=80&fit=crop",
  vienna: "https://images.unsplash.com/photo-1516550893923-42d28e5677af?w=800&q=80&fit=crop",
  berlin: "https://images.unsplash.com/photo-1560969184-10fe8719e047?w=800&q=80&fit=crop",
  lisbon: "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=800&q=80&fit=crop",
  venice: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=800&q=80&fit=crop",
  florence: "https://images.unsplash.com/photo-1543429776-2782f8f8c585?w=800&q=80&fit=crop",
  istanbul: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=800&q=80&fit=crop",
  athens: "https://images.unsplash.com/photo-1555993539-1732b0258235?w=800&q=80&fit=crop",
  zurich: "https://images.unsplash.com/photo-1515488764276-beab7607c1e6?w=800&q=80&fit=crop",
  copenhagen: "https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?w=800&q=80&fit=crop",
  budapest: "https://images.unsplash.com/photo-1549923746-c502d488b3ea?w=800&q=80&fit=crop",
  dubrovnik: "https://images.unsplash.com/photo-1555990793-da11153b2473?w=800&q=80&fit=crop",
  santorini: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=800&q=80&fit=crop",
  edinburgh: "https://images.unsplash.com/photo-1506377585622-bedcbb027afc?w=800&q=80&fit=crop",
  munich: "https://images.unsplash.com/photo-1595867818082-083862f3d630?w=800&q=80&fit=crop",
  madrid: "https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=800&q=80&fit=crop",

  // Americas
  "new york": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80&fit=crop",
  "san francisco": "https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800&q=80&fit=crop",
  "los angeles": "https://images.unsplash.com/photo-1534190760961-74e8c1c5c3da?w=800&q=80&fit=crop",
  "rio de janeiro": "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=800&q=80&fit=crop",
  "buenos aires": "https://images.unsplash.com/photo-1589909202802-8f4aadce1849?w=800&q=80&fit=crop",
  "mexico city": "https://images.unsplash.com/photo-1585464231875-d9ef1f5ad396?w=800&q=80&fit=crop",
  cusco: "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=800&q=80&fit=crop",
  havana: "https://images.unsplash.com/photo-1500759285222-a95626b934cb?w=800&q=80&fit=crop",
  miami: "https://images.unsplash.com/photo-1535498730771-e735b998cd64?w=800&q=80&fit=crop",
  "machu picchu": "https://images.unsplash.com/photo-1587595431973-160d0d94add1?w=800&q=80&fit=crop",
  cancun: "https://images.unsplash.com/photo-1510097467424-192d713fd8b2?w=800&q=80&fit=crop",

  // Africa & Oceania
  cairo: "https://images.unsplash.com/photo-1572252009286-268acec5ca0a?w=800&q=80&fit=crop",
  marrakech: "https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=800&q=80&fit=crop",
  "cape town": "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?w=800&q=80&fit=crop",
  nairobi: "https://images.unsplash.com/photo-1611348524140-53c9a25263d6?w=800&q=80&fit=crop",
  sydney: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=800&q=80&fit=crop",
  melbourne: "https://images.unsplash.com/photo-1514395462725-fb4566210144?w=800&q=80&fit=crop",
  auckland: "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?w=800&q=80&fit=crop",
  queenstown: "https://images.unsplash.com/photo-1589871973318-9ca1258faa93?w=800&q=80&fit=crop",
};

function getCuratedImage(cityName: string, _country: string): string | null {
  const key = cityName.toLowerCase().trim();
  return curatedImages[key] ?? null;
}

// Continent-based fallback images
const continentImages: Record<string, string> = {
  Europe: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800&q=80&fit=crop",
  Asia: "https://images.unsplash.com/photo-1480796927426-f609979314bd?w=800&q=80&fit=crop",
  "North America": "https://images.unsplash.com/photo-1485738422979-f5c462d49f04?w=800&q=80&fit=crop",
  "South America": "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=800&q=80&fit=crop",
  Africa: "https://images.unsplash.com/photo-1523805009345-7448845a9e53?w=800&q=80&fit=crop",
  Oceania: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=800&q=80&fit=crop",
  "Middle East": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&q=80&fit=crop",
};

export function getContinentImage(continent: string): string {
  return continentImages[continent] || continentImages.Europe;
}
