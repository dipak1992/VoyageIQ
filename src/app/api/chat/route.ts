import { capabilities } from "@/lib/companion/capabilities";
import { interpret } from "@/lib/companion/interpret";
import { question } from "@/lib/companion/maya";
import { workspace } from "@/lib/companion/workspace";
import { Conflict, failure } from "@/lib/commerce/core";
import type { MayaAnswer } from "@/lib/companion/contracts";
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

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object")
      return NextResponse.json({ error: "Invalid question" }, { status: 400 });
    const scoped = body.mode === "active" || body.mode === "saved";
    if (
      (body.mode !== undefined && !scoped && !["general", "planning"].includes(body.mode)) ||
      (!scoped && body.tripId !== undefined)
    )
      return NextResponse.json({ error: "Select a trip first." }, { status: 400 });
    if (scoped && req.headers.get("origin") !== environment().origin)
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    if (
      (scoped && !capabilities().contextual) ||
      (!scoped && !capabilities().maya) ||
      (!scoped && environment().ai === "synthetic")
    ) {
      return NextResponse.json({ error: "This conversation mode is unavailable." }, { status: 503 });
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

    if (dbUser.tripCredits < 0)
      return NextResponse.json({ error: "Contact support for a credit balance review." }, { status: 409 });
    const now = new Date();
    const isPro = hasActivePremiumAccess(dbUser, now);

    // Reset monthly Maya counter if new month
    let mayaUsed = dbUser.mayaMessagesUsed;
    const resetAt = new Date(dbUser.mayaMessagesResetAt);
    if (now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear()) {
      await prisma.user.updateMany({
        where: { id: user.id, mayaMessagesResetAt: resetAt },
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
        { status: 403 },
      );
    }

    // Rate limit: 30 messages per hour for Pro, 10 for free
    const hourlyLimit = isPro ? 30 : 10;
    const rl = rateLimit(`chat:${user.id}`, hourlyLimit, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many messages. Please wait a bit." }, { status: 429 });
    }

    const respond = async (reply: string, structured: MayaAnswer) => {
      // Do not hold a transaction while waiting for a provider. Only one request
      // can claim the final free slot, even when two tabs read the same counter.
      const usage = await prisma.user.update({
        where: { id: user.id, ...(isPro ? {} : { mayaMessagesUsed: { lt: FREE_MAYA_LIMIT } }) },
        data: { mayaMessagesUsed: { increment: 1 } },
        select: { mayaMessagesUsed: true },
      });
      return NextResponse.json(
        {
          reply,
          answer: structured,
          maya: { used: usage?.mayaMessagesUsed ?? mayaUsed + 1, limit: isPro ? null : FREE_MAYA_LIMIT, isPro },
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    };
    if (scoped) {
      const parsed = question.safeParse(body);
      if (!parsed.success)
        return NextResponse.json({ error: "Choose a trip and ask one question." }, { status: 400 });
      const q = parsed.data;
      const saved = await workspace(prisma, user.id, q.tripId, now, q.date);
      const result = await interpret(saved, q, now);
      if (q.interpretConsent) {
        const refreshed = await workspace(prisma, user.id, q.tripId, new Date(), q.date);
        if (refreshed.view.context.revision !== result.revision)
          throw new Conflict("Reopen the latest trip version.");
      }
      if (result.intent === "restricted")
        return NextResponse.json({
          reply: result.direct,
          answer: result,
          maya: { used: mayaUsed, limit: isPro ? null : FREE_MAYA_LIMIT, isPro },
        });
      return await respond(result.direct, result);
    }
    const messages = body.mode ? [{ role: "user", content: body.question }] : body.messages;

    if (
      !messages ||
      !Array.isArray(messages) ||
      !messages.length ||
      messages.length > 100 ||
      (body.mode && (typeof body.question !== "string" || !body.question.trim()))
    ) {
      return NextResponse.json({ error: "Messages required" }, { status: 400 });
    }

    const history = messages.map((m: { role?: string; content?: unknown }) => {
      const content = Array.isArray(m.content)
        ? m.content
            .map((part) => (typeof part === "string" ? part : (part as { text?: string }).text || ""))
            .join("\n")
        : String(m.content ?? "");
      return { content, speaker: m.role === "assistant" ? "Maya" : "Traveler" };
    });

    const restricted = () =>
      NextResponse.json({
        reply: nepalClarification,
        answer: {
          intent: "restricted",
          direct: nepalClarification,
          facts: [],
          uncertainty: "Suitability unconfirmed.",
          next: "Use the Nepal planner.",
        },
        maya: { used: mayaUsed, limit: isPro ? null : FREE_MAYA_LIMIT, isPro },
      });
    // Start fresh after a restriction so a new destination can still be discussed.
    const boundary = history.findLastIndex((m) => hasNepalEvidence(m.content));
    if (boundary >= 0 && boundary === history.length - 1) return restricted();
    const userPrompt = history
      .slice(boundary + 1)
      .map((m) => `${m.speaker}: ${m.content}`)
      .join("\n\n");
    const textContent = await aiTextRequest(
      MAYA_SYSTEM +
        (body.mode === "planning"
          ? " Help choose the next planner input. Ask one question. Do not calculate a budget or claim live availability."
          : ""),
      userPrompt,
      {
        model: AI_MODEL_FAST,
        maxTokens: 1024,
      },
    );

    if (hasNepalEvidence(textContent)) return restricted();
    return await respond(textContent, {
      intent: body.mode ?? "general",
      direct: textContent,
      facts: [],
      uncertainty: "No saved trip or live data was consulted.",
      next:
        body.mode === "planning"
          ? "Open the planner to verify costs."
          : "Verify time-sensitive details directly.",
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025")
      return NextResponse.json({ error: "limit_reached" }, { status: 403 });
    if (error instanceof Conflict) return failure(error);
    return NextResponse.json(
      { error: "Conversation unavailable. You can still ask about saved trip details." },
      { status: 503 },
    );
  }
}
