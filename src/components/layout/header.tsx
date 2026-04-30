"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Camera,
  ChevronDown,
  Globe,
  LogOut,
  Menu,
  Sparkles,
  User,
  Map,
  CreditCard,
  Settings,
  Compass,
  Mountain,
  Bookmark,
} from "lucide-react";
import { useEffect, useState, useRef, useCallback } from "react";

// ─── Nav items ────────────────────────────────────────────────────
const NAV_ITEMS = [
  { label: "Destinations", href: "/explore", icon: Globe },
  { label: "Snap Trip", href: "/snap-trip", icon: Camera },
  { label: "Pricing", href: "/pricing", icon: CreditCard },
] as const;

const LOGGED_IN_NAV = [
  { label: "Destinations", href: "/explore", icon: Globe },
  { label: "Snap Trip", href: "/snap-trip", icon: Camera },
  { label: "My Trips", href: "/trips", icon: Bookmark },
] as const;

// ─── Avatar Dropdown ──────────────────────────────────────────────
function AvatarDropdown({
  user,
  onLogout,
}: {
  user: { name: string; email: string };
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-1.5 py-1.5 pr-3 hover:border-slate-300 hover:shadow-sm transition-all duration-200"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-[11px] font-bold text-white">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <span className="hidden text-sm font-medium text-slate-700 sm:inline">
          {user.name.split(" ")[0]}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-56 origin-top-right animate-in fade-in slide-in-from-top-2 duration-200 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-200/50 ring-1 ring-slate-900/[0.04]">
          <div className="px-3 py-2 border-b border-slate-100 mb-1">
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Compass className="h-4 w-4 text-slate-400" />
            Dashboard
          </Link>
          <Link
            href="/trips"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Map className="h-4 w-4 text-slate-400" />
            My Trips
          </Link>
          <Link
            href="/nepal"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Mountain className="h-4 w-4 text-slate-400" />
            Himalayan Treks
          </Link>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Settings className="h-4 w-4 text-slate-400" />
            Account Settings
          </Link>
          <div className="border-t border-slate-100 mt-1 pt-1">
            <button
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Mobile Nav Sheet ─────────────────────────────────────────────
function MobileNav({
  user,
  onLogout,
}: {
  user: { name: string; email: string } | null;
  onLogout: () => void;
}) {
  const pathname = usePathname();

  const allLinks = user
    ? [
        { label: "Dashboard", href: "/dashboard", icon: Compass },
        { label: "Destinations", href: "/explore", icon: Globe },
        { label: "Snap Trip", href: "/snap-trip", icon: Camera },
        { label: "My Trips", href: "/trips", icon: Bookmark },
        { label: "Himalayan Treks", href: "/nepal", icon: Mountain },
        { label: "Pricing", href: "/pricing", icon: CreditCard },
        { label: "Account", href: "/account", icon: Settings },
      ]
    : [
        { label: "Destinations", href: "/explore", icon: Globe },
        { label: "Snap Trip", href: "/snap-trip", icon: Camera },
        { label: "Himalayan Treks", href: "/nepal", icon: Mountain },
        { label: "Pricing", href: "/pricing", icon: CreditCard },
      ];

  return (
    <Sheet>
      <SheetTrigger
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-[18px] w-[18px] text-slate-700" />
      </SheetTrigger>
      <SheetContent side="right" className="w-[300px] sm:w-[340px] p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-slate-100">
          <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
          <Logo size="sm" />
        </SheetHeader>

        <nav className="flex-1 overflow-y-auto px-4 py-4">
          <div className="space-y-1">
            {allLinks.map(({ label, href, icon: Icon }) => {
              const isActive = pathname === href || pathname.startsWith(href + "/");
              return (
                <SheetClose key={href} render={<Link href={href} />}>
                  <span
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium transition-colors ${
                      isActive
                        ? "bg-violet-50 text-violet-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className={`h-[18px] w-[18px] ${isActive ? "text-violet-500" : "text-slate-400"}`} />
                    {label}
                  </span>
                </SheetClose>
              );
            })}
          </div>
        </nav>

        <SheetFooter className="px-4 pb-6 pt-4 border-t border-slate-100">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 px-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                </div>
              </div>
              <SheetClose
                render={<Link href="/dashboard" />}
                className="block"
              >
                <span className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/30 transition-all">
                  <Sparkles className="h-4 w-4" />
                  New Trip
                </span>
              </SheetClose>
              <button
                onClick={onLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Log Out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <SheetClose render={<Link href="/auth/signup" />} className="block">
                <span className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/30 transition-all">
                  <Sparkles className="h-4 w-4" />
                  Start Planning — Free
                </span>
              </SheetClose>
              <SheetClose render={<Link href="/auth/login" />} className="block">
                <span className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
                  Log In
                </span>
              </SheetClose>
            </div>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ─── Announcement Bar ─────────────────────────────────────────────
function AnnouncementBar() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && sessionStorage.getItem("promo_dismissed")) {
      setDismissed(true);
    }
  }, []);

  if (dismissed) return null;

  return (
    <div className="relative bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 text-white text-center text-[13px] font-medium py-2 px-4">
      <span className="inline-flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Limited time:</span> Get <strong className="font-bold">40% off Pro</strong> — plan unlimited trips this summer
        <Link href="/pricing?offer=summer" className="ml-2 underline underline-offset-2 hover:no-underline font-semibold">
          Claim offer →
        </Link>
      </span>
      <button
        onClick={() => {
          setDismissed(true);
          sessionStorage.setItem("promo_dismissed", "1");
        }}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/70 hover:text-white transition-colors"
        aria-label="Dismiss"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// ─── Main Header ──────────────────────────────────────────────────
export function Header() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll(); // check initial state
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navItems = user ? LOGGED_IN_NAV : NAV_ITEMS;

  return (
    <>
      {/* Promotional announcement bar */}
      {!scrolled && <AnnouncementBar />}
      <header
        className={`sticky top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/92 shadow-[0_1px_3px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.02)] backdrop-blur-xl"
            : "bg-white/60 backdrop-blur-md"
        }`}
      >
        <div className={`mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 transition-all duration-300 ${scrolled ? "h-[60px]" : "h-[72px]"}`}>
        {/* ── Left: Logo ── */}
        <Link href={user ? "/dashboard" : "/"} className="shrink-0 group">
          <Logo size="md" className="transition-transform duration-300 group-hover:scale-[1.02]" />
        </Link>

        {/* ── Center: Desktop Nav ── */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={`group/nav relative flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[14px] font-medium transition-colors duration-200 ${
                  isActive
                    ? "text-slate-900"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label === "Snap Trip" && (
                  <Camera className="h-3.5 w-3.5" />
                )}
                {label}
                {/* Hover underline animation (slides in from left) */}
                <span
                  className={`absolute bottom-1 left-3.5 right-3.5 h-[2px] rounded-full bg-violet-500 transition-transform duration-250 origin-left ${
                    isActive ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* ── Right: Actions ── */}
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              {/* New Trip CTA (desktop) */}
              <Link href="/dashboard" className="hidden sm:inline-flex">
                <Button
                  size="sm"
                  className="h-9 px-4 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold text-[13px] shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/25 hover:-translate-y-[1px] transition-all duration-200"
                >
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                  New Trip
                </Button>
              </Link>
              {/* Avatar dropdown (desktop) */}
              <div className="hidden lg:block">
                <AvatarDropdown user={user} onLogout={logout} />
              </div>
            </>
          ) : (
            <>
              {/* Login (desktop) */}
              <Link href="/auth/login" className="hidden sm:inline-flex">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 px-4 text-[13px] font-medium text-slate-600 hover:text-slate-900"
                >
                  Log In
                </Button>
              </Link>
              {/* Primary CTA (desktop) */}
              <Link href="/auth/signup" className="hidden sm:inline-flex">
                <Button
                  size="sm"
                  className="h-9 px-4 sm:h-10 sm:px-5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold text-[13px] sm:text-[14px] shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/25 hover:-translate-y-[1px] transition-all duration-200"
                >
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                  Start Planning
                </Button>
              </Link>
            </>
          )}

          {/* Mobile hamburger */}
          <MobileNav user={user} onLogout={logout} />
        </div>
      </div>
      </header>
    </>
  );
}
