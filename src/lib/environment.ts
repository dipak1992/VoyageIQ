// Server configuration only. Never spread this object into props, responses or logs.
type Variables = Record<string, string | undefined>;
export type Environment = "local" | "staging" | "production";
export const products = ["PRO_MONTHLY", "PRO_YEARLY", "PER_TRIP", "FIRST_TRIP", "TRIP_PACK", "PREMIUM_TRIP"] as const;
const invalid = (field: string): never => { throw new Error("Invalid SnapTrip configuration (" + field + ")"); };
function parseURL(value: string, field: string) {
  try { return new URL(value); } catch { return invalid(field); }
}
export function environment(vars: Variables = process.env) {
  if (typeof window !== "undefined") invalid("server only");
  const name = vars.SNAPTRIP_ENV ?? "local";
  if (name !== "local" && name !== "staging" && name !== "production") return invalid("environment");
  const production = name === "production", local = name === "local", staging = name === "staging";
  if ((vars.VERCEL_ENV === "preview" && !staging) || (vars.VERCEL_ENV === "production" && !production) ||
      (vars.VERCEL && !vars.SNAPTRIP_ENV)) invalid("deployment target");
  const get = (key: string) => vars[(production ? "" : name.toUpperCase() + "_") + key] || "";
  const origin = get("APP_ORIGIN") || (local ? "http://localhost:3000" : "");
  const url = parseURL(origin, "origin");
  if (url.origin !== origin || (local ? !["127.0.0.1","localhost"].includes(url.hostname) || url.protocol !== "http:" :
      url.protocol !== "https:" || (production ? origin !== "https://www.snaptripai.com" :
        !!url.port || !/^snaptrip-staging(?:-[a-z0-9-]+)?\.vercel\.app$/.test(url.hostname)))) invalid("origin");
  if (!local && (vars.NEXT_PUBLIC_ST1D_LOCAL || (!production && vars.NEXT_PUBLIC_VAPID_PUBLIC_KEY))) invalid("browser integrations");
  const database = get("DATABASE_URL");
  if (database) {
    const db = parseURL(database, "database");
    if (!/^postgres(ql)?:$/.test(db.protocol) || !db.pathname.slice(1) || db.hash) invalid("database");
    if (local && (!["localhost","127.0.0.1","db.localhost"].includes(db.hostname) ||
        !["/app","/snaptrip_local"].includes(db.pathname) || db.search && db.search !== "?sslmode=disable")) invalid("local database");
    if (staging && vars.DATABASE_URL && parseURL(vars.DATABASE_URL, "production database").hostname.replace("-pooler.", ".") === db.hostname.replace("-pooler.", ".")) invalid("shared endpoint");
    if (staging && (db.port || db.hostname !== get("DB_HOST") || !/^[a-z0-9.-]+\.neon\.tech$/.test(db.hostname) ||
        db.pathname !== "/snaptrip_staging" || db.username !== "snaptrip_staging" ||
        db.search !== "?sslmode=require" || !db.password || database === vars.DATABASE_URL)) invalid("staging database");
    if (production && (db.pathname === "/snaptrip_staging" || db.hostname.endsWith("localhost"))) invalid("production database");
  }
  const secret = get("JWT_SECRET"), gate = get("ACCESS_PASSWORD");
  if (!production && secret && secret === vars.JWT_SECRET) invalid("shared session");
  const payment = get("STRIPE_SECRET_KEY"), webhook = get("STRIPE_WEBHOOK_SECRET");
  // A production-only catalog isolates verified live prices from legacy variables shared with previews.
  const liveCatalog = production && products.some(key => !!get("STRIPE_LIVE_PRICE_" + key));
  const pricePrefix = liveCatalog ? "STRIPE_LIVE_PRICE_" : "STRIPE_PRICE_";
  const prices = Object.fromEntries(products.map(key => [key, get(pricePrefix + key)])) as Record<typeof products[number],string>;
  const productIds = Object.fromEntries(products.map(key => [key, get("STRIPE_PRODUCT_" + key)]));
  // Optional offers without a live product and price remain unavailable to configured().
  const enabled = products.filter(key => !liveCatalog || ["PRO_MONTHLY","PRO_YEARLY","PER_TRIP"].includes(key) || prices[key] || productIds[key]);
  const mapped = enabled.map(key => prices[key]);
  if (payment || webhook || mapped.some(Boolean)) {
    if (enabled.some(key => !/^prod_[a-zA-Z0-9_]+$/.test(productIds[key])) || !payment.startsWith(production ? "sk_live_" : "sk_test_") || !webhook.startsWith("whsec_") ||
        new Set(mapped).size !== enabled.length || mapped.some(id => !/^price_[a-zA-Z0-9_]+$/.test(id)) ||
        (!production && webhook === vars.STRIPE_WEBHOOK_SECRET) ||
        local && payment !== "sk_test_synthetic") invalid("payment mode or catalog");
  }
  const clientId = get("GOOGLE_CLIENT_ID"), clientSecret = get("GOOGLE_CLIENT_SECRET");
  if (!!clientId !== !!clientSecret || !production && clientId && (clientId === vars.GOOGLE_CLIENT_ID ||
      clientSecret === vars.GOOGLE_CLIENT_SECRET || local && clientId !== "fixture")) invalid("OAuth");
  const mailKey = get("RESEND_API_KEY"), recipient = get("TEST_RECIPIENT");
  if (!production && mailKey && (local || mailKey === vars.RESEND_API_KEY || !/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(recipient) ||
      !get("FROM_EMAIL"))) invalid("test delivery");
  const ai = get("AI_MODE") || (local ? "fixture" : "off");
  const provider = get("OPENAI_API_KEY"), vision = get("GOOGLE_CLOUD_VISION_KEY");
  const synthetic = ai === "synthetic";
  if (synthetic && (production || payment || mailKey || clientId || provider || vision ||
      vars.NEXT_PUBLIC_ST1D_LOCAL || (staging && Object.keys(vars).some(k =>
        /^(DATABASE_URL|JWT_SECRET|STRIPE_|GOOGLE_|OPENAI_|RESEND_|CRON_SECRET|VAPID_|UNSPLASH_)/.test(k) && vars[k]))))
    invalid("synthetic isolation");
  if (!synthetic && ai !== "off" && ai !== (local ? "fixture" : staging ? "controlled" : "production")) invalid("AI mode");
  if (local && (provider || vision) || staging && (ai === "controlled"
      ? !provider || provider === vars.OPENAI_API_KEY || vision && vision === vars.GOOGLE_CLOUD_VISION_KEY
      : provider || vision)) invalid("AI credentials");
  function limit(key: string, fallback: number, max: number) {
    const value = Number(get(key) || fallback);
    if (!Number.isSafeInteger(value) || value < 1 || value > max) invalid(key);
    return value;
  }
  return { name: name as Environment, origin, database, secret, gate, production, local, staging,
    payment, webhook, prices, productIds, clientId, clientSecret, mailKey, recipient, sender: get("FROM_EMAIL"),
    cron: production ? get("CRON_SECRET") : "", storage: "none", analytics: local && vars.NEXT_PUBLIC_ST1D_LOCAL === "1" ? "local" : "off",
    ai, provider: ai === "fixture" ? "synthetic" : ai === "off" ? "" : provider, vision: ai === "off" ? "" : vision,
    aiURL: synthetic ? "http://127.0.0.1:1/v1" : local ? "http://127.0.0.1:3880/v1" : "https://api.openai.com/v1",
    model: get("OPENAI_MODEL") || "gpt-5.5", fastModel: get("OPENAI_FAST_MODEL") || "gpt-5.5",
    timeout: limit("AI_TIMEOUT_MS",40000,45000), requests: limit("AI_REQUESTS_PER_HOUR",staging && !synthetic ? 8 : 1000,100000),
    photos: limit("AI_PHOTOS_PER_HOUR",staging && !synthetic ? 2 : 500,100000), errorReporting: "sanitized-local-logs" };
}
export function requiredEnvironment(vars: Variables = process.env) {
  const env = environment(vars);
  if (!env.database || env.secret.trim().length < 32) invalid("database or signing key");
  if (env.staging && (!/^[A-Za-z0-9_-]{32,}$/.test(env.gate) || env.gate === env.secret)) invalid("preview protection");
  return env;
}
