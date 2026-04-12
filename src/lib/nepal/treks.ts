import type { TripInputData } from "@/types/trip";

export type Difficulty = "moderate" | "strenuous" | "extreme";
export type FitnessLevel = "average" | "good" | "excellent";

export interface TrekEquipment {
  clothing: string[];
  gear: string[];
  essentials: string[];
  optional: string[];
}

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
  equipment: TrekEquipment;
}

// ─── Equipment presets ───────────────────────────────────────
const BASE_CLOTHING: string[] = [
  "Moisture-wicking base layers",
  "Fleece mid-layer jacket",
  "Waterproof shell jacket",
  "Trekking trousers (zip-off)",
  "Thermal underwear",
  "Warm hat & sun hat",
  "Gloves (liner + insulated)",
  "Wool/synthetic hiking socks (4+ pairs)",
  "Gaiters",
];

const BASE_GEAR: string[] = [
  "60–70L trekking backpack",
  "Sleeping bag (-10C rated)",
  "Trekking poles (collapsible)",
  "Headlamp + spare batteries",
  "Water bottles (2× 1L)",
  "Waterproof stuff sacks",
];

const BASE_ESSENTIALS: string[] = [
  "Passport + permit photocopies",
  "First aid kit",
  "Diamox (altitude sickness prevention)",
  "Sunscreen SPF50+ & lip balm",
  "Water purification tablets",
  "Snacks (energy bars, trail mix)",
  "Cash in NPR (ATMs unreliable on trail)",
];

const BASE_OPTIONAL: string[] = [
  "Kindle / book",
  "Playing cards",
  "Binoculars",
  "Journal & pen",
  "Portable charger (10000mAh+)",
];

function highAltEquipment(): TrekEquipment {
  return {
    clothing: [...BASE_CLOTHING, "Down jacket (-20C)", "Balaclava / neck gaiter", "Insulated trekking boots"],
    gear: [...BASE_GEAR, "Crampons / microspikes", "UV-protection sunglasses (Cat 4)"],
    essentials: [...BASE_ESSENTIALS, "Oxygen saturation monitor (pulse oximeter)", "Emergency whistle"],
    optional: [...BASE_OPTIONAL, "Camera with extra batteries (cold drains fast)", "Satellite communicator (InReach)"],
  };
}

function moderateEquipment(): TrekEquipment {
  return {
    clothing: [...BASE_CLOTHING, "Light down jacket", "Comfortable trekking boots (broken in)"],
    gear: [...BASE_GEAR],
    essentials: [...BASE_ESSENTIALS],
    optional: [...BASE_OPTIONAL, "Camera", "Lightweight tripod"],
  };
}

function extremeEquipment(): TrekEquipment {
  return {
    clothing: [...BASE_CLOTHING, "Expedition down jacket (-30C)", "Balaclava / neck gaiter", "Double insulated mountaineering boots", "Snow pants"],
    gear: [...BASE_GEAR, "Crampons / microspikes", "Ice axe (if snow season)", "UV-protection glacier glasses (Cat 4)", "4-season tent (if camping sections)"],
    essentials: [...BASE_ESSENTIALS, "Oxygen saturation monitor (pulse oximeter)", "Emergency whistle", "Satellite communicator (InReach)", "Detailed topographic map"],
    optional: [...BASE_OPTIONAL, "Camera with extra batteries", "Solar panel charger", "Trekking umbrella"],
  };
}

function lowAltEquipment(): TrekEquipment {
  return {
    clothing: ["Light breathable shirts", "Trekking trousers or shorts", "Rain jacket", "Comfortable walking shoes", "Sandals for evenings", "Sun hat", "Light fleece for evenings"],
    gear: ["30–40L daypack", "Water bottles (2× 1L)", "Headlamp"],
    essentials: ["Sunscreen SPF50+", "Insect repellent (DEET)", "First aid kit", "Cash in NPR", "Passport copies"],
    optional: ["Binoculars (for wildlife)", "Camera", "Portable charger", "Book / Kindle"],
  };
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
    equipment: highAltEquipment(),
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
    equipment: highAltEquipment(),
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
    equipment: moderateEquipment(),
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
    equipment: moderateEquipment(),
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
    equipment: lowAltEquipment(),
  },

  // ─── 10 NEW TREKS ─────────────────────────────────────────

  {
    id: "manaslu",
    name: "Manaslu Circuit",
    region: "Manaslu",
    durationDays: { min: 14, max: 18 },
    difficulty: "strenuous",
    maxAltitudeM: 5106,
    costUSD: { min: 1400, max: 2500 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "good",
    permitRequired: ["Restricted Area Permit ($100/week)", "Manaslu Conservation Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Larkya La Pass 5106m",
      "Birendra Lake glacial lake",
      "Samagaun village Tibetan culture",
      "Manaslu BC views (8163m)",
      "Remote teahouse experience",
    ],
    acclimatizationDays: 2,
    description:
      "A complete Himalayan circuit around the world's 8th highest peak — less crowded than Annapurna, equally stunning, with authentic Tibetan culture and the dramatic Larkya La Pass.",
    equipment: highAltEquipment(),
  },
  {
    id: "abc",
    name: "Annapurna Base Camp",
    region: "Annapurna",
    durationDays: { min: 7, max: 12 },
    difficulty: "moderate",
    maxAltitudeM: 4130,
    costUSD: { min: 600, max: 1200 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "average",
    permitRequired: ["ACAP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Annapurna Base Camp amphitheatre",
      "Machapuchare (Fishtail) sunrise",
      "Rhododendron forests in spring",
      "Jhinu hot springs",
      "Gurung villages and culture",
    ],
    acclimatizationDays: 1,
    description:
      "A shorter, accessible trek into the heart of the Annapurna sanctuary — a natural amphitheatre surrounded by 7000m+ peaks, with hot springs and Gurung villages along the trail.",
    equipment: moderateEquipment(),
  },
  {
    id: "mardi-himal",
    name: "Mardi Himal",
    region: "Annapurna",
    durationDays: { min: 5, max: 7 },
    difficulty: "moderate",
    maxAltitudeM: 4500,
    costUSD: { min: 400, max: 800 },
    bestSeasons: ["spring", "fall", "winter"],
    fitnessRequired: "average",
    permitRequired: ["ACAP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Mardi Himal viewpoint (4500m)",
      "Machapuchare panorama",
      "Untouched ridgeline trail",
      "Rhododendron forests",
      "Fewer crowds than ABC",
    ],
    acclimatizationDays: 1,
    description:
      "Nepal's best-kept short trek secret — a dramatic ridgeline walk with close-up views of Machapuchare and Annapurna South, perfect for trekkers with limited time.",
    equipment: moderateEquipment(),
  },
  {
    id: "gokyo",
    name: "Gokyo Lakes",
    region: "Khumbu",
    durationDays: { min: 12, max: 15 },
    difficulty: "strenuous",
    maxAltitudeM: 5357,
    costUSD: { min: 1200, max: 2000 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "good",
    permitRequired: ["Sagarmatha NP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Gokyo Ri summit (5357m) — 4 of 5 highest peaks visible",
      "Turquoise Gokyo Lakes",
      "Ngozumpa Glacier (longest in Himalayas)",
      "Renjo La Pass option",
      "Less crowded than EBC",
    ],
    acclimatizationDays: 3,
    description:
      "The Khumbu's hidden jewel — turquoise glacial lakes at 4700m, a summit with views of Everest, Lhotse, Makalu and Cho Oyu, and the longest glacier in the Himalayas. All with fewer trekkers than EBC.",
    equipment: highAltEquipment(),
  },
  {
    id: "three-passes",
    name: "Three Passes Trek",
    region: "Khumbu",
    durationDays: { min: 18, max: 22 },
    difficulty: "extreme",
    maxAltitudeM: 5545,
    costUSD: { min: 1800, max: 3000 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "excellent",
    permitRequired: ["Sagarmatha NP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Kongma La (5535m), Cho La (5420m), Renjo La (5345m)",
      "EBC + Gokyo Lakes combined",
      "Ngozumpa Glacier crossing",
      "Gokyo Ri & Kala Patthar summits",
      "The ultimate Khumbu circuit",
    ],
    acclimatizationDays: 4,
    description:
      "The ultimate Khumbu challenge — crossing three high passes above 5300m while combining Everest Base Camp and Gokyo Lakes into one epic circuit. For experienced trekkers only.",
    equipment: extremeEquipment(),
  },
  {
    id: "kanchenjunga",
    name: "Kanchenjunga Base Camp",
    region: "Kanchenjunga",
    durationDays: { min: 18, max: 24 },
    difficulty: "extreme",
    maxAltitudeM: 5143,
    costUSD: { min: 1800, max: 3000 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "excellent",
    permitRequired: ["Restricted Area Permit ($10/week)", "Kanchenjunga Conservation Permit ($20)", "TIMS Card ($20)"],
    highlights: [
      "Base camp of world's 3rd highest peak (8586m)",
      "North & South BC options",
      "Yalung Glacier views",
      "Pristine Limbu culture villages",
      "Almost no other trekkers",
    ],
    acclimatizationDays: 3,
    description:
      "One of Nepal's most remote and rewarding treks — base camp of the world's 3rd highest mountain through pristine Limbu villages, dense forests, and absolute wilderness. Truly off the beaten path.",
    equipment: extremeEquipment(),
  },
  {
    id: "tsum-valley",
    name: "Tsum Valley",
    region: "Manaslu",
    durationDays: { min: 14, max: 18 },
    difficulty: "moderate",
    maxAltitudeM: 3700,
    costUSD: { min: 1200, max: 2000 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "average",
    permitRequired: ["Restricted Area Permit ($100/week)", "Manaslu Conservation Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Sacred Himalayan valley",
      "Ancient Buddhist monasteries",
      "Tibetan border culture",
      "Milarepa's meditation caves",
      "Almost zero Western tourists",
    ],
    acclimatizationDays: 1,
    description:
      "A sacred, restricted valley on the Tibetan border — Buddhist monasteries, Milarepa's meditation caves, and a culture untouched by modernity. One of Nepal's least-visited gems.",
    equipment: moderateEquipment(),
  },
  {
    id: "rara",
    name: "Rara Lake",
    region: "Karnali",
    durationDays: { min: 10, max: 14 },
    difficulty: "moderate",
    maxAltitudeM: 3710,
    costUSD: { min: 1000, max: 1800 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "average",
    permitRequired: ["Rara NP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Nepal's largest and deepest lake",
      "Pristine far-western wilderness",
      "Snow-capped peaks reflecting in turquoise water",
      "Red panda habitat",
      "Almost zero tourists",
    ],
    acclimatizationDays: 1,
    description:
      "Nepal's best-kept secret — the largest and deepest lake in the country, hidden in the remote far-west. Pristine alpine wilderness, zero crowds, and the Nepal that existed before tourism.",
    equipment: moderateEquipment(),
  },
  {
    id: "poon-hill",
    name: "Poon Hill (Ghorepani)",
    region: "Annapurna",
    durationDays: { min: 4, max: 6 },
    difficulty: "moderate",
    maxAltitudeM: 3210,
    costUSD: { min: 300, max: 600 },
    bestSeasons: ["spring", "fall", "winter"],
    fitnessRequired: "average",
    permitRequired: ["ACAP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Poon Hill sunrise over Annapurna & Dhaulagiri",
      "Rhododendron forests (spring bloom)",
      "Gurung village of Ghandruk",
      "Hot springs at Jhinu Danda",
      "Perfect beginner Himalayan trek",
    ],
    acclimatizationDays: 0,
    description:
      "The perfect first Himalayan trek — a 4-5 day walk to one of Nepal's most famous sunrise viewpoints with panoramic views of Annapurna, Dhaulagiri, and Machapuchare. No altitude risk.",
    equipment: {
      clothing: [...BASE_CLOTHING.slice(0, 6), "Comfortable trekking boots (broken in)"],
      gear: ["40–50L trekking backpack", "Sleeping bag (0C rated)", "Trekking poles", "Headlamp", "Water bottles (2× 1L)"],
      essentials: [...BASE_ESSENTIALS],
      optional: [...BASE_OPTIONAL, "Camera"],
    },
  },
  {
    id: "upper-dolpo",
    name: "Upper Dolpo",
    region: "Dolpo",
    durationDays: { min: 21, max: 28 },
    difficulty: "extreme",
    maxAltitudeM: 5190,
    costUSD: { min: 3000, max: 5000 },
    bestSeasons: ["spring", "fall"],
    fitnessRequired: "excellent",
    permitRequired: ["Restricted Area Permit ($500/10 days)", "Shey Phoksundo NP Permit ($30)", "TIMS Card ($20)"],
    highlights: [
      "Shey Phoksundo Lake — Nepal's deepest",
      "Crystal Mountain (Shey Gompa)",
      "Bon Buddhist monasteries",
      "Tibetan plateau wilderness",
      "Most isolated trek in Nepal",
    ],
    acclimatizationDays: 3,
    description:
      "The most remote and isolated trek in Nepal — Tibetan plateau culture, the stunning Shey Phoksundo Lake, Crystal Mountain, and true wilderness. Made famous by Peter Matthiessen's 'The Snow Leopard'.",
    equipment: extremeEquipment(),
  },
];

export function recommendTrek(input: TripInputData): Trek {
  const { days, budget, season, travelerType } = input;

  const scored = NEPAL_TREKS.map((trek) => {
    let score = 0;

    // Duration fit (30 pts)
    if (days >= trek.durationDays.min && days <= trek.durationDays.max) score += 30;
    else if (Math.abs(days - trek.durationDays.min) <= 2) score += 15;
    else if (days < trek.durationDays.min - 3) score += 0; // too short, skip

    // Budget fit (25 pts)
    if (budget >= trek.costUSD.min && budget <= trek.costUSD.max * 1.2) score += 25;
    else if (budget >= trek.costUSD.min * 0.8) score += 10;
    else if (budget < trek.costUSD.min * 0.5) score -= 10; // way over budget

    // Season fit (20 pts)
    if (trek.bestSeasons.includes(season)) score += 20;

    // Traveler type (15 pts)
    if (travelerType === "family") {
      if (trek.difficulty === "moderate" && trek.maxAltitudeM < 4500) score += 15;
      else if (trek.difficulty === "moderate") score += 8;
      if (trek.difficulty === "extreme") score -= 20; // never recommend extreme for families
    }
    if (travelerType === "solo") {
      if (trek.difficulty === "strenuous" || trek.difficulty === "extreme") score += 10;
    }
    if (travelerType === "couple") {
      if (trek.difficulty !== "extreme") score += 10;
      if (trek.id === "poon-hill" || trek.id === "mardi-himal" || trek.id === "abc") score += 5; // romantic/accessible
    }
    if (travelerType === "friends") {
      if (trek.difficulty === "strenuous") score += 10;
      if (trek.difficulty === "extreme") score += 5; // adventurous groups
    }

    // Bonus: popular treks get a slight edge for first-timers
    if (["ebc", "annapurna-circuit", "abc", "poon-hill"].includes(trek.id)) score += 3;

    return { trek, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].trek;
}
