import type { TripInputData } from "@/types/trip";

export type Difficulty = "moderate" | "strenuous" | "extreme";
export type FitnessLevel = "average" | "good" | "excellent";

export interface Trek {
  id: string;
  name: string;
  region: string;
  durationDays: { min: number; max: number };
  difficulty: Difficulty;
  maxAltitudeM: number;
  costUSD: { min: number; max: number };
  bestSeasons: string[];
  fitnessRequired: FitnessLevel;
  permitRequired: string[];
  highlights: string[];
  acclimatizationDays: number;
  description: string;
}

export const NEPAL_TREKS: Trek[] = [
  {
    id: "ebc",
    name: "Everest Base Camp",
    region: "Khumbu",
    durationDays: { min: 12, max: 16 },
    difficulty: "strenuous",
    maxAltitudeM: 5364,
    costUSD: { min: 1200, max: 2200 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "good",
    permitRequired: ["Sagarmatha NP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Namche Bazaar Sherpa culture",
      "Tengboche Monastery",
      "Kala Patthar sunrise view",
      "Everest Base Camp 5364m",
      "Sherpa villages and yak pastures",
    ],
    acclimatizationDays: 3,
    description:
      "The world's most iconic trek — follow the footsteps of mountaineers to the base of Everest through Sherpa villages, Buddhist monasteries, and dramatic Himalayan scenery.",
  },
  {
    id: "annapurna-circuit",
    name: "Annapurna Circuit",
    region: "Annapurna",
    durationDays: { min: 10, max: 21 },
    difficulty: "strenuous",
    maxAltitudeM: 5416,
    costUSD: { min: 900, max: 1800 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "good",
    permitRequired: ["ACAP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Thorong La Pass 5416m",
      "Muktinath Temple",
      "Manang valley",
      "Diverse landscapes from jungle to desert",
      "Poon Hill sunrise",
    ],
    acclimatizationDays: 2,
    description:
      "A complete Himalayan experience — trekking through subtropical jungle, alpine meadows, and high-altitude desert around the Annapurna massif with the highest trekking pass in Nepal.",
  },
  {
    id: "langtang",
    name: "Langtang Valley",
    region: "Langtang",
    durationDays: { min: 7, max: 12 },
    difficulty: "moderate",
    maxAltitudeM: 4984,
    costUSD: { min: 600, max: 1200 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "average",
    permitRequired: ["Langtang NP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Kyanjin Gompa monastery",
      "Tserko Ri panoramic viewpoint",
      "Langtang village",
      "Yak cheese factory",
      "Close Himalayan views from Kathmandu",
    ],
    acclimatizationDays: 1,
    description:
      "Nepal's most accessible high-altitude trek — just 7 hours from Kathmandu, offering stunning Himalayan scenery, Tamang culture, and yak pastures without the crowds of EBC or Annapurna.",
  },
  {
    id: "upper-mustang",
    name: "Upper Mustang",
    region: "Mustang",
    durationDays: { min: 10, max: 14 },
    difficulty: "moderate",
    maxAltitudeM: 4200,
    costUSD: { min: 1800, max: 3000 },
    bestSeasons: ["spring", "summer"],
    fitnessRequired: "average",
    permitRequired: ["Restricted Area Permit ($500/10 days)", "ACAP Permit ($30)"],
    highlights: [
      "Lo Manthang walled city",
      "Tibetan culture and monasteries",
      "Unique desert landscape",
      "Ancient cave dwellings",
      "Tiji Festival (May)",
    ],
    acclimatizationDays: 1,
    description:
      "A restricted zone trekking through the ancient Kingdom of Lo — Tibetan plateau landscape, medieval monasteries, and a culture unchanged for centuries.",
  },
  {
    id: "pokhara-chitwan",
    name: "Pokhara + Chitwan Cultural",
    region: "Western Nepal",
    durationDays: { min: 5, max: 8 },
    difficulty: "moderate",
    maxAltitudeM: 1400,
    costUSD: { min: 500, max: 900 },
    bestSeasons: ["spring", "fall", "winter"],
    fitnessRequired: "average",
    permitRequired: ["Chitwan NP Entry ($20/day)"],
    highlights: [
      "Phewa Lake boat ride",
      "Sarangkot sunrise over Annapurna",
      "Jungle safari in Chitwan",
      "Rhino and elephant spotting",
      "Lakeside cafes and paragliding",
    ],
    acclimatizationDays: 0,
    description:
      "Perfect non-strenuous Nepal experience — lakeside mountain views in Pokhara combined with wildlife safari in Chitwan National Park.",
  },
];

export function recommendTrek(input: TripInputData): Trek {
  const { days, budget, season, travelerType } = input;

  const scored = NEPAL_TREKS.map((trek) => {
    let score = 0;

    // Duration fit
    if (days >= trek.durationDays.min && days <= trek.durationDays.max) score += 30;
    else if (Math.abs(days - trek.durationDays.min) <= 2) score += 15;

    // Budget fit
    if (budget >= trek.costUSD.min && budget <= trek.costUSD.max * 1.2) score += 25;
    else if (budget >= trek.costUSD.min * 0.8) score += 10;

    // Season fit
    if (trek.bestSeasons.includes(season)) score += 20;

    // Traveler type — families / couples prefer easier treks
    if (travelerType === "family" && trek.difficulty === "moderate") score += 15;
    if (travelerType === "solo" && trek.difficulty === "strenuous") score += 10;
    if (travelerType === "couple" && trek.difficulty !== "extreme") score += 10;
    if (travelerType === "friends" && trek.difficulty === "strenuous") score += 10;

    return { trek, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].trek;
}
