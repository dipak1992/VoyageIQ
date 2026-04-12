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
            background: "radial-gradient(circle, rgba(245,158,11,0.15) 0%, transparent 70%)",
          }}
        />

        {/* Brand pill with new logo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 999,
            padding: "10px 24px",
            marginBottom: 36,
          }}
        >
          {/* Logo icon — Himalayan peaks in circle */}
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #f59e0b, #f43f5e, #7c3aed)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M2 20 L7.5 13 L10 16 L12 9 L14 16 L16.5 13 L22 20 Z"
                fill="white"
                fillOpacity="0.95"
              />
              <path d="M12 9 L10.2 13 L13.8 13 Z" fill="white" />
              <circle cx="18.5" cy="7" r="2" fill="#FDE68A" fillOpacity="0.95" />
            </svg>
          </div>
          <span style={{ color: "#e2d6f8", fontSize: 18, fontWeight: 700, letterSpacing: "0.04em" }}>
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
              background: "linear-gradient(90deg, #f59e0b, #f472b6, #a78bfa)",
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
                background: "linear-gradient(135deg, #f59e0b, #f43f5e)",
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
                background: "linear-gradient(135deg, #f43f5e, #7c3aed)",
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
                  background: "linear-gradient(135deg, #f59e0b, #7c3aed)",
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
