import crypto from "node:crypto";
import { generateDecisionAssistantReply } from "@/lib/ai/assistant-engine";
import { requireUser } from "@/lib/auth/session";
import {
  getOrCreateLifeProfile,
  getOrCreatePrivacySettings,
  listConversations,
  listExperiments,
  listSimulations,
  listTwinMemories,
  upsertConversationTurn,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { assistantMessageSchema } from "@/lib/validation/schemas";
import type { AiMessage } from "@/types/lifeloop";

export async function GET() {
  try {
    const user = await requireUser();
    const conversations = await listConversations(user.id);
    return okJson({ conversations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = assistantMessageSchema.parse(body);

    const [profile, privacy, simulations, experiments, conversations, memories] =
      await Promise.all([
        getOrCreateLifeProfile(user.id, user.displayName),
        getOrCreatePrivacySettings(user.id),
        listSimulations(user.id),
        listExperiments(user.id),
        listConversations(user.id),
        listTwinMemories(user.id),
      ]);

    const existingConv = parsed.conversationId
      ? conversations.find((c) => c.id === parsed.conversationId) ?? null
      : null;

    const reply = await generateDecisionAssistantReply({
      profile,
      privacy,
      simulations,
      experiments,
      memories,
      conversation: existingConv,
      userMessage: parsed.message,
      forceDevMode: parsed.forceDevMode,
    });

    const now = new Date().toISOString();
    const convId = existingConv?.id ?? crypto.randomUUID();
    const userMessage: AiMessage = {
      id: crypto.randomUUID(),
      conversationId: convId,
      userId: user.id,
      role: "user",
      content: parsed.message,
      structuredMeta: {},
      aiMode: reply.aiMode,
      createdAt: now,
    };
    const assistantMessage: AiMessage = {
      id: crypto.randomUUID(),
      conversationId: convId,
      userId: user.id,
      role: "assistant",
      content: reply.content,
      structuredMeta: reply.structuredMeta,
      aiMode: reply.aiMode,
      createdAt: new Date(Date.now() + 1).toISOString(),
    };

    const titleIfNew =
      parsed.message.length > 52
        ? `${parsed.message.slice(0, 49).trim()}...`
        : parsed.message;

    const conversation = await upsertConversationTurn({
      userId: user.id,
      conversationId: convId,
      titleIfNew,
      linkedSimulationId: parsed.linkedSimulationId ?? null,
      userMessage,
      assistantMessage,
      lastInteractionId: reply.interactionId,
    });

    return okJson({ conversation, assistantMessage }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
