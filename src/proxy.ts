import {enabled} from "./lib/flights/config";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requiredEnvironment } from "./lib/environment";

export function proxy(req: NextRequest) {
  const env = requiredEnvironment();
  function canonical(response:NextResponse) {
    const {pathname,searchParams}=req.nextUrl;
    if (pathname==="/check" || pathname==="/check/" || (pathname==="/plan/check" &&
      [...searchParams.keys()].some(k=>k!=="_rsc"))) {
      return new NextResponse(null,{status:308,headers:{Location:new URL("/plan/check",env.origin).href,"Cache-Control":"private, no-store",
        "X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer"}});
    }
    return response;
  }
  if (/^\/flights\/?$/.test(req.nextUrl.pathname) && !enabled()) {
    return new NextResponse("Page unavailable", {status:404, headers:{
      "Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer"
    }});
  }
  if (env.production) return canonical(NextResponse.next());
  const response = NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    response.headers.set("X-SnapTrip-Environment", env.name);
    response.headers.set("X-SnapTrip-AI-Mode", env.ai);
  }
  if (env.local) return canonical(response);
  const headers = { "X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "private, no-store" };
  if (env.ai === "synthetic" && process.env.VERCEL &&
      (process.env.VERCEL_ENV !== "preview" || env.origin !== "https://snaptrip-staging-796df31.vercel.app" ||
       createHash("sha256").update(new URL(env.database).hostname).digest("hex") !==
         "3d686aa09c890fcae4f7d574519cfc8e75c9839f84c5f57774ff167336a6b743"))
    return new NextResponse(null, { status: 503, headers });
  // Only this deployment's generated Preview URL may be smoked before
  // the dedicated alias moves. Both protection layers still apply.
  const host=req.headers.get("host");
  const candidate=env.staging && env.ai==="synthetic" && process.env.VERCEL_ENV==="preview" &&
    host===process.env.VERCEL_URL && /^snaptripai-staging-[a-z0-9]+-dipak1992s-projects\.vercel\.app$/.test(host??"");
  // Candidate journeys are confined to the generated host, synthetic Preview,
  // existing project/database pins above and both independent access controls.
  const verificationPost = req.method==="POST" && [
    "/api/auth/login","/api/auth/logout","/api/trip/check","/api/trip/check/save",
    "/api/trip/generate","/api/trip/customize","/api/trip/regenerate",
  ].includes(req.nextUrl.pathname);
  if (candidate ? (!(["GET","HEAD"].includes(req.method) || verificationPost) ||
      req.nextUrl.pathname==="/api/stripe/webhook") : host !== new URL(env.origin).host)
    return new NextResponse(null, { status: 404, headers });
  // Only the signed handler may receive provider requests without browser credentials.
  if (req.nextUrl.pathname !== "/api/stripe/webhook" || req.method !== "POST") {
    const expected = Buffer.from("Basic " + Buffer.from("snaptrip:" + env.gate).toString("base64"));
    const value = Buffer.from(req.headers.get("authorization") ?? "");
    if (value.length !== expected.length || !timingSafeEqual(value, expected))
      return new NextResponse(null, { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="SnapTrip staging"' } });
  }
  if (req.nextUrl.pathname === "/robots.txt")
    return new NextResponse("User-agent: *\nDisallow: /\n", { headers });
  for (const [key,value] of Object.entries(headers)) response.headers.set(key,value);
  return canonical(response);
}
