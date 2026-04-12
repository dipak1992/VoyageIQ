import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          background: "linear-gradient(135deg, #f59e0b, #f43f5e, #7c3aed)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Mountain silhouette — three Himalayan peaks */}
          <path
            d="M2 20 L7.5 13 L10 16 L12 9 L14 16 L16.5 13 L22 20 Z"
            fill="white"
            fillOpacity="0.95"
          />
          {/* Snow cap */}
          <path d="M12 9 L10.2 13 L13.8 13 Z" fill="white" />
          {/* Rising sun */}
          <circle cx="18.5" cy="7" r="2" fill="#FDE68A" fillOpacity="0.95" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
