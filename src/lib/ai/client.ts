import OpenAI from "openai";

const globalForOpenAI = globalThis as unknown as {
  openai: OpenAI | undefined;
};

export const openai =
  globalForOpenAI.openai ??
  new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "missing-openai-api-key" });

if (process.env.NODE_ENV !== "production") {
  globalForOpenAI.openai = openai;
}

export const AI_MODEL = process.env.OPENAI_MODEL || "gpt-5.5";
export const AI_MODEL_FAST = process.env.OPENAI_FAST_MODEL || "gpt-5.5";

type TextInputContent =
  | { type: "input_text"; text: string }
  | { type: "input_image"; image_url: string; detail: "low" | "high" | "auto" | "original" };

function ensureOpenAIConfigured() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
}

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

export async function aiTextRequest(
  systemPrompt: string,
  userPrompt: string,
  options?: { model?: string; maxTokens?: number }
): Promise<string> {
  ensureOpenAIConfigured();

  const response = await openai.responses.create({
    model: options?.model ?? AI_MODEL,
    instructions: systemPrompt,
    input: userPrompt,
    max_output_tokens: options?.maxTokens ?? 2048,
  });

  const text = response.output_text?.trim();
  if (!text) throw new Error("AI response was empty");
  return text;
}

export async function aiJsonRequest<T>(
  systemPrompt: string,
  userPrompt: string,
  options?: { model?: string; maxTokens?: number }
): Promise<T> {
  ensureOpenAIConfigured();

  const response = await openai.responses.create({
    model: options?.model ?? AI_MODEL,
    instructions: systemPrompt,
    input: userPrompt,
    max_output_tokens: options?.maxTokens ?? 4096,
    text: { format: { type: "json_object" } },
  });

  const text = response.output_text?.trim() || "";
  const jsonStr = extractJson(text);

  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    throw new Error(
      `Failed to parse AI response as JSON: ${jsonStr.slice(0, 200)}`
    );
  }
}

export async function aiVisionJsonRequest<T>(
  systemPrompt: string,
  content: TextInputContent[],
  options?: { model?: string; maxTokens?: number }
): Promise<T> {
  ensureOpenAIConfigured();

  const response = await openai.responses.create({
    model: options?.model ?? AI_MODEL_FAST,
    instructions: systemPrompt,
    input: [{ role: "user", content }],
    max_output_tokens: options?.maxTokens ?? 1500,
    text: { format: { type: "json_object" } },
  });

  const text = response.output_text?.trim() || "";
  const jsonStr = extractJson(text);

  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    throw new Error(
      `Failed to parse vision response as JSON: ${jsonStr.slice(0, 200)}`
    );
  }
}
