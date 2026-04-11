/**
 * Blog Generation Script
 * Generates 50 SEO-optimized destination guides using Claude API
 * Run: node scripts/generate-blogs.mjs
 *
 * Requires ANTHROPIC_API_KEY in .env
 */

import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env
const envPath = path.join(__dirname, "../.env");
if (fs.existsSync(envPath)) {
  const env = fs.readFileSync(envPath, "utf8");
  for (const line of env.split("\n")) {
    const match = line.match(/^([A-Z_]+)=["']?(.+?)["']?\s*$/);
    if (match) process.env[match[1]] = match[2];
  }
}

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── 50 destinations with Unsplash image IDs ────────────────────────────
const DESTINATIONS = [
  { slug: "visit-bali-indonesia",       title: "Bali, Indonesia",         country: "Indonesia",  category: "Destination Guides",  image: "1537996194471-e657df975ab4", budget: 60,  days: 7 },
  { slug: "visit-paris-france",         title: "Paris, France",           country: "France",     category: "Destination Guides",  image: "1502602915147-f4f87b01e7f0", budget: 200, days: 5 },
  { slug: "visit-thailand-guide",       title: "Thailand",                country: "Thailand",   category: "Destination Guides",  image: "1506665531195-3566af2b4dbb", budget: 50,  days: 10 },
  { slug: "visit-italy-guide",          title: "Italy",                   country: "Italy",      category: "Destination Guides",  image: "1523906834658-6e24ef2386f9", budget: 150, days: 10 },
  { slug: "visit-greece-guide",         title: "Greece",                  country: "Greece",     category: "Destination Guides",  image: "1533105079780-92b9be482077", budget: 100, days: 8 },
  { slug: "visit-portugal-guide",       title: "Portugal",                country: "Portugal",   category: "Destination Guides",  image: "1555881400-74d7acaacd47", budget: 90,  days: 7 },
  { slug: "visit-spain-guide",          title: "Spain",                   country: "Spain",      category: "Destination Guides",  image: "1539037116277-4db20889f2d4", budget: 100, days: 10 },
  { slug: "visit-vietnam-guide",        title: "Vietnam",                 country: "Vietnam",    category: "Destination Guides",  image: "1528360983277-13d401cdc186", budget: 40,  days: 10 },
  { slug: "visit-morocco-guide",        title: "Morocco",                 country: "Morocco",    category: "Destination Guides",  image: "1539020140153-e479b8c22e70", budget: 60,  days: 7 },
  { slug: "visit-peru-guide",           title: "Peru",                    country: "Peru",       category: "Destination Guides",  image: "1587595431973-160bb0b60ff0", budget: 70,  days: 10 },
  { slug: "visit-new-zealand-guide",    title: "New Zealand",             country: "New Zealand",category: "Destination Guides",  image: "1507699622467-6db32d4efae7", budget: 150, days: 14 },
  { slug: "visit-iceland-guide",        title: "Iceland",                 country: "Iceland",    category: "Destination Guides",  image: "1529963183134-61a90db47eaf", budget: 200, days: 7 },
  { slug: "visit-mexico-guide",         title: "Mexico",                  country: "Mexico",     category: "Destination Guides",  image: "1518638150340-f706e86654de", budget: 70,  days: 10 },
  { slug: "visit-costa-rica-guide",     title: "Costa Rica",              country: "Costa Rica", category: "Destination Guides",  image: "1552177073-0aeee5efae5b", budget: 80,  days: 8 },
  { slug: "visit-egypt-guide",          title: "Egypt",                   country: "Egypt",      category: "Destination Guides",  image: "1539650116574-75c0c6d11c36", budget: 60,  days: 8 },
  { slug: "visit-croatia-guide",        title: "Croatia",                 country: "Croatia",    category: "Destination Guides",  image: "1580490696286-15b89c8034b8", budget: 100, days: 7 },
  { slug: "visit-turkey-guide",         title: "Turkey",                  country: "Turkey",     category: "Destination Guides",  image: "1524231757912-21f4fe3a7200", budget: 80,  days: 8 },
  { slug: "visit-india-guide",          title: "India",                   country: "India",      category: "Destination Guides",  image: "1524492412435-32bc6e6b64ae", budget: 50,  days: 12 },
  { slug: "visit-sri-lanka-guide",      title: "Sri Lanka",               country: "Sri Lanka",  category: "Destination Guides",  image: "1566296314471-b7b2c8a1d9f3", budget: 60,  days: 10 },
  { slug: "visit-nepal-guide",          title: "Nepal",                   country: "Nepal",      category: "Adventure Travel",    image: "1464822759023-fed622ff2c3b", budget: 50,  days: 14 },
  { slug: "visit-cambodia-guide",       title: "Cambodia",                country: "Cambodia",   category: "Destination Guides",  image: "1539367628448-4bc5c9d171c8", budget: 40,  days: 7 },
  { slug: "visit-south-africa-guide",   title: "South Africa",            country: "South Africa",category:"Destination Guides", image: "1516026672322-375526dcd591", budget: 100, days: 10 },
  { slug: "visit-kenya-guide",          title: "Kenya",                   country: "Kenya",      category: "Adventure Travel",    image: "1518184116908-8baf09a4a9b2", budget: 150, days: 10 },
  { slug: "visit-colombia-guide",       title: "Colombia",                country: "Colombia",   category: "Destination Guides",  image: "1574483966273-b34e67a2e6e3", budget: 60,  days: 10 },
  { slug: "visit-argentina-guide",      title: "Argentina",               country: "Argentina",  category: "Destination Guides",  image: "1589909202802-8f4aadce9d45", budget: 70,  days: 12 },
  { slug: "visit-brazil-guide",         title: "Brazil",                  country: "Brazil",     category: "Destination Guides",  image: "1516306580123-e6e52b1b7b5f", budget: 80,  days: 10 },
  { slug: "visit-philippines-guide",    title: "Philippines",             country: "Philippines",category: "Destination Guides",  image: "1518509562904-e7ef99cdcc86", budget: 50,  days: 10 },
  { slug: "visit-taiwan-guide",         title: "Taiwan",                  country: "Taiwan",     category: "Destination Guides",  image: "1470004914212-05527e49370b", budget: 70,  days: 7 },
  { slug: "visit-south-korea-guide",    title: "South Korea",             country: "South Korea",category: "Destination Guides",  image: "1540959733332-eab4deabeeaf", budget: 100, days: 7 },
  { slug: "visit-singapore-guide",      title: "Singapore",               country: "Singapore",  category: "Destination Guides",  image: "1525625293386-0f58b49c4e73", budget: 150, days: 5 },
  { slug: "visit-malaysia-guide",       title: "Malaysia",                country: "Malaysia",   category: "Destination Guides",  image: "1596422846543-e9e6b8fdca2e", budget: 60,  days: 8 },
  { slug: "visit-jordan-guide",         title: "Jordan",                  country: "Jordan",     category: "Destination Guides",  image: "1539667893780-8b1f7da9b1b2", budget: 80,  days: 7 },
  { slug: "visit-czech-republic-guide", title: "Czech Republic",          country: "Czech Republic",category:"Destination Guides",image:"1519677100203-a0e668c92439", budget: 80,  days: 5 },
  { slug: "visit-hungary-guide",        title: "Hungary",                 country: "Hungary",    category: "Destination Guides",  image: "1541849546-216549ae216d", budget: 70,  days: 5 },
  { slug: "visit-poland-guide",         title: "Poland",                  country: "Poland",     category: "Destination Guides",  image: "1519197924294-4ba991a11128", budget: 70,  days: 7 },
  { slug: "visit-austria-guide",        title: "Austria",                 country: "Austria",    category: "Destination Guides",  image: "1516550135131-5b00cba56d8e", budget: 120, days: 5 },
  { slug: "visit-switzerland-guide",    title: "Switzerland",             country: "Switzerland",category: "Destination Guides",  image: "1506905925346-21bda4d32df4", budget: 250, days: 5 },
  { slug: "visit-norway-guide",         title: "Norway",                  country: "Norway",     category: "Destination Guides",  image: "1469854523086-cc02fe5d8800", budget: 200, days: 7 },
  { slug: "visit-ireland-guide",        title: "Ireland",                 country: "Ireland",    category: "Destination Guides",  image: "1564959130747-a9e22e3064b2", budget: 120, days: 5 },
  { slug: "visit-scotland-guide",       title: "Scotland",                country: "Scotland",   category: "Destination Guides",  image: "1533929736458-ca588d08c8be", budget: 120, days: 7 },
  { slug: "visit-canada-guide",         title: "Canada",                  country: "Canada",     category: "Destination Guides",  image: "1503614472-8c93d56e92ce", budget: 150, days: 10 },
  { slug: "visit-australia-guide",      title: "Australia",               country: "Australia",  category: "Destination Guides",  image: "1506905925346-21bda4d32df4", budget: 180, days: 14 },
  { slug: "visit-myanmar-guide",        title: "Myanmar",                 country: "Myanmar",    category: "Destination Guides",  image: "1545558014-8692077e9b5c", budget: 50,  days: 10 },
  { slug: "visit-laos-guide",           title: "Laos",                    country: "Laos",       category: "Destination Guides",  image: "1552465011-b4e21bf6e79a", budget: 40,  days: 8 },
  { slug: "budget-travel-southeast-asia","title":"Southeast Asia Budget Travel Guide",country:"Southeast Asia",category:"Budget Travel",image:"1528360983277-13d401cdc186",budget:35,days:21},
  { slug: "honeymoon-destinations-2026","title":"Best Honeymoon Destinations 2026",country:"Multiple",category:"Travel Tips",    image:"1507525428034-b723cf961d3e", budget: 200, days: 7 },
  { slug: "family-travel-guide-2026",   title: "Best Family Travel Destinations 2026",country:"Multiple",category:"Family Travel",image:"1504280390367-361c6d9f38f4",budget:150,days:7},
  { slug: "backpacking-europe-guide",   title: "Backpacking Europe: The Ultimate Guide",country:"Europe",category:"Budget Travel",image:"1499856871958-5b9627545d1a",budget:60,days:30},
  { slug: "adventure-travel-guide",     title: "Top Adventure Travel Destinations",country:"Multiple",category:"Adventure Travel",image:"1464822759023-fed622ff2c3b",budget:100,days:10},
  { slug: "digital-nomad-destinations", title: "Best Cities for Digital Nomads in 2026",country:"Multiple",category:"Travel Tips",image:"1488646953014-85cb44e25828",budget:80,days:30},

  // ── Nepal Hidden Gems SEO posts (zero-competition keywords) ────────────
  { slug: "nepal-tsum-valley-trek-guide",       title: "Tsum Valley Trek: Nepal's Sacred Hidden Valley", country: "Nepal", category: "Adventure Travel", image: "1526392060635-9d6019884377", budget: 60, days: 14, nepal: true },
  { slug: "nepal-rara-lake-trek-guide",         title: "Rara Lake Trek: Nepal's Most Remote Hidden Gem", country: "Nepal", category: "Adventure Travel", image: "1501785888041-af3ef285b470", budget: 55, days: 12, nepal: true },
  { slug: "nepal-kanchenjunga-base-camp-guide", title: "Kanchenjunga Base Camp Trek: Complete Guide", country: "Nepal", category: "Adventure Travel", image: "1464822759023-fed622ff2c3b", budget: 70, days: 21, nepal: true },
  { slug: "nepal-manaslu-circuit-guide",        title: "Manaslu Circuit Trek: The Ultimate Guide", country: "Nepal", category: "Adventure Travel", image: "1526392060635-9d6019884377", budget: 65, days: 16, nepal: true },
  { slug: "nepal-dolpo-circuit-guide",          title: "Dolpo Circuit Trek: Nepal's Most Remote Wilderness", country: "Nepal", category: "Adventure Travel", image: "1464822759023-fed622ff2c3b", budget: 80, days: 21, nepal: true },

  // ── Nepal Tourism SEO posts ──────────────────────────────────────────────
  { slug: "nepal-everest-base-camp-trek-guide", title: "Everest Base Camp Trek: Complete Guide", country: "Nepal", category: "Adventure Travel", image: "1464822759023-fed622ff2c3b", budget: 50, days: 14, nepal: true },
  { slug: "nepal-annapurna-circuit-guide",      title: "Annapurna Circuit Trek: Everything You Need to Know", country: "Nepal", category: "Adventure Travel", image: "1501785888041-af3ef285b470", budget: 45, days: 18, nepal: true },
  { slug: "nepal-kathmandu-travel-guide",       title: "Kathmandu Travel Guide: UNESCO Heritage & Hidden Gems", country: "Nepal", category: "Destination Guides", image: "1544735716-392fe2489ffa", budget: 40, days: 3, nepal: true },
  { slug: "nepal-pokhara-travel-guide",         title: "Pokhara Travel Guide: Nepal's Adventure Capital", country: "Nepal", category: "Destination Guides", image: "1539020140153-e479b8c22e70", budget: 35, days: 4, nepal: true },
  { slug: "nepal-trekking-permits-costs-guide", title: "Nepal Trekking Permits 2026: Costs, How to Get Them & What You Need", country: "Nepal", category: "Adventure Travel", image: "1526392060635-9d6019884377", budget: 60, days: 14, nepal: true },
  { slug: "nepal-best-time-to-visit",           title: "Best Time to Visit Nepal: Season-by-Season Trekking Guide", country: "Nepal", category: "Travel Tips", image: "1464822759023-fed622ff2c3b", budget: 50, days: 10, nepal: true },
  { slug: "nepal-altitude-sickness-guide",      title: "Altitude Sickness in Nepal: Prevention, Symptoms & Treatment", country: "Nepal", category: "Adventure Travel", image: "1526392060635-9d6019884377", budget: 50, days: 14, nepal: true },
];

// ─── Nepal-specific grounded prompt (uses real trek data) ────────────────
function buildNepalPrompt(dest) {
  const NEPAL_DATA = `Real Nepal trek data to use as grounding:
- Everest Base Camp (EBC): 5364m, 12-16 days, strenuous, Sagarmatha NP permit $30 + TIMS $20, Lukla flight $180, teahouses $8-15/night, best in spring/fall
- Annapurna Circuit: 5416m (Thorong La Pass), 10-21 days, strenuous, ACAP permit $30 + TIMS $20, best in spring/fall
- Langtang Valley: 4984m, 7-12 days, moderate, 7 hours from Kathmandu, permit $30, best for beginners
- Upper Mustang: 4200m, restricted area permit $500/10 days, ancient Kingdom of Lo, Tibetan culture
- Pokhara + Chitwan: 1400m max, 5-8 days, moderate, Phewa Lake, Sarangkot sunrise, jungle safari
- Kathmandu: 7 UNESCO World Heritage sites (Swayambhunath, Boudhanath, Pashupatinath, Bhaktapur, Patan)
- Altitude sickness: AMS risk above 3000m, acclimatize properly, "climb high sleep low", carry Diamox
- Best seasons: October-November (fall, clearest views), March-May (spring, rhododendrons). Avoid monsoon (Jun-Aug)
- Typical costs: teahouse $8-15/night, dal bhat $3-5, guide $25-35/day, porter $15-20/day`;

  return `Write a comprehensive, SEO-optimized travel guide for "${dest.title}" — a Nepal trekking/tourism topic.

Use ONLY the following real Nepal data. Do not invent costs, altitudes, or place names:
${NEPAL_DATA}

Return ONLY valid JSON (no markdown, no extra text):
{
  "description": "One compelling meta description sentence (150-160 chars, include exact topic name)",
  "readTime": "X min read",
  "content": [
    { "heading": "Section Title", "body": "3-4 sentence paragraph with practical advice and real costs" },
    { "heading": "...", "body": "..." }
  ]
}

Requirements:
- Exactly 6 sections specific to this topic: "${dest.title}"
- Use real place names, real altitudes, real permit costs from the data above
- Each body: 3-4 sentences, practical and specific
- Last section naturally mentions SnapTrip as the AI planner that knows Nepal like a local guide
- Return raw JSON only — no markdown fences`;
}

// ─── Prompt builder ──────────────────────────────────────────────────────
function buildPrompt(dest) {
  return `Write a comprehensive, SEO-optimized travel guide blog post for "${dest.title}" targeting travelers with an average budget of $${dest.budget}/day for a ${dest.days}-day trip.

Return ONLY valid JSON (no markdown, no extra text) in this exact structure:
{
  "description": "One compelling meta description sentence (150-160 chars, include destination name)",
  "readTime": "X min read",
  "content": [
    { "heading": "Section Title", "body": "2-4 sentence informative paragraph with practical advice" },
    { "heading": "...", "body": "..." }
  ]
}

Requirements:
- Exactly 6 sections
- Sections cover: Why visit + best time, Top experiences/attractions, Budget ($${dest.budget}/day realistic), Getting around/practical tips, Food & culture, Plan with AI (mention SnapTrip)
- Each body: 3-4 sentences, practical and specific with real place names and costs
- Last section mentions SnapTrip naturally as the AI trip planner
- Return raw JSON only — no markdown fences`;
}

// ─── Sleep helper ────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Main ────────────────────────────────────────────────────────────────
async function main() {
  const outputPath = path.join(__dirname, "generated-posts.json");
  const logPath = path.join(__dirname, "generation-log.txt");

  // Load existing progress if resuming
  let existingPosts = [];
  const existingSlugs = new Set();
  if (fs.existsSync(outputPath)) {
    existingPosts = JSON.parse(fs.readFileSync(outputPath, "utf8"));
    existingPosts.forEach((p) => existingSlugs.add(p.slug));
    console.log(`Resuming — ${existingPosts.length} posts already generated`);
  }

  const allPosts = [...existingPosts];
  const toGenerate = DESTINATIONS.filter((d) => !existingSlugs.has(d.slug));
  console.log(`Generating ${toGenerate.length} posts...\n`);

  for (let i = 0; i < toGenerate.length; i++) {
    const dest = toGenerate[i];
    console.log(`[${i + 1}/${toGenerate.length}] Generating: ${dest.title}`);

    try {
      const prompt = dest.nepal ? buildNepalPrompt(dest) : buildPrompt(dest);
      const res = await client.messages.create({
        model: "claude-haiku-4-5",
        max_tokens: 2048,
        messages: [{ role: "user", content: prompt }],
      });

      const text = res.content[0].text.trim();
      // Strip markdown fences if present
      const jsonStr = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(jsonStr);

      // Build full post object
      // Publish staggered over the last 6 months for SEO
      const daysAgo = Math.floor((toGenerate.length - i) * 3.5);
      const publishDate = new Date();
      publishDate.setDate(publishDate.getDate() - daysAgo);

      const post = {
        slug: dest.slug,
        title: dest.category === "Destination Guides" && dest.country !== "Multiple" && dest.country !== "Europe" && dest.country !== "Southeast Asia"
          ? `${dest.title} Travel Guide: Everything You Need to Know`
          : dest.title,
        description: parsed.description,
        category: dest.category,
        readTime: parsed.readTime || "6 min read",
        publishedAt: publishDate.toISOString().split("T")[0],
        imageUrl: `https://images.unsplash.com/photo-${dest.image}?w=1200&h=630&fit=crop`,
        author: "SnapTrip",
        content: parsed.content,
      };

      allPosts.push(post);
      fs.writeFileSync(outputPath, JSON.stringify(allPosts, null, 2));
      fs.appendFileSync(logPath, `✓ ${dest.title} (${new Date().toISOString()})\n`);
      console.log(`  ✓ Done\n`);

      // Rate limit: ~1 req/sec for haiku
      if (i < toGenerate.length - 1) await sleep(1200);

    } catch (err) {
      console.error(`  ✗ Failed: ${err.message}`);
      fs.appendFileSync(logPath, `✗ ${dest.title}: ${err.message}\n`);
      await sleep(3000);
    }
  }

  console.log(`\n✅ All done! ${allPosts.length} posts saved to scripts/generated-posts.json`);
  console.log(`Next: run  node scripts/merge-blogs.mjs  to update src/lib/blog/posts.ts`);
}

main().catch(console.error);
