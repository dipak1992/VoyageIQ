"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Camera, LogOut, User } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href={user ? "/dashboard" : "/"}>
          <Logo size="md" />
        </Link>

        <nav className="flex items-center gap-3 sm:gap-5">
          {user ? (
            <>
              <Link href="/explore" className="hidden sm:inline text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors">
                Explore
              </Link>
              <Link href="/nepal" className="inline-flex items-center justify-center sm:gap-1 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-300 transition-all h-8 w-8 sm:w-auto sm:px-3 sm:py-1 text-xs font-bold text-emerald-700 whitespace-nowrap">
                <span className="text-base leading-none">🏔️</span>
                <span className="hidden sm:inline">Himalayan Treks</span>
              </Link>
              <Link href="/trips" className="hidden sm:inline text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors">
                My Trips
              </Link>
              <Link href="/snap-trip" className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-pink-600 transition-colors">
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Snap Trip</span>
              </Link>
              <div className="flex items-center gap-2 ml-1 border-l border-slate-200 pl-3">
                <Link href="/account" className="flex items-center gap-2 hover:opacity-80 transition-opacity" title="Account Settings">
                  <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-blue-100">
                    <User className="h-4 w-4 text-blue-600" />
                  </div>
                  <span className="hidden text-sm font-semibold text-slate-900 sm:inline">
                    {user.name.split(" ")[0]}
                  </span>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => logout()}
                  className="h-8 w-8 sm:h-9 sm:w-9 p-0 text-slate-400 hover:text-red-500"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <>
              <Link href="/explore" className="hidden sm:inline text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors">
                Explore
              </Link>
              <Link href="/nepal" className="inline-flex items-center justify-center sm:gap-1 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-300 transition-all h-8 w-8 sm:w-auto sm:px-3 sm:py-1 text-xs font-bold text-emerald-700 whitespace-nowrap">
                <span className="text-base leading-none">🏔️</span>
                <span className="hidden sm:inline">Himalayan Treks</span>
              </Link>
              <div className="flex items-center gap-1.5 ml-1 border-l border-slate-200 pl-3">
                <Link href="/auth/login">
                  <Button variant="ghost" size="sm" className="h-8 px-3 text-slate-600 font-medium text-sm">
                    Log In
                  </Button>
                </Link>
                <Link href="/auth/signup">
                  <Button size="sm" className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 font-medium text-sm">
                    Sign Up
                  </Button>
                </Link>
              </div>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
