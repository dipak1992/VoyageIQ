import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Compass, Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="relative mb-6">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-50">
          <Compass className="h-12 w-12 text-blue-300 animate-[spin_8s_linear_infinite]" />
        </div>
        <span className="absolute -bottom-1 -right-1 text-4xl">🗺️</span>
      </div>

      <h1 className="text-4xl font-extrabold text-slate-900">
        Lost in transit
      </h1>
      <p className="mt-3 max-w-md text-slate-500">
        This page doesn&apos;t exist — but your next adventure does.
        Let&apos;s get you back on track.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/dashboard">
          <Button size="lg">
            <Search className="mr-2 h-4 w-4" />
            Explore Destinations
          </Button>
        </Link>
        <Link href="/">
          <Button variant="outline" size="lg">
            <Home className="mr-2 h-4 w-4" />
            Back to Home
          </Button>
        </Link>
      </div>

      <p className="mt-10 text-xs text-slate-400">
        Error 404 — Page not found
      </p>
    </div>
  );
}
