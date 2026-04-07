import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Resend } from "resend";

// Cron endpoint: call this daily to send reminders for upcoming trips
// Protect with a secret key in production

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY || "");
  return _resend;
}
const FROM_EMAIL = process.env.FROM_EMAIL || "VoyageIQ <onboarding@resend.dev>";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export async function POST(req: NextRequest) {
  // Verify cron secret
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Find saved trips with seasons matching upcoming dates
    // Get all users with saved trips
    const savedTrips = await prisma.savedTrip.findMany({
      include: {
        user: { select: { email: true, name: true } },
        trip: {
          include: {
            input: true,
            destinations: {
              include: { destination: true },
              orderBy: { rank: "asc" },
            },
          },
        },
      },
      where: {
        createdAt: {
          // Only trips saved in the last 30 days (avoid spamming old saves)
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      },
    });

    let sent = 0;

    for (const saved of savedTrips) {
      if (!saved.trip.input || !saved.user.email) continue;

      const destNames = saved.trip.destinations
        .map((d) => d.destination.name)
        .join(", ");
      const country = saved.trip.input.destinationCountry || "your destination";
      const days = saved.trip.input.days;
      const season = saved.trip.input.season;

      // Check if the trip's season is coming up in 2-4 weeks
      const now = new Date();
      const month = now.getMonth();
      const seasonMonths: Record<string, number[]> = {
        spring: [2, 3, 4],
        summer: [5, 6, 7],
        fall: [8, 9, 10],
        winter: [11, 0, 1],
      };

      const upcomingMonths = seasonMonths[season] || [];
      const isUpcoming = upcomingMonths.includes(month) || upcomingMonths.includes((month + 1) % 12);

      if (!isUpcoming) continue;

      try {
        await getResend().emails.send({
          from: FROM_EMAIL,
          to: saved.user.email,
          subject: `Your ${country} trip is coming up! 🌍`,
          html: `
            <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
              <h2 style="color: #1e293b;">Hey ${saved.user.name || "traveler"}!</h2>
              <p style="color: #475569;">
                ${season.charAt(0).toUpperCase() + season.slice(1)} is here — perfect time for your
                <strong>${days}-day trip to ${country}</strong> visiting ${destNames}!
              </p>
              <p style="color: #475569;">Here's a quick packing tip based on your trip:</p>
              <ul style="color: #64748b;">
                <li>Check visa requirements for ${country}</li>
                <li>Book accommodations 2-3 weeks in advance</li>
                <li>Download offline maps for ${destNames}</li>
                <li>Notify your bank about international travel</li>
              </ul>
              <a href="${APP_URL}/trips" style="display: inline-block; background: #2563eb; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0;">
                View Your Trip
              </a>
              <p style="color: #94a3b8; font-size: 13px;">
                Happy travels!<br/>— The VoyageIQ Team
              </p>
            </div>
          `,
        });
        sent++;
      } catch {
        // Skip individual email failures
      }
    }

    return NextResponse.json({ sent, total: savedTrips.length });
  } catch (err) {
    console.error("Reminder error:", err);
    return NextResponse.json({ error: "Failed to send reminders" }, { status: 500 });
  }
}
