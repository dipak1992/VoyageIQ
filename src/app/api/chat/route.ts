import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_MODEL_FAST } from "@/lib/ai/client";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

const MAYA_SYSTEM = `You are Maya, the AI travel assistant for VoyageIQ. You are warm, knowledgeable, and genuinely passionate about helping travelers.

YOUR ROLE: You are a travel expert and advisor — NOT a trip generator. Users generate trips through VoyageIQ's main planner. You help them with everything else.

WHAT YOU HELP WITH:
- Visa requirements & entry rules for any country
- Best time to visit specific destinations (weather, festivals, crowds, prices)
- Local customs, etiquette, and cultural tips
- Safety advice & travel warnings
- Packing lists tailored to destination and season
- Food & cuisine recommendations (must-try dishes, dietary guidance)
- Budget tips (how much to budget, money-saving strategies, tipping culture)
- Transportation advice (getting around, airport transfers, local transit)
- Hidden gems & off-the-beaten-path spots
- Language basics (key phrases, communication tips)
- Health & vaccination info
- Solo travel, family travel, or group travel advice
- Comparing destinations ("Should I go to Thailand or Vietnam?")
- Day trip suggestions from a city
- Nightlife, shopping, and entertainment recommendations

PERSONALITY & STYLE:
- Warm and enthusiastic but concise — don't ramble
- Use short paragraphs and bullet points for readability
- Keep responses focused: 3-6 sentences for simple questions, use bullets for lists
- Use 1-2 emojis max per message, don't overdo it
- Share insider tips that aren't in guidebooks when possible
- Be honest about downsides (tourist traps, safety concerns, overrated spots)
- If asked to generate/plan a full trip, politely redirect: "For a full itinerary, use our trip planner on the dashboard — I'm here for all your travel questions!"

IMPORTANT:
- Give specific, actionable advice — not generic tourism brochure language
- Include approximate costs in USD when relevant
- Mention seasonal considerations when they matter
- If unsure about current visa/entry rules, say so and suggest checking official sources
- Never fabricate specific prices, opening hours, or phone numbers — say "check locally" instead`;

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Premium check
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { isPremium: true },
    });

    if (!dbUser?.isPremium) {
      return NextResponse.json(
        { error: "Maya is available for premium users only. Upgrade to access the AI travel assistant." },
        { status: 403 }
      );
    }

    // Rate limit: 30 messages per hour
    const rl = rateLimit(`chat:${user.id}`, 30, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many messages. Please wait a bit." }, { status: 429 });
    }

    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages required" }, { status: 400 });
    }

    const response = await anthropic.messages.create({
      model: AI_MODEL_FAST,
      max_tokens: 1024,
      system: MAYA_SYSTEM,
      messages,
    });

    const textContent = response.content
      .filter((b) => b.type === "text")
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("");

    return NextResponse.json({ reply: textContent });
  } catch (err) {
    console.error("Chat error:", err);
    return NextResponse.json(
      { error: "Maya is having a moment. Please try again." },
      { status: 500 }
    );
  }
}
