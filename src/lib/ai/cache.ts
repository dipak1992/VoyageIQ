import { prisma } from "@/lib/prisma";
import crypto from "crypto";

const CACHE_TTL_HOURS = 24;

export function hashInput(input: Record<string, unknown>): string {
  // Normalize: sort keys, remove non-deterministic fields
  const normalized = JSON.stringify(input, Object.keys(input).sort());
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export async function getCachedResult<T>(
  inputHash: string,
  step: string
): Promise<T | null> {
  try {
    const cached = await prisma.aiCache.findUnique({
      where: { inputHash },
    });

    if (!cached) return null;
    if (cached.pipelineStep !== step) return null;
    if (cached.expiresAt < new Date()) {
      // Expired — clean up async
      prisma.aiCache.delete({ where: { id: cached.id } }).catch(() => {});
      return null;
    }

    return cached.result as T;
  } catch {
    return null;
  }
}

export function setCachedResult(
  inputHash: string,
  step: string,
  result: unknown,
  modelUsed: string,
  tokensUsed: number
): void {
  const expiresAt = new Date(Date.now() + CACHE_TTL_HOURS * 60 * 60 * 1000);

  prisma.aiCache
    .upsert({
      where: { inputHash },
      update: { result: result as object, expiresAt, modelUsed, tokensUsed },
      create: {
        inputHash,
        pipelineStep: step,
        result: result as object,
        modelUsed,
        tokensUsed,
        expiresAt,
      },
    })
    .catch(() => {}); // fire-and-forget
}
