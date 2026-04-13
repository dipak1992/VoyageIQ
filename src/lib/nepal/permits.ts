export interface TrekPermit {
  name: string;
  cost: string;
  description: string;
  where: string;
  processing: string;
}

export const TREK_PERMITS: Record<string, TrekPermit[]> = {
  "ebc": [
    { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card required for all trekkers", where: "Nepal Tourism Board, Kathmandu or Pokhara", processing: "Same day" },
    { name: "Sagarmatha National Park Permit", cost: "$30 (SAARC) / $30 (Foreigner)", description: "Entry permit for Sagarmatha National Park where Everest Base Camp is located", where: "National Park entry gate at Monjo", processing: "On the spot" },
    { name: "Khumbu Pasang Lhamu Rural Municipality Fee", cost: "NPR 2,000 (~$15)", description: "Local government fee for trekking in Khumbu region", where: "Lukla or Monjo checkpoint", processing: "On the spot" },
  ],
  "annapurna-circuit": [
    { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Kathmandu or Pokhara", processing: "Same day" },
    { name: "Annapurna Conservation Area Permit (ACAP)", cost: "$30 (Foreigner) / $10 (SAARC)", description: "Required for all trekkers entering the Annapurna Conservation Area", where: "ACAP office in Pokhara or Kathmandu", processing: "Same day" },
  ],
  "abc": [
    { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Kathmandu or Pokhara", processing: "Same day" },
    { name: "ACAP Permit", cost: "$30 (Foreigner) / $10 (SAARC)", description: "Annapurna Conservation Area permit", where: "ACAP office in Pokhara or Kathmandu", processing: "Same day" },
  ],
  "langtang": [
    { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Kathmandu", processing: "Same day" },
    { name: "Langtang National Park Permit", cost: "$30 (Foreigner)", description: "Entry permit for Langtang National Park", where: "National Park office at Dhunche", processing: "On the spot" },
  ],
  "upper-mustang": [
    { name: "Restricted Area Permit", cost: "$500 for first 10 days, $50/day after", description: "Special restricted area permit — must be arranged through a registered agency", where: "Department of Immigration, Kathmandu (via agency)", processing: "3-5 business days" },
    { name: "ACAP Permit", cost: "$30 (Foreigner)", description: "Annapurna Conservation Area permit", where: "ACAP office in Pokhara or Kathmandu", processing: "Same day" },
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board", processing: "Same day" },
  ],
  "manaslu": [
    { name: "Restricted Area Permit", cost: "$100/week (Sep-Nov), $75/week (Dec-Aug)", description: "Manaslu is a restricted area — must trek with a registered agency (min 2 people)", where: "Department of Immigration, Kathmandu (via agency)", processing: "3-5 business days" },
    { name: "Manaslu Conservation Area Permit", cost: "$30 (Foreigner)", description: "Conservation area entry permit", where: "Conservation office at checkpoint", processing: "On the spot" },
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board", processing: "Same day" },
  ],
  "mardi-himal": [
    { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Pokhara", processing: "Same day" },
    { name: "ACAP Permit", cost: "$30 (Foreigner) / $10 (SAARC)", description: "Annapurna Conservation Area permit", where: "ACAP office in Pokhara", processing: "Same day" },
  ],
  "gokyo-lakes": [
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Kathmandu", processing: "Same day" },
    { name: "Sagarmatha National Park Permit", cost: "$30", description: "Entry permit for Sagarmatha National Park", where: "Monjo entry gate", processing: "On the spot" },
  ],
  "three-passes": [
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Kathmandu", processing: "Same day" },
    { name: "Sagarmatha National Park Permit", cost: "$30", description: "Entry permit for Sagarmatha National Park", where: "Monjo entry gate", processing: "On the spot" },
  ],
  "kanchenjunga": [
    { name: "Restricted Area Permit", cost: "$10/week", description: "Kanchenjunga is a restricted area — must trek with a registered agency (min 2 people)", where: "Department of Immigration, Kathmandu (via agency)", processing: "3-5 business days" },
    { name: "Kanchenjunga Conservation Area Permit", cost: "$30", description: "Conservation area entry permit", where: "Conservation office checkpoint", processing: "On the spot" },
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board", processing: "Same day" },
  ],
  "tsum-valley": [
    { name: "Restricted Area Permit", cost: "$100/week (Sep-Nov), $75/week (Dec-Aug)", description: "Tsum Valley is a restricted area — same as Manaslu permit", where: "Department of Immigration, Kathmandu (via agency)", processing: "3-5 business days" },
    { name: "Manaslu Conservation Area Permit", cost: "$30", description: "Conservation area entry permit", where: "Conservation office", processing: "On the spot" },
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board", processing: "Same day" },
  ],
  "rara-lake": [
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Kathmandu", processing: "Same day" },
    { name: "Rara National Park Permit", cost: "$30 (Foreigner)", description: "Entry permit for Rara National Park", where: "National Park gate", processing: "On the spot" },
  ],
  "poon-hill": [
    { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board, Pokhara", processing: "Same day" },
    { name: "ACAP Permit", cost: "$30 (Foreigner) / $10 (SAARC)", description: "Annapurna Conservation Area permit", where: "ACAP office in Pokhara", processing: "Same day" },
  ],
  "upper-dolpo": [
    { name: "Restricted Area Permit", cost: "$500 for first 10 days, $50/day after", description: "Upper Dolpo is a restricted area with very limited permits issued", where: "Department of Immigration, Kathmandu (via agency)", processing: "5-7 business days" },
    { name: "Shey Phoksundo National Park Permit", cost: "$30", description: "National Park entry permit", where: "Park office", processing: "On the spot" },
    { name: "TIMS Card", cost: "$20", description: "Trekkers' Information Management System card", where: "Nepal Tourism Board", processing: "Same day" },
  ],
  "pokhara-chitwan": [
    { name: "Chitwan National Park Permit", cost: "$30 (Foreigner)", description: "Entry permit for Chitwan National Park for safari and wildlife activities", where: "National Park entry gate at Sauraha", processing: "On the spot" },
  ],
};

// Default permits for treks not in the list
export const DEFAULT_PERMITS: TrekPermit[] = [
  { name: "TIMS Card", cost: "$20 (individual) / $10 (group)", description: "Trekkers' Information Management System card required for all trekkers in Nepal", where: "Nepal Tourism Board, Kathmandu or Pokhara", processing: "Same day" },
];

export function getPermitsForTrek(slug: string): TrekPermit[] {
  return TREK_PERMITS[slug] || DEFAULT_PERMITS;
}
