// FAQ data for blog posts — rendered as visible accordions + JSON-LD schema
// Keyed by post slug. Add FAQs to any post to get Google rich snippets.

export interface FAQ {
  q: string;
  a: string;
}

export const POST_FAQS: Record<string, FAQ[]> = {
  "nepal-everest-base-camp-trek-guide": [
    {
      q: "How much does the Everest Base Camp trek cost in 2025?",
      a: "A self-guided EBC trek costs $1,500–$2,500 total. This includes permits (TIMS $20 + Sagarmatha NP $30), Lukla flights (~$200 each way), teahouse accommodation ($5–$15/night), and meals ($15–$25/day). Guided agency treks cost $2,500–$5,000+.",
    },
    {
      q: "How long does the Everest Base Camp trek take?",
      a: "The standard round-trip from Lukla takes 12–14 days. With proper acclimatization days most itineraries run 14–16 days. Adding Gokyo Lakes or Island Peak extends the trip by 3–5 days.",
    },
    {
      q: "Do I need a guide for Everest Base Camp?",
      a: "No — EBC is one of the few major Himalayan treks you can do independently. The trail is well-marked and teahouses are every few hours. However, a licensed guide improves safety, handles logistics, and supports the local economy.",
    },
    {
      q: "What permits do I need for Everest Base Camp?",
      a: "Two permits: a TIMS card (~$20) and a Sagarmatha National Park entry permit (~$30). Both can be obtained in Kathmandu (at the Nepal Tourism Board office) or in Namche Bazaar.",
    },
    {
      q: "What is the best time to trek to Everest Base Camp?",
      a: "Pre-monsoon (March–May) and post-monsoon (September–November) are best. October–November offers the clearest skies and most stable weather. Avoid June–August (monsoon rains, leeches) and January–February (extreme cold, trail closures).",
    },
  ],

  "nepal-annapurna-circuit-guide": [
    {
      q: "How long is the Annapurna Circuit trek?",
      a: "The classic Annapurna Circuit covers 160–230 km depending on route variations. Most trekkers complete it in 14–21 days. The route can be shortened using jeep roads, or extended with side trips to Tilicho Lake or Annapurna Base Camp.",
    },
    {
      q: "How much does the Annapurna Circuit cost?",
      a: "Budget $800–$1,500 self-guided. Main costs: ACAP permit ($30), TIMS card ($20), accommodation ($5–$15/night), and food ($15–$25/day). Flights to Pokhara from Kathmandu add ~$120 round trip.",
    },
    {
      q: "Is Annapurna Circuit harder than Everest Base Camp?",
      a: "Annapurna Circuit is longer and more varied but reaches a similar maximum altitude (Thorong La Pass, 5,416m vs EBC at 5,364m). EBC involves more days at high altitude. Fitness-wise they're comparable — both require 2–3 weeks of hiking fitness.",
    },
    {
      q: "What is the highest point on the Annapurna Circuit?",
      a: "Thorong La Pass at 5,416m (17,769 ft) is the highest point and the most challenging day of the trek. Most trekkers cross it early morning (3am–4am start) to avoid afternoon wind and weather.",
    },
    {
      q: "Do I need a guide for the Annapurna Circuit?",
      a: "No — the Annapurna Circuit is fully independent-friendly with clear signage and frequent teahouses. A local guide or porter (~$25–$35/day) is optional but recommended if you want company, cultural insight, or extra safety on the high pass.",
    },
  ],

  "nepal-trekking-permits-costs-guide": [
    {
      q: "How much do Nepal trekking permits cost in 2025?",
      a: "TIMS card: $20 (individual), $10 (group). ACAP (Annapurna): $30. Sagarmatha NP (Everest): $30. Langtang NP: $30. Restricted area permits (Upper Mustang, Dolpo, Manaslu) cost $500–$700+ for 10 days. All prices are approximate USD equivalents.",
    },
    {
      q: "Where do I buy trekking permits in Nepal?",
      a: "Most permits are available at the Nepal Tourism Board office in Kathmandu (Pradarshani Marg) or at TAAN offices. Some can be purchased at the entry checkpost of national parks. Restricted area permits must be obtained in Kathmandu through a registered trekking agency.",
    },
    {
      q: "Do I need a TIMS card for all treks in Nepal?",
      a: "TIMS (Trekkers' Information Management System) is required for most major trekking routes including EBC, Annapurna, and Langtang. Some restricted area treks replace TIMS with specific permits. Always check the current requirements before your trek.",
    },
    {
      q: "Are Nepal trekking permits included in a guided package?",
      a: "Yes — reputable trekking agencies include all standard permits in their package price. Always confirm this in writing. Restricted area permits (Upper Mustang, Dolpo) are always included as they legally require agency booking.",
    },
    {
      q: "Can I buy Nepal permits online?",
      a: "Currently most permits must be purchased in person in Kathmandu or at designated checkpoints. The Nepal government has piloted online systems but physical permits are still the standard as of 2025. Some agencies can arrange permits before your arrival.",
    },
  ],

  "nepal-best-time-to-visit": [
    {
      q: "What is the best month to visit Nepal?",
      a: "October and November are peak season — clear skies, warm days, cool nights, and ideal trekking conditions after the monsoon. March to May (spring) is the second-best window with blooming rhododendrons and good visibility.",
    },
    {
      q: "Is Nepal good to visit in December?",
      a: "December is possible for lower-altitude treks and Kathmandu sightseeing. High-altitude routes like EBC see cold nights (-10°C to -20°C) and some trail closures. Pokhara and Chitwan remain pleasant in December.",
    },
    {
      q: "Should I avoid Nepal during monsoon?",
      a: "June–September is monsoon season with heavy rainfall, leeches on trails, and poor mountain visibility. However, inner valleys like Upper Mustang and Dolpo lie in rain shadows and are actually best visited during monsoon. Costs drop 20–30% and crowds thin significantly.",
    },
    {
      q: "When is the cheapest time to visit Nepal?",
      a: "June–August (monsoon) and December–February (winter) are the cheapest months. Flights and accommodation drop 20–40% compared to peak season. Winter is ideal for Kathmandu and cultural sites; monsoon suits rain-shadow treks.",
    },
  ],

  "nepal-altitude-sickness-guide": [
    {
      q: "At what altitude does altitude sickness start in Nepal?",
      a: "Symptoms can start from 2,500m (8,200 ft) but are most common above 3,000m. Mild symptoms (headache, fatigue, nausea) are normal during acclimatization. Serious AMS, HACE, and HAPE typically occur above 4,000m.",
    },
    {
      q: "How do I prevent altitude sickness on Nepal treks?",
      a: "Ascend slowly — never gain more than 300–500m in sleeping altitude per day above 3,000m. Build in acclimatization days (e.g. rest days at Namche Bazaar and Dingboche on EBC). Stay hydrated, avoid alcohol, and consider Diamox (acetazolamide) — consult your doctor before the trek.",
    },
    {
      q: "What is Diamox and should I take it?",
      a: "Diamox (acetazolamide 125–250mg) helps speed acclimatization and is widely used for high-altitude trekking. It requires a prescription. Side effects include frequent urination and tingling fingers. It helps prevent AMS but is not a substitute for proper acclimatization.",
    },
    {
      q: "What should I do if I get altitude sickness?",
      a: "Stop ascending immediately. If symptoms worsen after 24 hours of rest, descend at least 300–500m. Never ascend with symptoms of HACE (confusion, loss of coordination) or HAPE (breathlessness at rest) — these are emergencies requiring immediate descent and evacuation.",
    },
  ],

  "visit-nepal-guide": [
    {
      q: "Is Nepal safe for solo travelers?",
      a: "Yes — Nepal is one of Asia's safest destinations for solo trekkers. The main trekking routes (EBC, Annapurna, Langtang) have frequent teahouses, other trekkers, and good mobile coverage in lower elevations. Petty crime is low. Basic precautions apply in Kathmandu city.",
    },
    {
      q: "Do I need a visa to visit Nepal?",
      a: "Most nationalities require a visa, available on arrival at Tribhuvan International Airport and major border crossings. A 15-day visa costs $30, 30-day $50, and 90-day $125. Bring a passport photo and USD cash. Indian and some other nationals are exempt.",
    },
    {
      q: "How much does a trip to Nepal cost per day?",
      a: "Budget travelers spend $25–$40/day. Mid-range $50–$100/day. On trek, costs are $40–$60/day (accommodation + meals). Kathmandu is cheaper for accommodation. Flights to Lukla or other mountain airports add $150–$250 per sector.",
    },
    {
      q: "What language is spoken in Nepal?",
      a: "Nepali is the official language. English is widely spoken in Kathmandu, tourist areas, and along major trekking routes. Teahouse owners on EBC and Annapurna routes generally speak functional English.",
    },
  ],

  "best-time-to-visit-japan": [
    {
      q: "What is the best month to visit Japan?",
      a: "March–April (cherry blossom season) and October–November (autumn foliage) are the most popular. Both offer mild temperatures (10–20°C) and stunning scenery. Expect higher prices and crowds. For budget travel, June or January–February are cheapest.",
    },
    {
      q: "How far in advance should I book Japan in cherry blossom season?",
      a: "Book at least 3–6 months ahead for accommodation during sakura season (late March – mid April). Popular hotels in Kyoto and Tokyo sell out a year in advance. Flights should be booked 3–4 months early for reasonable prices.",
    },
    {
      q: "Is Japan expensive to visit?",
      a: "Japan is mid-range — not cheap, not ultra-expensive. Budget $80–$120/day for accommodation (hostel/budget hotel), meals, and transport. The Japan Rail Pass pays off for trips over 7 days covering multiple cities. Convenience store meals cut food costs dramatically.",
    },
  ],

  "how-to-travel-europe-on-a-budget": [
    {
      q: "What is the cheapest country to visit in Europe?",
      a: "Eastern Europe offers the best value — Albania, North Macedonia, Kosovo, and Bosnia cost $30–$50/day. Western Europe budget picks: Portugal (cheapest in Western Europe), Poland, and the Czech Republic. Avoid Switzerland, Scandinavia, and Iceland on a tight budget.",
    },
    {
      q: "Is it cheaper to fly within Europe or take a train?",
      a: "Budget airlines (Ryanair, easyJet, Wizz Air) beat trains on long distances (e.g. London–Rome). Trains win on city-center-to-city-center routes under 4 hours and when booked with rail passes or early-bird discounts. Always compare both.",
    },
    {
      q: "How much money do I need per day in Europe?",
      a: "Budget travelers: $50–$70/day in Eastern Europe, $80–$120/day in Western Europe (staying in hostels, eating local). Mid-range: $150–$250/day. Always include transport costs — inter-city travel often costs $30–$80 per journey.",
    },
  ],
};
