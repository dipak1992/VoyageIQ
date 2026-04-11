import type { TripInputData } from "@/types/trip";
import type { Trek } from "./treks";

export interface SafetyWarning {
  level: "info" | "caution" | "warning" | "critical";
  category: "altitude" | "weather" | "fitness" | "permits" | "health";
  message: string;
}

export function generateSafetyWarnings(
  input: TripInputData,
  trek: Trek
): SafetyWarning[] {
  const warnings: SafetyWarning[] = [];

  // ── Altitude warnings ────────────────────────────────────
  if (trek.maxAltitudeM > 5000) {
    warnings.push({
      level: "critical",
      category: "altitude",
      message: `This trek reaches ${trek.maxAltitudeM.toLocaleString()}m. Acute Mountain Sickness (AMS) is a serious risk. Ascend slowly, include ${trek.acclimatizationDays} acclimatization day(s), carry Diamox, and descend immediately if symptoms worsen.`,
    });
  } else if (trek.maxAltitudeM > 3500) {
    warnings.push({
      level: "warning",
      category: "altitude",
      message: `Trek reaches ${trek.maxAltitudeM.toLocaleString()}m. Mild altitude sickness possible. Follow "climb high, sleep low" principle. Stay hydrated and avoid alcohol above 3000m.`,
    });
  } else if (trek.maxAltitudeM > 2000) {
    warnings.push({
      level: "info",
      category: "altitude",
      message: `Moderate elevation up to ${trek.maxAltitudeM.toLocaleString()}m. Most healthy adults adapt fine. Stay well-hydrated and pace yourself.`,
    });
  }

  // ── Weather warnings ──────────────────────────────────────
  if (!trek.bestSeasons.includes(input.season)) {
    if (input.season === "summer") {
      warnings.push({
        level: "warning",
        category: "weather",
        message: "Monsoon season (June–August): heavy rain, leeches on trails, frequent flight cancellations to mountain airstrips. Most trekking trails are slippery and landslide risk increases.",
      });
    } else if (input.season === "winter") {
      warnings.push({
        level: "caution",
        category: "weather",
        message: "Winter trekking (Dec–Feb): high passes may be snow-blocked. Temperatures drop to -20°C at altitude. Bring proper cold-weather gear and check pass conditions.",
      });
    }
  }

  if (trek.id === "ebc" && (input.season === "spring" || input.season === "fall")) {
    warnings.push({
      level: "info",
      category: "weather",
      message: "Ideal season for EBC. Spring (Mar–May) has rhododendron blooms; fall (Sep–Nov) has clearest mountain views. Book teahouses and Lukla flights well in advance.",
    });
  }

  // ── Fitness warnings ──────────────────────────────────────
  if (trek.difficulty === "strenuous") {
    warnings.push({
      level: "caution",
      category: "fitness",
      message: `${trek.name} is a strenuous trek. Prepare with 6–8 weeks of cardio training including hill walks with a loaded pack. Poor fitness is the #1 reason treks are cut short.`,
    });
  }

  if (input.travelerType === "family" && trek.maxAltitudeM > 4000) {
    warnings.push({
      level: "warning",
      category: "fitness",
      message: "High-altitude treks are not recommended for children under 10. Consider Langtang or Pokhara-based treks which are more family-appropriate.",
    });
  }

  // ── Health ────────────────────────────────────────────────
  if (trek.maxAltitudeM > 3000) {
    warnings.push({
      level: "info",
      category: "health",
      message: "Consult a doctor about Acetazolamide (Diamox) before your trip. Get vaccinations: Hepatitis A/B, Typhoid, Rabies (optional). Travel insurance with helicopter evacuation coverage is essential.",
    });
  }

  // ── Permits ───────────────────────────────────────────────
  if (trek.permitRequired.length > 0) {
    warnings.push({
      level: "info",
      category: "permits",
      message: `Required permits: ${trek.permitRequired.join(", ")}. Obtain TIMS and national park permits in Kathmandu (Nepal Tourism Board office) or Pokhara before starting your trek.`,
    });
  }

  if (trek.id === "upper-mustang") {
    warnings.push({
      level: "caution",
      category: "permits",
      message: "Upper Mustang is a restricted area requiring a special permit ($500 per 10 days). Must be booked through a registered Nepal trekking agency — independent trekking is not permitted.",
    });
  }

  return warnings;
}
