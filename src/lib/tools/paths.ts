export const paths = {
  trip: "/trip-budget-calculator",
  family: "/family-vacation-cost-calculator",
  daily: "/daily-travel-budget-calculator",
  split: "/trip-cost-splitter",
  savings: "/travel-savings-calculator",
} as const;
export type Tool = keyof typeof paths;
export const toolPages: string[] = ["/tools", ...Object.values(paths)];
