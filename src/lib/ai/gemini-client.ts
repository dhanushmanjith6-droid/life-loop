import { GoogleGenAI } from "@google/genai";
import { getActiveAiModel, isGeminiConfigured } from "@/lib/supabase/config";

export interface GeminiJsonCallParams {
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  previousInteractionId?: string | null;
}

export interface GeminiJsonCallResult<T> {
  data: T;
  interactionId: string | null;
  model: string;
}

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
}

function extractTextFromInteraction(interaction: unknown): string {
  if (!interaction || typeof interaction !== "object") return "";
  const record = interaction as {
    output_text?: string | null;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  };
  if (typeof record.output_text === "string" && record.output_text.trim()) {
    return record.output_text;
  }
  if (Array.isArray(record.steps)) {
    const texts: string[] = [];
    for (const step of record.steps) {
      if (step.type === "model_output" && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item.type === "text" && typeof item.text === "string") {
            texts.push(item.text);
          }
        }
      }
    }
    return texts.join("\n").trim();
  }
  return "";
}

function cleanJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Calls Google Gemini using the modern `@google/genai` Interactions API
 * with structured JSON output (`response_format: { type: 'text', mime_type: 'application/json', schema }`).
 */
export async function callGeminiStructured<T>(
  params: GeminiJsonCallParams
): Promise<GeminiJsonCallResult<T>> {
  const apiKey = getApiKey();
  if (!isGeminiConfigured() || !apiKey) {
    throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  }

  const model = getActiveAiModel();
  const ai = new GoogleGenAI({ apiKey });

  const interaction = await ai.interactions.create({
    model,
    input: params.input,
    system_instruction: params.systemInstruction,
    ...(params.previousInteractionId
      ? { previous_interaction_id: params.previousInteractionId }
      : {}),
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: params.schema,
    },
  });

  const text = extractTextFromInteraction(interaction);
  if (!text) {
    throw new Error("Gemini returned an empty structured response.");
  }

  const parsed = JSON.parse(cleanJsonText(text)) as T;
  const interactionId =
    typeof (interaction as { id?: unknown }).id === "string"
      ? (interaction as { id: string }).id
      : null;

  return {
    data: parsed,
    interactionId,
    model,
  };
}
