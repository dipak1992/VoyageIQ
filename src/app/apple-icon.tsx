import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 180,
          height: 180,
          borderRadius: 36,
          background: "linear-gradient(135deg, #2563eb, #7c3aed, #ec4899)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          width="100"
          height="100"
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
    ),
    { ...size }
  );
}
