// Outbound requests are built from an allow list. This is a second check that nothing private slipped in.
const keys = /(^|_)(name|first_?name|last_?name|email|phone|passport|card|cvv|iban|token|secret|password|cookie|booking_?(ref|reference|id)|confirmation|address|notes?|medical|diagnosis|dietary|user_?id|account)($|_)/i;
const values: [string, RegExp][] = [["email", /[^\s@]+@[^\s@]+\.[a-z]{2,}/i], ["card number", /\b(?:\d[ -]?){13,19}\b/], ["phone number", /((^|\s)\+\d[\d ()-]{7,}\d|(^|[^\d])\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b)/], ["reference", /\b(pnr|passport|(booking|confirmation|reservation) (ref|reference|code|number|no))\b/i], ["credential", /\b(sk|pk|ghp|xox[bp])[-_][A-Za-z0-9_-]{8,}/]];
/** Paths that look private. Values are never returned, so the result is safe to log. */
export function privateFields(payload: unknown, path = "", inside: unknown[] = []): string[] {
  if (typeof payload === "string") return values.filter(([, test]) => test.test(payload)).map(([what]) => `${path || "value"}: ${what}`);
  if (!payload || typeof payload !== "object" || inside.includes(payload)) return [];
  return Object.entries(payload).flatMap(([key, value]) => {
    const at = path ? path + "." + key : key, snake = key.replace(/([a-z])([A-Z])/g, "$1_$2");
    return [...(keys.test(snake) ? [`${at}: field`] : []), ...privateFields(value, at, [...inside, payload])];
  });
}
