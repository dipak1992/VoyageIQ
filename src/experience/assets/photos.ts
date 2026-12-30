// Original illustrative landscapes. No photographic location claims.
export const photos = {
  kyoto: { src: "/art/temple.svg", place: "Kyoto, Japan", alt: "Travel illustration", focus: "50% 50%" },
  tokyo: { src: "/art/harbor.svg", place: "Tokyo, Japan", alt: "Travel illustration", focus: "50% 50%" },
  fuji: { src: "/art/summit.svg", place: "Mount Fuji, Japan", alt: "Travel illustration", focus: "50% 50%" },
  lisbon: { src: "/art/old-town.svg", place: "Lisbon, Portugal", alt: "Travel illustration", focus: "50% 50%" },
  porto: { src: "/art/river.svg", place: "Porto, Portugal", alt: "Travel illustration", focus: "50% 50%" },
  venice: { src: "/art/harbor.svg", place: "Venice, Italy", alt: "Travel illustration", focus: "50% 50%" },
  rome: { src: "/art/old-town.svg", place: "Rome, Italy", alt: "Travel illustration", focus: "50% 50%" },
  manarola: { src: "/art/bay.svg", place: "Manarola, Italy", alt: "Travel illustration", focus: "50% 50%" },
  bali: { src: "/art/islands.svg", place: "Bali, Indonesia", alt: "Travel illustration", focus: "50% 50%" },
  paris: { src: "/art/river.svg", place: "Paris, France", alt: "Travel illustration", focus: "50% 50%" },
  chiangMai: { src: "/art/temple.svg", place: "Thailand", alt: "Travel illustration", focus: "50% 50%" },
  kathmandu: { src: "/art/summit.svg", place: "Kathmandu, Nepal", alt: "Travel illustration", focus: "50% 50%" },
  machuPicchu: { src: "/art/summit.svg", place: "Machu Picchu, Peru", alt: "Travel illustration", focus: "50% 50%" },
  marrakech: { src: "/art/desert.svg", place: "Marrakech, Morocco", alt: "Travel illustration", focus: "50% 50%" },
  capeTown: { src: "/art/bay.svg", place: "Cape Town, South Africa", alt: "Travel illustration", focus: "50% 50%" },
  chichenItza: { src: "/art/desert.svg", place: "Chichén Itzá, Mexico", alt: "Travel illustration", focus: "50% 50%" },
  santorini: { src: "/art/islands.svg", place: "Greece", alt: "Travel illustration", focus: "50% 50%" },
  barcelona: { src: "/art/old-town.svg", place: "Barcelona, Spain", alt: "Travel illustration", focus: "50% 50%" },
  istanbul: { src: "/art/harbor.svg", place: "Istanbul, Türkiye", alt: "Travel illustration", focus: "50% 50%" },
  sydney: { src: "/art/bay.svg", place: "Sydney, Australia", alt: "Travel illustration", focus: "50% 50%" },
} as const;

const byName: [RegExp, keyof typeof photos][] = [
  [/kyoto/i, "kyoto"],
  [/tokyo/i, "tokyo"],
  [/fuji|hakone/i, "fuji"],
  [/porto/i, "porto"],
  [/lisbon/i, "lisbon"],
  [/venice/i, "venice"],
  [/cinque|manarola/i, "manarola"],
  [/japan/i, "kyoto"],
  [/portugal/i, "porto"],
  [/rome/i, "rome"],
  [/italy/i, "manarola"],
  [/france|paris/i, "paris"],
  [/thailand|chiang/i, "chiangMai"],
  [/nepal|kathmandu/i, "kathmandu"],
  [/peru/i, "machuPicchu"],
  [/morocco|marrakech/i, "marrakech"],
  [/south africa|cape town/i, "capeTown"],
  [/mexico/i, "chichenItza"],
  [/greece/i, "santorini"],
  [/spain|barcelona/i, "barcelona"],
  [/turkey|türkiye|istanbul/i, "istanbul"],
  [/australia|sydney/i, "sydney"],
  [/indonesia|bali/i, "bali"],
];
/** Returns nothing when there is no matching photo. Never substitute a different place. */
export function photoFor(...names: string[]): keyof typeof photos | undefined {
  for (const name of names) for (const [pattern, key] of byName) if (pattern.test(name)) return key;
}
