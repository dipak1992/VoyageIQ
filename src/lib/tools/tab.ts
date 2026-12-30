import { drafts, sessionEvent } from "../browser-privacy";
import type { Fields } from "./inputs";
import type { Tool } from "./paths";

const prefix = "snaptrip_tool_";
const lifetime = 30 * 60 * 1000;
type Entry = { at: number; epoch: string | null; data: Fields };
type Slot = Tool | "planner" | "guide" | "check";
export async function scope(id?: string) {
  if (!id) return "guest";
  // Scope the lookup to the verified account. This value never establishes a session.
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("snaptrip-tool:" + id));
  return Array.from(new Uint8Array(bytes)).join("-");
}
function epoch() {
  try {
    return localStorage.getItem(sessionEvent);
  } catch {
    return null;
  }
}
export function write(slot: Slot, owner: string, data?: Fields) {
  const key = prefix + owner + "_" + slot;
  const raw = JSON.stringify({ at: Date.now(), epoch: epoch(), data });
  if (data) drafts.set(key, raw);
  else drafts.delete(key);
  try {
    if (data) sessionStorage.setItem(key, raw);
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    // Never fall back to stale data when a storage write failed.
    try { sessionStorage.removeItem(key); } catch { /* Blocked */ }
    return false;
  }
}
export function read(slot: Slot, owner: string) {
  const key = prefix + owner + "_" + slot;
  let raw = drafts.get(key);
  try {
    raw ??= sessionStorage.getItem(key) ?? undefined;
  } catch {}
  if (!raw) return;
  try {
    const entry: Entry = JSON.parse(raw);
    const age = Date.now() - entry.at;
    if (
      age >= 0 &&
      age < lifetime &&
      entry.epoch === epoch() &&
      entry.data &&
      Object.values(entry.data).every((x) => typeof x === "string")
    )
      return entry.data;
  } catch {}
  write(slot, owner);
}
export function clearTools() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
  } catch {}
}
