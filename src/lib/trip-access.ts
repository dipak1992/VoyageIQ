import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

// A bookmark is never an access grant. Orphaned records are inaccessible.
export function tripScope(userId: string, permission: "read" | "edit" | "owner" = "read"): Prisma.TripWhereInput {
  if (permission === "owner") return { userId };
  const roles = permission === "edit" ? ["editor"] : ["editor", "viewer"];
  return {
    userId: { not: null },
    OR: [{ userId }, { collaborators: { some: { userId, role: { in: roles } } } }],
  };
}

export async function canAccess(userId: string, id: unknown, permission: Parameters<typeof tripScope>[1], slug?: unknown) {
  // Legacy bookmarks, notes and collaborations cannot modify a synthetic version.
  if (typeof id !== "string" || !id || id.startsWith("check-st4b-") || (slug != null && typeof slug !== "string")) return false;
  return !!await prisma.trip.findFirst({
    where: {
      id, ...tripScope(userId, permission),
      ...(typeof slug === "string" ? { destinations: { some: { destinationSlug: slug } } } : {}),
    },
    select: { id: true },
  });
}
