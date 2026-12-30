import { environment } from "../environment";
import type { Capabilities } from "./contracts";

// Independent kill switches cannot override the environment's provider boundary.
export function capabilities(): Capabilities {
  const env = environment();
  const provider = !!env.provider && env.ai !== "off" && env.ai !== "synthetic";
  const recognition = provider && process.env.SNAP_PHOTO !== "off";
  return {
    maya: provider && process.env.SNAP_MAYA !== "off",
    contextual: process.env.SNAP_CONTEXT !== "off",
    recognition,
    social: recognition && (env.production || (env.local && env.ai === "fixture")),
    generation:
      process.env.SNAP_GENERATE !== "off" && (provider || (env.ai === "synthetic" && !env.production)),
    today: process.env.SNAP_TODAY !== "off",
    fix: process.env.SNAP_FIX !== "off",
    routeEvidence: process.env.SNAP_ROUTES !== "off",
    liveInformation: false,
    persistentMedia: false,
  };
}
