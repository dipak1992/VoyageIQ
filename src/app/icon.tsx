import { environment } from "@/lib/environment";
import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  if (!environment().production) return new ImageResponse(
    <svg width={size.width} height={size.height} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="#fcfbf9"/>
      <path d="M24 7H12a4.5 4.5 0 0 0 0 9h8a4.5 4.5 0 0 1 0 9h-8" stroke="#0b5a63" strokeWidth="4"/>
      <circle cx="8" cy="25" r="3.5" stroke="#0b5a63" strokeWidth="3"/>
      <circle cx="24" cy="7" r="4.5" fill="#e4604b"/>
    </svg>, size);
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
