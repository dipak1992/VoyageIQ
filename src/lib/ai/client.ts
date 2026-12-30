import { measured } from "@/lib/measurement/operations";
import OpenAI from "openai";

import { environment } from "../environment";
import { reserveRequest } from "./controls";
import type { TripInputData } from "@/types/trip";

const env = environment();
// The in-process demonstration transport never constructs a live SDK client.
const openai = env.ai === "synthetic" ? null : new OpenAI({
  timeout: env.timeout, maxRetries: 0, apiKey: env.provider || "disabled",
  baseURL: env.aiURL, project: null, organization: null,
});
export const AI_MODEL = env.model;
export const AI_MODEL_FAST = env.fastModel;

type TextInputContent =
  | { type: "input_text"; text: string }
  | { type: "input_image"; image_url: string; detail: "low" | "high" | "auto" | "original" };

function extractJson(text: string): string {
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch?.[1]) return fenceMatch[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) return text.slice(start, end + 1).trim();

  const arrStart = text.indexOf("[");
  const arrEnd = text.lastIndexOf("]");
  if (arrStart !== -1 && arrEnd !== -1 && arrEnd > arrStart) return text.slice(arrStart, arrEnd + 1).trim();

  return text.trim();
}

function parseProviderJson<T>(response: { status?: string | null; output_text: string }): T {
  if (response.status !== "completed") throw new Error("Incomplete provider response");
  const jsonStr = extractJson(response.output_text?.trim() || "");
  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    throw new Error("Invalid provider JSON");
  }
}

export async function aiTextRequest(
  systemPrompt: string,
  userPrompt: string,
  options?: { model?: string; maxTokens?: number },
): Promise<string> {
  if (!openai || !env.provider) throw Error("AI is disabled");
  reserveRequest("text");

  const response = await measured(options?.maxTokens ?? 2048, () =>
    openai.responses.create({
      store: false,
      model: options?.model ?? AI_MODEL,
      instructions: systemPrompt,
      input: userPrompt,
      max_output_tokens: options?.maxTokens ?? 2048,
    }),
  );

  if (response.status !== "completed") throw new Error("Incomplete provider response");
  const text = response.output_text?.trim();
  if (!text) throw new Error("AI response was empty");
  return text;
}

export async function aiJsonRequest<T>(
  systemPrompt: string,
  userPrompt: string,
  options?: { model?: string; maxTokens?: number; trip?: TripInputData },
): Promise<T> {
  if (!openai || !env.provider) throw Error("AI is disabled");
  reserveRequest("text");

  const response = await measured(options?.maxTokens ?? 4096, () =>
    openai.responses.create({
      store: false,
      model: options?.model ?? AI_MODEL,
      instructions: systemPrompt,
      input: userPrompt,
      max_output_tokens: options?.maxTokens ?? 4096,
      text: { format: { type: "json_object" } },
    }),
  );

  return parseProviderJson<T>(response);
}

export async function aiVisionJsonRequest<T>(
  systemPrompt: string,
  content: TextInputContent[],
  options?: { model?: string; maxTokens?: number },
): Promise<T> {
  if (!openai || !env.provider) throw Error("AI is disabled");
  reserveRequest("image");

  const response = await measured(options?.maxTokens ?? 1500, () =>
    openai.responses.create({
      store: false,
      model: options?.model ?? AI_MODEL_FAST,
      instructions: systemPrompt,
      input: [{ role: "user", content }],
      max_output_tokens: options?.maxTokens ?? 1500,
      text: { format: { type: "json_object" } },
    }),
  );

  return parseProviderJson<T>(response);
}
