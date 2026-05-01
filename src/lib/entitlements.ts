export type PlanFields = {
  plan: string | null;
  isPremium: boolean | null;
  planExpiresAt?: Date | string | null;
};

export function hasActivePremiumAccess(user: PlanFields, now = new Date()): boolean {
  const expiresAt = user.planExpiresAt ? new Date(user.planExpiresAt) : null;
  const activePlan = user.plan === "pro" && (!expiresAt || expiresAt > now);
  const lifetimePremium = !!user.isPremium && user.plan !== "pro";
  return activePlan || lifetimePremium;
}
