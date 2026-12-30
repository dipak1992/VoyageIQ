import { environment } from "../environment";

type Kind = "text" | "image" | "vision";
const counters = new Map<Kind | "all", { count: number; reset: number }>();
export function reserveRequest(kind: Kind) {
  const env = environment();
  const now = Date.now();
  for (const key of ["all", kind] as const) {
    const limit = key === "image" || key === "vision" ? env.photos : env.requests;
    const entry = counters.get(key);
    if (!entry || entry.reset <= now) counters.set(key, { count: 1, reset: now + 3600000 });
    else if (entry.count >= limit) throw Error("Provider request limit reached");
    else entry.count++;
  }
}

// Only identical operations for the same account may share in-flight provider work.
// Committed idempotence is enforced separately inside the database transaction.
const active = new Map<string, Promise<unknown>>();
export async function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  const running = active.get(key);
  if (running) return running as Promise<T>;
  const task = run();
  active.set(key, task);
  try { return await task; } finally { active.delete(key); }
}
