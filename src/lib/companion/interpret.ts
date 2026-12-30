import { z } from "zod";
import { aiTextRequest, AI_MODEL_FAST } from "../ai/client";
import { capabilities } from "./capabilities";
import { answer, type question } from "./maya";
import type { Loaded } from "./workspace";

const intents = {
  affordability: "Can we afford this?",
  expenses: "What expenses are missing?",
  payments: "What have we paid?",
  priority: "What should we book first?",
  pace: "Is the itinerary too busy?",
  departure: "When should we leave?",
  tomorrow: "What are we doing tomorrow?",
  reservations: "Which reservations would be affected?",
} as const;
type Intent = keyof typeof intents;

// Never send a snapshot, transcript, booking reference, or database identifier.
// Interpret a question only after a single-turn choice. The model can select
// a read-only handler, never supply a fact, a monetary value or an edit.
export async function interpret(w: Loaded, q: z.infer<typeof question>, now: Date) {
  const local = answer(w, q, now);
  if (
    local.intent !== "unknown" ||
    local.direct.includes("live conditions") ||
    q.interpretConsent !== "question-only-v1" ||
    !capabilities().maya ||
    q.question.length > 320 ||
    /[@\d:/]|\b(passport|reference|confirmation|address|card|email|phone|ticket|password)\b/i.test(q.question)
  )
    return local;
  try {
    const label = (
      await aiTextRequest(
        "Classify one travel question. Return only one of " +
          Object.keys(intents).join(", ") +
          " or unknown. Do not answer the question.",
        q.question,
        { maxTokens: 40, model: AI_MODEL_FAST },
      )
    ).trim();
    if (Object.hasOwn(intents, label)) return answer(w, { ...q, question: intents[label as Intent] }, now);
  } catch {
    /* Keep the local clarification on timeouts and invalid output. */
  }
  return local;
}
