"use client";
import {useAvailability} from "@/components/availability";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Camera, CircleUserRound, Compass, House, Luggage, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "../brand/logo";
import { ButtonLink } from "../ui/button";
import { Dialog } from "../ui/dialog";

export interface ShellUser {
  name: string;
}
/** Existing URLs only, except /check and /tools (see the navigation notes for ST-3B). */
const primary = [
  { href: "/plan/check", label: "Plan" },
  { href: "/explore", label: "Explore" },
  { href: "/tools", label: "Tools" },
];
const more = [
  ...primary.slice(0,1),
  { href: "/tools", label: "Travel tools" },
  { href: "/snap-trip", label: "Plan from a photo" },
  { href: "/nepal", label: "Nepal guides" },
  { href: "/pricing", label: "Pricing" },
];
const under = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export function SiteHeader({ user, journey }: { user: ShellUser | null; journey:boolean }) {
  const path = usePathname();
  const {flights}=useAvailability();
  return (
    <header className="no-print z-30 border-b border-line bg-paper md:sticky md:top-0 [@media(max-height:480px)]:static!">
      <div className="st-wrap flex min-h-14 flex-wrap items-center gap-x-8 md:min-h-[4.25rem] [@media(max-height:480px)]:max-lg:gap-x-2 [@media(max-height:480px)]:min-h-13!">
        <Link prefetch={false} href="/" className="-ml-1 rounded-control px-1 py-1" aria-label="SnapTrip home">
          <Logo journey={journey} />
        </Link>
        <nav aria-label="Main" className="hidden flex-1 gap-1 topnav:flex [@media(max-height:480px)]:max-lg:gap-0">
          {[...primary,...(flights?[{href:"/flights",label:"Flights"}]:[])].map(n => (
            <Link
              prefetch={false} key={n.href}
              href={n.href}
              aria-current={under(path, n.href) ? "page" : undefined}
              className="relative flex min-h-11 items-center whitespace-nowrap rounded-control px-3 font-medium [@media(max-height:480px)]:max-lg:px-2 text-ink-2 transition-colors hover:bg-sunk hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-1 aria-[current=page]:after:h-[3px] aria-[current=page]:after:bg-sea"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:gap-2">
          <Link
            prefetch={false} href="/trips"
            aria-current={under(path, "/trips") ? "page" : undefined}
            className="hidden min-h-11 items-center gap-2 whitespace-nowrap rounded-control px-3 font-medium text-ink-2 hover:bg-sunk hover:text-ink aria-[current=page]:text-ink md:flex topnav:flex [@media(max-height:480px)]:max-lg:px-2"
          >
            <Luggage aria-hidden className="size-5 max-md:hidden" />
            My Trips
          </Link>
          {user ? (
            <Link
              prefetch={false} href="/account"
              className="flex min-h-11 items-center gap-2 rounded-control px-2 font-medium text-ink-2 hover:bg-sunk hover:text-ink md:px-3"
            >
              <CircleUserRound aria-hidden className="size-6 md:size-5" />
              <span className="sr-only md:not-sr-only">Account</span>
            </Link>
          ) : (
            <ButtonLink href="/auth/login" prefetch={false} kind="secondary" size="sm">
              Sign in
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}

export function BottomNav({ user }: { user: ShellUser | null }) {
  const {photo,flights}=useAvailability();
  const path = usePathname(),
    [open, setOpen] = useState(false);
  // The menu link replaces the menu's own history entry, so it closes when the new page arrives.
  const [from, setFrom] = useState(path);
  if (from !== path) {
    setFrom(path);
    setOpen(false);
  }
  const items = [
    {
      href: "/",
      label: "Home",
      icon: House,
      on: path === "/" || under(path, "/plan/check") || under(path, "/plan") || under(path, "/dashboard"),
    },
    { href: "/explore", label: "Explore", icon: Compass, on: under(path, "/explore") || under(path, "/destinations") },
    { href: "/trips", label: "My Trips", icon: Luggage, on: under(path, "/trips") },
  ];
  const cell =
    "relative flex min-h-(--st-tabbar) flex-col items-center justify-center gap-0.5 rounded-control text-[0.8125rem] font-medium text-ink-2 [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:gap-2 aria-[current=page]:font-semibold aria-[current=page]:text-sea [&_svg]:size-[1.375rem]";
  return (
    <>
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] topnav:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2">
          {items.map(({ href, label, icon: Icon, on }) => (
            <Link prefetch={false} key={href} href={href} aria-current={on ? "page" : undefined} className={cell}>
              {on && <span aria-hidden className="absolute top-0 h-[3px] w-10 rounded-b bg-sea" />}
              <Icon aria-hidden />
              {label}
            </Link>
          ))}
          <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={cell}>
            <Menu aria-hidden />
            More
          </button>
        </div>
      </nav>
      {open && (
        <Dialog title="More" onClose={() => setOpen(false)}>
          <nav aria-label="More" className="-my-2 divide-y divide-line">
            {[
              ...(flights?[{href:"/flights",label:"Flights"}]:[]),
              ...more.filter(n=>photo || n.href!=="/snap-trip"),
              user ? { href: "/account", label: "Account and settings" } : { href: "/auth/login", label: "Sign in or create an account" },
            ].map(n => (
              <Link
                prefetch={false} key={n.href}
                href={n.href}
                replace
                onClick={() => {
                  if (path === n.href) setOpen(false);
                }}
                className="flex min-h-14 items-center text-lg font-medium hover:text-sea"
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </Dialog>
      )}
    </>
  );
}

export function SiteFooter({journey}:{journey:boolean}) {
  const {photo}=useAvailability();
  const groups = [
    [
      "Plan",
      [
        ["/plan/check", "Check my trip"],
        ["/chat", "Ask Maya"],
        ["/snap-trip", "Plan from a photo"],
        ["/tools", "Travel tools"],
      ],
    ],
    [
      "Explore",
      [
        ["/explore", "Destinations"],
        ["/destinations", "Destination guides"],
        ["/inspire", "Inspiration"],
        ["/nepal", "Nepal guides"],
        ["/blog", "Travel guides"],
      ],
    ],
    [
      "SnapTrip",
      [
        ["/about", "About"],
        ["/pricing", "Pricing"],
        ["/privacy", "Privacy"],
        ["/terms", "Terms"],
      ],
    ],
  ] as const;
  return (
    <footer className="no-print mt-14 border-t border-line bg-sunk pb-20 md:mt-20 md:pb-24 topnav:pb-0">
      <div className="st-wrap grid grid-cols-2 gap-x-6 gap-y-7 py-9 md:gap-y-9 md:py-12 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo journey={journey} />
          <p className="mt-3 max-w-[34ch] text-ink-2">Know what a trip takes before you book it.</p>
        </div>
        {groups.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2 className="font-semibold">{title}</h2>
            <ul className="mt-2">
              {links.filter(([href])=>photo || !["/chat","/snap-trip","/inspire"].includes(href)).map(([href, label]) => (
                <li key={href}>
                  <Link prefetch={false} href={href} className="flex min-h-9 items-center text-ink-2 hover:text-ink hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}

/** `focused` removes the footer on task screens. The bottom bar stays, so there is always a way out. */
export function SiteShell({
  user,
  children,
  focused,
  journey,
  banner,
}: {
  user: ShellUser | null;
  children: ReactNode;
  focused?: boolean;
  journey:boolean;
  banner?: ReactNode;
}) {
  return (
    <div className="st flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-ink px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      {banner}
      <SiteHeader user={user} journey={journey} />
      {/* Keep the footer below the viewport while streamed content resolves. */}
      <main id="main" tabIndex={-1} className={cn("flex-1 outline-none", focused ? "pb-28 lg:pb-16" : "min-h-dvh")}>
        {children}
      </main>
      {!focused && <SiteFooter journey={journey} />}
      <BottomNav user={user} />
    </div>
  );
}
export function PhotoLink() {
  if(!useAvailability().photo)return null;
  return (
    <ButtonLink href="/snap-trip" prefetch={false} kind="text" size="sm">
      <Camera aria-hidden />
      Add a photo
    </ButtonLink>
  );
}
