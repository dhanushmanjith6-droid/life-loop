import type { AiMode, StorageMode } from "@/types/lifeloop";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && anonKey && url.startsWith("http"));
}

export function getStorageMode(): StorageMode {
  return isSupabaseConfigured() ? "supabase" : "local-dev";
}

export function isGeminiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()
  );
}

export function getActiveAiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-helium";
}

export function getRuntimeAiMode(forceDevMode?: boolean): AiMode {
  if (forceDevMode) return "development";
  return isGeminiConfigured() ? "live" : "development";
}
