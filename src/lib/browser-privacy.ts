// Keep working drafts in this tab's memory. Never restore identity from browser storage.
export const drafts = new Map<string, string>();
export const sessionEvent = "snaptrip_session_change";

// Only a random retry token crosses a refresh. No identity, inputs or result.
const retryKey = "snaptrip_pending_generation";
export function generationAttempt(reuse: boolean) {
  const fresh = crypto.randomUUID();
  try {
    const id = (reuse && sessionStorage.getItem(retryKey)) || fresh;
    sessionStorage.setItem(retryKey, id);
    return id;
  } catch { return fresh; }
}
export function finishGeneration(id: string) {
  try {
    if (sessionStorage.getItem(retryKey) === id) sessionStorage.removeItem(retryKey);
  } catch { /* A blocked storage API leaves only the in-memory retry. */ }
}

export function clearTravelerData() {
  drafts.clear();
  const project = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const analyticsKey = project && `ph_${project}_posthog`;
  if (analyticsKey && typeof document !== "undefined") {
    try {
      const domains = ["", `; Domain=${location.hostname}`];
      if (location.hostname.endsWith(".snaptripai.com")) domains.push("; Domain=snaptripai.com");
      for (const domain of domains) document.cookie = `${analyticsKey}=; Max-Age=0; Path=/${domain}`;
    } catch { /* Cookies may be blocked. */ }
  }
  for (const kind of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = window[kind];
      for (const key of Object.keys(storage)) {
        if (key === retryKey || key === analyticsKey || /^(snaptrip_(user|preferences|plan|bucket_list)|snapTrip(Handoff|Prefill))$|^share_prompt_/.test(key)) {
          storage.removeItem(key);
        }
      }
    } catch { /* Some browsers deny storage. */ }
  }
  if ("caches" in window) {
    void caches.keys().then(keys => Promise.all(
      keys.filter(k => /^snaptrip-v\d+$/.test(k)).map(k => caches.delete(k))
    )).catch(() => {});
  }
}

export function announceSessionChange(channel: BroadcastChannel | null) {
  try { localStorage.setItem(sessionEvent, crypto.randomUUID()); } catch { /* blocked storage */ }
  channel?.postMessage("refresh");
}
