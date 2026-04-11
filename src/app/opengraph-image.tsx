import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SnapTrip — Snap a Photo. Get a Trip Plan.";

export default function OGImage() {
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
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background glow blobs */}
        <div
          style={{
            position: "absolute",
            top: -80,
            left: -80,
            width: 400,
            height: 400,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(124,58,237,0.25) 0%, transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -60,
            right: -60,
            width: 360,
            height: 360,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(236,72,153,0.2) 0%, transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "50%",
            right: 100,
            width: 300,
            height: 300,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%)",
          }}
        />

        {/* Brand pill top */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 999,
            padding: "8px 20px",
            marginBottom: 32,
          }}
        >
          {/* Camera icon */}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="6" width="20" height="14" rx="3" stroke="#a78bfa" strokeWidth="2" />
            <circle cx="12" cy="13" r="4" stroke="#a78bfa" strokeWidth="2" />
            <circle cx="12" cy="13" r="1.5" fill="#a78bfa" />
            <path d="M7 6V4.5C7 4.22 7.22 4 7.5 4H10L11 6" stroke="#a78bfa" strokeWidth="1.5" />
            <circle cx="18" cy="9" r="1" fill="#FCD34D" />
          </svg>
          <span style={{ color: "#c4b5fd", fontSize: 16, fontWeight: 600, letterSpacing: "0.05em" }}>
            SNAPTRIPAI.COM
          </span>
        </div>

        {/* Main headline */}
        <div
          style={{
            fontSize: 72,
            fontWeight: 900,
            color: "white",
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <span>Snap a Photo.</span>
          <span
            style={{
              background: "linear-gradient(90deg, #f472b6, #a78bfa, #60a5fa)",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Get a Trip Plan.
          </span>
        </div>

        {/* Subheadline */}
        <p
          style={{
            fontSize: 22,
            color: "#94a3b8",
            marginTop: 20,
            textAlign: "center",
            maxWidth: 640,
            lineHeight: 1.5,
          }}
        >
          Upload any travel photo — AI builds your full itinerary, budget &amp; hotels in seconds.
        </p>

        {/* Flow visual */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 0,
            marginTop: 44,
          }}
        >
          {/* Step 1 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                background: "linear-gradient(135deg, #7c3aed, #ec4899)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 34,
              }}
            >
              📸
            </div>
            <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
              Any photo
            </span>
          </div>

          {/* Arrow */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "0 20px",
              paddingBottom: 22,
            }}
          >
            <svg width="40" height="16" viewBox="0 0 40 16" fill="none">
              <path d="M0 8 H34 M28 2 L36 8 L28 14" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>

          {/* Step 2 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                background: "linear-gradient(135deg, #2563eb, #7c3aed)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 34,
              }}
            >
              ✨
            </div>
            <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
              AI detects place
            </span>
          </div>

          {/* Arrow */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "0 20px",
              paddingBottom: 22,
            }}
          >
            <svg width="40" height="16" viewBox="0 0 40 16" fill="none">
              <path d="M0 8 H34 M28 2 L36 8 L28 14" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>

          {/* Step 3 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                background: "linear-gradient(135deg, #059669, #0ea5e9)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 34,
              }}
            >
              🗺️
            </div>
            <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
              Full trip plan
            </span>
          </div>
        </div>

        {/* Trust strip */}
        <div
          style={{
            position: "absolute",
            bottom: 32,
            display: "flex",
            gap: 36,
            alignItems: "center",
          }}
        >
          {["77+ Countries", "Free to try", "No signup needed"].map((item) => (
            <div
              key={item}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                color: "#475569",
                fontSize: 15,
              }}
            >
              <div
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  background: "#7c3aed",
                }}
              />
              {item}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
