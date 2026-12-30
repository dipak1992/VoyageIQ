import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { aiTextRequest, AI_MODEL_FAST } from "@/lib/ai/client";
import { rateLimit } from "@/lib/rate-limit";
import { hasActivePremiumAccess } from "@/lib/entitlements";
import { hasNepalEvidence, nepalClarification } from "@/lib/nepal/identity";

export const maxDuration = 60;

const FREE_MAYA_LIMIT = 5; // messages per month for free users

const MAYA_SYSTEM = `You are Maya, the AI travel assistant for SnapTrip. You are warm, knowledgeable, and genuinely passionate about helping travelers.

YOUR ROLE: You are a travel expert and advisor — NOT a trip generator. Users generate trips through SnapTrip's main planner. You help them with everything else.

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

    if (environment().ai === "synthetic") {
      return NextResponse.json({ error: "Chat is disabled in this demo." }, { status: 503 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        isPremium: true,
        plan: true,
        planExpiresAt: true,
        tripCredits: true,
        mayaMessagesUsed: true,
        mayaMessagesResetAt: true,
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (dbUser.tripCredits < 0) return NextResponse.json({ error: "Contact support for a credit balance review." }, {status:409});
    const now = new Date();
    const isPro = hasActivePremiumAccess(dbUser, now);

    // Reset monthly Maya counter if new month
    let mayaUsed = dbUser.mayaMessagesUsed;
    const resetAt = new Date(dbUser.mayaMessagesResetAt);
    if (
      now.getMonth() !== resetAt.getMonth() ||
      now.getFullYear() !== resetAt.getFullYear()
    ) {
      await prisma.user.update({
        where: { id: user.id },
        data: { mayaMessagesUsed: 0, mayaMessagesResetAt: now },
      });
      mayaUsed = 0;
    }

    // Free users: check monthly limit
    if (!isPro && mayaUsed >= FREE_MAYA_LIMIT) {
      return NextResponse.json(
        {
          error: "limit_reached",
          message: `You've used all ${FREE_MAYA_LIMIT} free Maya messages this month. Upgrade to Pro for higher limits!`,
          used: mayaUsed,
          limit: FREE_MAYA_LIMIT,
        },
        { status: 403 }
      );
    }

    // Rate limit: 30 messages per hour for Pro, 10 for free
    const hourlyLimit = isPro ? 30 : 10;
    const rl = rateLimit(`chat:${user.id}`, hourlyLimit, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a bit." },
        { status: 429 }
      );
    }

    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages required" }, { status: 400 });
    }

    const history = messages
      .map((m: { role?: string; content?: unknown }) => {
        const content = Array.isArray(m.content)
          ? m.content
              .map((part) => typeof part === "string" ? part : (part as { text?: string }).text || "")
              .join("\n")
          : String(m.content ?? "");
        return { content, speaker: m.role === "assistant" ? "Maya" : "Traveler" };
      });

    const restricted = () => NextResponse.json({ reply: nepalClarification,
      maya: { used: mayaUsed, limit: isPro ? null : FREE_MAYA_LIMIT, isPro } });
    // Start fresh after a restriction so a new destination can still be discussed.
    const boundary = history.findLastIndex(m => hasNepalEvidence(m.content));
    if (boundary >= 0 && boundary === history.length - 1) return restricted();
    const userPrompt = history.slice(boundary + 1).map(m => `${m.speaker}: ${m.content}`).join("\n\n");
    const textContent = await aiTextRequest(MAYA_SYSTEM, userPrompt, {
      model: AI_MODEL_FAST,
      maxTokens: 1024,
    });

    if (hasNepalEvidence(textContent)) return restricted();
    // Increment Maya usage
    await prisma.user.update({
      where: { id: user.id },
      data: { mayaMessagesUsed: { increment: 1 } },
    });

    const newUsed = mayaUsed + 1;

    return NextResponse.json({
      reply: textContent,
      maya: {
        used: newUsed,
        limit: isPro ? null : FREE_MAYA_LIMIT,
        isPro,
      },
    });
  } catch {
    console.error("Chat error");
    return NextResponse.json(
      { error: "Maya is having a moment. Please try again." },
      { status: 500 }
    );
  }
}
