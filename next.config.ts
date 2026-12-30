import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["exifr"],
  experimental: {
    viewTransition: true,
    cpus: 2,
  },
  turbopack: {
    root: process.cwd(),
  },
  images: {
    qualities:[60,75],
    remotePatterns: [],
  },
  async headers() {
    const sensitive = [
      "api", "flights", "trip", "trips", "account", "auth", "dashboard", "shared", "notifications",
      "chat", "budget", "bucket-list", "snap-trip", "plan",
    ];
    return sensitive.map(path => ({
      source: `/${path}/:path*`,
      headers: [
        { key: "Cache-Control", value: "private, no-store" },
        ...(path === "snap-trip" ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }]),
        { key: "Referrer-Policy", value: "no-referrer" },
      ],
    }));
  },
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
