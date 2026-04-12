import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { NEPAL_TREKS } from "@/lib/nepal/treks";

// Simple in-memory rate limiter (per IP, 5 requests per 10 minutes)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { trekId, name, email, travelers, preferredDates, budgetUSD, message, source } = body;

    // Validation
    if (!trekId || !name || !email) {
      return NextResponse.json(
        { error: "Missing required fields: trekId, name, email" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    // Validate trek exists
    const trek = NEPAL_TREKS.find((t) => t.id === trekId);
    if (!trek) {
      return NextResponse.json(
        { error: "Invalid trek ID" },
        { status: 400 }
      );
    }

    // Sanitize inputs
    const sanitizedName = name.trim().slice(0, 100);
    const sanitizedEmail = email.trim().toLowerCase().slice(0, 200);
    const sanitizedMessage = message?.trim().slice(0, 1000) ?? null;
    const sanitizedDates = preferredDates?.trim().slice(0, 100) ?? null;

    const inquiry = await prisma.trekInquiry.create({
      data: {
        trekId: trek.id,
        trekName: trek.name,
        name: sanitizedName,
        email: sanitizedEmail,
        travelers: Math.min(Math.max(travelers ?? 1, 1), 20),
        preferredDates: sanitizedDates,
        budgetUSD: budgetUSD ? Math.min(Math.max(budgetUSD, 100), 50000) : null,
        message: sanitizedMessage,
        source: source ?? "website",
      },
    });

    return NextResponse.json({
      success: true,
      id: inquiry.id,
      message: `Your inquiry for ${trek.name} has been submitted. A local guide will contact you within 24 hours.`,
    });
  } catch (error) {
    console.error("Trek inquiry error:", error);
    return NextResponse.json(
      { error: "Failed to submit inquiry. Please try again." },
      { status: 500 }
    );
  }
}
