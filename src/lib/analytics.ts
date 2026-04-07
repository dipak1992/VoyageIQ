import { prisma } from "@/lib/prisma";

// Fire-and-forget analytics — never block the request
export function track(event: string, userId?: string | null, metadata?: Record<string, unknown>) {
  prisma.analyticsEvent
    .create({
      data: {
        event,
        userId: userId || undefined,
        metadata: metadata ? (metadata as object) : undefined,
      },
    })
    .catch(() => {}); // silently fail — analytics should never break the app
}

// Event names
export const EVENTS = {
  // Auth funnel
  SIGNUP: "signup",
  LOGIN: "login",
  EMAIL_VERIFIED: "email_verified",
  GOOGLE_AUTH: "google_auth",

  // Core funnel
  TRIP_GENERATED: "trip_generated",
  TRIP_VIEWED: "trip_viewed",
  TRIP_SAVED: "trip_saved",
  TRIP_SHARED: "trip_shared",
  TRIP_PDF_DOWNLOADED: "trip_pdf_downloaded",

  // Features
  SNAP_TRIP_UPLOAD: "snap_trip_upload",
  MAYA_CHAT: "maya_chat",
  COLLABORATOR_INVITED: "collaborator_invited",
  NOTE_ADDED: "note_added",

  // Monetization
  UPGRADE_CLICKED: "upgrade_clicked",
  CHECKOUT_STARTED: "checkout_started",
  SUBSCRIPTION_ACTIVATED: "subscription_activated",
  TRIP_CREDIT_PURCHASED: "trip_credit_purchased",
} as const;
