import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OGImage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;

  // Fetch trip data for this share link
  const trip = await prisma.trip.findUnique({
    where: { shareId },
    include: {
      input: true,
      destinations: {
        include: { destination: true },
        orderBy: { rank: "asc" },
        take: 3,
      },
    },
  });

  // Fallback to generic OG if trip not found
  if (!trip || !trip.input || !trip.destinations.length) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            background: "linear-gradient(135deg, #0f172a 0%, #1e1035 40%, #0f172a 100%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <div style={{ fontSize: 64, fontWeight: 900, color: "white" }}>
            SnapTrip
          </div>
          <div style={{ fontSize: 24, color: "#94a3b8", marginTop: 12 }}>
            Travel Decision Hub
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const destNames = trip.destinations.map((d) => d.destination.name);
  const headline = destNames.join(" → ");
  const days = trip.input.days;
  const budget = trip.input.budget;
  const currency = trip.input.currency;
  const travelerType = trip.input.travelerType;
  const topDest = trip.destinations[0];
  const country = topDest.destination.country;
  const activities = trip.destinations.reduce(
    (sum, d) => sum + (d.daysAllocated || 0),
    0
  );

  // Pick a gradient based on continent
  const continent = topDest.destination.continent?.toLowerCase() || "";
  const gradients: Record<string, string[]> = {
    asia: ["#f59e0b", "#ef4444"],
    europe: ["#7c3aed", "#3b82f6"],
    "north america": ["#059669", "#0ea5e9"],
    "south america": ["#10b981", "#f59e0b"],
    africa: ["#f97316", "#dc2626"],
    oceania: ["#06b6d4", "#8b5cf6"],
  };
  const [gradStart, gradEnd] = gradients[continent] || ["#7c3aed", "#db2777"];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #0f172a 0%, #1e1035 40%, #0f172a 100%)",
          display: "flex",
          flexDirection: "column",
          fontFamily: "system-ui, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background glow blobs */}
        <div
          style={{
            position: "absolute",
            top: -100,
            left: -100,
            width: 500,
            height: 500,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${gradStart}33 0%, transparent 70%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -80,
            right: -80,
            width: 400,
            height: 400,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${gradEnd}33 0%, transparent 70%)`,
          }}
        />

        {/* Content */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "48px 56px",
            flex: 1,
          }}
        >
          {/* Brand */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: `linear-gradient(135deg, ${gradStart}, ${gradEnd})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M2 20 L7.5 13 L10 16 L12 9 L14 16 L16.5 13 L22 20 Z"
                  fill="white"
                  fillOpacity="0.95"
                />
                <circle cx="18.5" cy="7" r="2" fill="#FDE68A" fillOpacity="0.95" />
              </svg>
            </div>
            <span style={{ color: "#94a3b8", fontSize: 16, fontWeight: 600, letterSpacing: "0.05em" }}>
              SNAPTRIPAI.COM
            </span>
          </div>

          {/* Destination headline */}
          <div
            style={{
              marginTop: 40,
              fontSize: headline.length > 30 ? 52 : 64,
              fontWeight: 900,
              color: "white",
              letterSpacing: "-0.03em",
              lineHeight: 1.1,
              display: "flex",
              flexWrap: "wrap",
            }}
          >
            {headline}
          </div>

          {/* Country subtitle */}
          <div
            style={{
              marginTop: 16,
              fontSize: 24,
              color: "#94a3b8",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {country}
          </div>

          {/* Spacer */}
          <div style={{ flex: 1, display: "flex" }} />

          {/* Stats row */}
          <div
            style={{
              display: "flex",
              gap: 32,
              alignItems: "center",
            }}
          >
            {/* Days */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
                DURATION
              </span>
              <span style={{ color: "white", fontSize: 28, fontWeight: 800 }}>
                {days} days
              </span>
            </div>

            {/* Divider */}
            <div
              style={{
                width: 1,
                height: 48,
                background: "rgba(255,255,255,0.1)",
              }}
            />

            {/* Budget */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
                BUDGET
              </span>
              <span style={{ color: "white", fontSize: 28, fontWeight: 800 }}>
                {currency === "USD" ? "$" : currency}{" "}
                {budget.toLocaleString()}
              </span>
            </div>

            {/* Divider */}
            <div
              style={{
                width: 1,
                height: 48,
                background: "rgba(255,255,255,0.1)",
              }}
            />

            {/* Traveler type */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
                STYLE
              </span>
              <span
                style={{
                  color: "white",
                  fontSize: 28,
                  fontWeight: 800,
                  textTransform: "capitalize",
                }}
              >
                {travelerType}
              </span>
            </div>

            {/* Divider */}
            <div
              style={{
                width: 1,
                height: 48,
                background: "rgba(255,255,255,0.1)",
              }}
            />

            {/* Destinations count */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
                DESTINATIONS
              </span>
              <span style={{ color: "white", fontSize: 28, fontWeight: 800 }}>
                {trip.destinations.length}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom gradient bar */}
        <div
          style={{
            height: 6,
            width: "100%",
            background: `linear-gradient(90deg, ${gradStart}, ${gradEnd})`,
          }}
        />
      </div>
    ),
    { ...size }
  );
}
