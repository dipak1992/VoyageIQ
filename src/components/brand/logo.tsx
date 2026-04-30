"use client";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  className?: string;
}

export function Logo({ size = "md", showText = true, className = "" }: LogoProps) {
  const sizes = {
    sm: { icon: "h-7 w-7",  text: "text-lg",  inner: "h-4 w-4"        },
    md: { icon: "h-9 w-9",  text: "text-xl",  inner: "h-[20px] w-[20px]" },
    lg: { icon: "h-12 w-12", text: "text-2xl", inner: "h-7 w-7"        },
  };

  const s = sizes[size];

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* ── Icon: circle · Himalayan sunrise over a camera lens ── */}
      <div
        className={`${s.icon} relative flex items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-violet-700 shadow-lg shadow-violet-500/30 transition-transform duration-300 hover:rotate-[5deg] hover:scale-105`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={s.inner}
        >
          {/* Lens aperture rings — subtle texture */}
          <circle cx="12" cy="13" r="10"  stroke="white" strokeWidth="0.6" strokeOpacity="0.18" fill="none" />
          <circle cx="12" cy="13" r="7.5" stroke="white" strokeWidth="0.5" strokeOpacity="0.12" fill="none" />

          {/* Mountain silhouette — three Himalayan peaks */}
          <path
            d="M2 20 L7.5 13 L10 16 L12 9 L14 16 L16.5 13 L22 20 Z"
            fill="white"
            fillOpacity="0.95"
          />

          {/* Snow cap on the summit */}
          <path
            d="M12 9 L10.2 13 L13.8 13 Z"
            fill="white"
          />

          {/* Horizon base line */}
          <line x1="2" y1="20" x2="22" y2="20" stroke="white" strokeWidth="0.5" strokeOpacity="0.25" />

          {/* Rising sun — golden orb upper-right */}
          <circle cx="18.5" cy="7" r="1.8" fill="#FDE68A" fillOpacity="0.95" />
          {/* Sun glow ring */}
          <circle cx="18.5" cy="7" r="3"   stroke="#FDE68A" strokeWidth="0.5" strokeOpacity="0.4" fill="none" />
        </svg>
      </div>

      {/* ── Wordmark ── */}
      {showText && (
        <span className={`${s.text} font-bold tracking-[-0.02em]`}>
          <span className="text-slate-900">Snap</span>
          <span className="bg-gradient-to-r from-rose-500 to-violet-600 bg-clip-text text-transparent">
            Trip
          </span>
        </span>
      )}
    </div>
  );
}
