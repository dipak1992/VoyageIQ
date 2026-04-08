import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SnapTrip — AI Travel Planner";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #1e1b4b 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        {/* Logo icon */}
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: 20,
            background: "linear-gradient(135deg, #2563eb, #7c3aed, #ec4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
          }}
        >
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="2" y="6" width="20" height="14" rx="3" stroke="white" strokeWidth="1.5" />
            <circle cx="12" cy="13" r="4" stroke="white" strokeWidth="1.5" />
            <circle cx="12" cy="13" r="1.5" fill="white" />
            <path d="M7 6V4.5C7 4.22 7.22 4 7.5 4H10L11 6" stroke="white" strokeWidth="1.2" />
            <circle cx="18" cy="9" r="1" fill="#FCD34D" />
          </svg>
        </div>

        {/* Brand name */}
        <div style={{ display: "flex", alignItems: "baseline", gap: 0 }}>
          <span
            style={{
              fontSize: 64,
              fontWeight: 800,
              color: "white",
              letterSpacing: "-0.02em",
            }}
          >
            Snap
          </span>
          <span
            style={{
              fontSize: 64,
              fontWeight: 800,
              background: "linear-gradient(90deg, #60a5fa, #a78bfa)",
              backgroundClip: "text",
              color: "transparent",
              letterSpacing: "-0.02em",
            }}
          >
            Trip
          </span>
        </div>

        {/* Tagline */}
        <p
          style={{
            fontSize: 24,
            color: "#94a3b8",
            marginTop: 12,
            letterSpacing: "0.01em",
          }}
        >
          AI-Powered Travel Planning — Your next adventure starts here
        </p>

        {/* Features */}
        <div
          style={{
            display: "flex",
            gap: 32,
            marginTop: 40,
          }}
        >
          {["Personalized Itineraries", "Budget Breakdowns", "Photo-to-Trip AI"].map(
            (f) => (
              <div
                key={f}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: "#cbd5e1",
                  fontSize: 16,
                }}
              >
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    background: "#7c3aed",
                  }}
                />
                {f}
              </div>
            )
          )}
        </div>

        {/* URL */}
        <p
          style={{
            position: "absolute",
            bottom: 28,
            fontSize: 16,
            color: "#475569",
          }}
        >
          snaptripai.com
        </p>
      </div>
    ),
    { ...size }
  );
}
