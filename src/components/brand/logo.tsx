"use client";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  className?: string;
}

export function Logo({ size = "md", showText = true, className = "" }: LogoProps) {
  const sizes = {
    sm: { icon: "h-7 w-7", text: "text-lg", inner: "h-3.5 w-3.5" },
    md: { icon: "h-9 w-9", text: "text-xl", inner: "h-[18px] w-[18px]" },
    lg: { icon: "h-12 w-12", text: "text-2xl", inner: "h-6 w-6" },
  };

  const s = sizes[size];

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className={`${s.icon} relative flex items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-violet-600 to-pink-500 shadow-md shadow-blue-500/20`}>
        {/* Camera shutter / globe hybrid icon */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={s.inner}
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Camera body */}
          <rect x="2" y="6" width="20" height="14" rx="3" stroke="white" strokeWidth="1.8" fill="none" />
          {/* Lens */}
          <circle cx="12" cy="13" r="4" stroke="white" strokeWidth="1.8" fill="none" />
          {/* Lens inner */}
          <circle cx="12" cy="13" r="1.5" fill="white" />
          {/* Flash */}
          <path d="M7 6V4.5C7 4.22 7.22 4 7.5 4H10L11 6" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
          {/* Location pin dot */}
          <circle cx="18" cy="9" r="1" fill="#FCD34D" />
        </svg>
      </div>
      {showText && (
        <div className="flex items-baseline gap-0">
          <span className={`${s.text} font-extrabold tracking-tight`}>
            <span className="text-slate-900">Snap</span>
            <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">Trip</span>
          </span>
        </div>
      )}
    </div>
  );
}
