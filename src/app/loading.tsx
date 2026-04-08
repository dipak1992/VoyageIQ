export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <div className="relative">
        {/* Ping ring */}
        <div className="absolute inset-0 animate-ping rounded-xl bg-blue-200 opacity-20" />
        {/* Logo icon */}
        <div className="relative flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-violet-600 to-pink-500 shadow-lg shadow-blue-500/20">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-7 w-7"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="2" y="6" width="20" height="14" rx="3" stroke="white" strokeWidth="1.8" />
            <circle cx="12" cy="13" r="4" stroke="white" strokeWidth="1.8" />
            <circle cx="12" cy="13" r="1.5" fill="white" />
            <path d="M7 6V4.5C7 4.22 7.22 4 7.5 4H10L11 6" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="18" cy="9" r="1" fill="#FCD34D" />
          </svg>
        </div>
      </div>
      <div className="flex items-baseline gap-0">
        <span className="text-lg font-extrabold tracking-tight text-slate-900">Snap</span>
        <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">Trip</span>
      </div>
    </div>
  );
}
