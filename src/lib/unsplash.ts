const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

interface UnsplashPhoto {
  urls: { regular: string; small: string; thumb: string };
  user: { name: string; links: { html: string } };
  alt_description: string | null;
}

// Cache in memory to avoid repeated API calls
const imageCache = new Map<string, string>();

export async function getDestinationImage(
  cityName: string,
  country: string
): Promise<string | null> {
  const key = `${cityName}-${country}`.toLowerCase();
  if (imageCache.has(key)) return imageCache.get(key)!;

  if (!UNSPLASH_ACCESS_KEY) {
    // Fallback: use a deterministic Unsplash source URL (no API key needed)
    const query = encodeURIComponent(`${cityName} ${country} travel`);
    const url = `https://source.unsplash.com/800x600/?${query}`;
    imageCache.set(key, url);
    return url;
  }

  try {
    const query = encodeURIComponent(`${cityName} ${country} landmark`);
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${query}&per_page=1&orientation=landscape`,
      { headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` } }
    );

    if (!res.ok) return null;

    const data = await res.json();
    const photo: UnsplashPhoto | undefined = data.results?.[0];
    if (!photo) return null;

    const url = photo.urls.regular;
    imageCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

// Client-side: generate a deterministic image URL without API
export function getDestinationImageUrl(cityName: string, country: string): string {
  const query = encodeURIComponent(`${cityName} ${country} travel`);
  return `https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&q=80&fit=crop`;
}

// Better: curated fallback images by continent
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
