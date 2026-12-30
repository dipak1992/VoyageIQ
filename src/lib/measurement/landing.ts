import type {Observation} from "./contract";
import paths from "./public.json";

export function landing(path: string) {
  if (paths.includes(path) || path === "/snap-trip") return path;
  if (/^\/plan\/[^/?#]+$/.test(path)) return "/plan/[country]";
}

export function segment(path: string) {
  if (path === "/") return "home";
  if (path === "/nepal" || path.includes("nepal")) return "nepal";
  if (path === "/destinations/jp" || path.includes("japan") || path.includes("tokyo")) return "japan";
  if (path.startsWith("/blog/")) return "articles";
  if (path.startsWith("/destinations/")) return "destinations";
  if (path === "/snap-trip") return "photo";
  if (path === "/plan/[country]") return "planner";
  return "other";
}

export function referrer(value: string, origin: string): Observation["channel"] {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return "unknown";
    if (url.origin === origin) return "internal";
    return /(^|\.)(google\.(com|co\.uk|co\.jp|com\.au|ca|de|fr|co\.in)|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(
      url.hostname,
    )
      ? "search"
      : "external";
  } catch {
    return "unknown";
  }
}
