import Image from "next/image";
import { cn } from "@/lib/utils";
import type { PlaceKey } from "../contracts";
import { photos } from "../assets/photos";

/** Destination illustration with a stable box and an honest fallback when there is no photo of the place. */
export function PlacePhoto({
  photo,
  name,
  sizes,
  eager,
  className,
  decorative,
  focus,
}: {
  photo?: PlaceKey;
  name: string;
  sizes: string;
  eager?: boolean;
  className?: string;
  decorative?: boolean;
  /** Replaces the photo’s own focus where something covers part of the frame. */
  focus?: string;
}) {
  const p = photo && photos[photo];
  if (!p)
    return (
      <div
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : name}
        className={cn("relative flex items-end overflow-hidden bg-sea-deep", className)}
      >
        {/* No photo of this place, so the route from the logo stands in. Never a photo of somewhere else. */}
        <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" fill="none" className="absolute inset-0 size-full">
          <path d="M-20 168H120a34 34 0 0 0 0-68h-6a34 34 0 0 1 0-68H420" stroke="#fff" strokeOpacity=".16" strokeWidth="5" />
          <circle cx="292" cy="32" r="8" className="fill-coral" />
        </svg>
      </div>
    );
  return (
    <div className={cn("relative overflow-hidden bg-sunk", className)}>
      <Image
        src={p.src}
        alt={decorative ? "" : `${p.alt}. ${p.place}.`}
        fill
        sizes={sizes}
        quality={60}
        unoptimized
        loading={eager?"eager":"lazy"}
        fetchPriority={eager?"high":"auto"}
        className="object-cover"
        style={{ objectPosition: focus ?? p.focus }}
      />
    </div>
  );
}
