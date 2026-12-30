import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import { createTwinMemory, listTwinMemories } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { createMemorySchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const memories = await listTwinMemories(user.id);
    return okJson({ memories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createMemorySchema.parse(body);
    const now = new Date().toISOString();

    const memory = await createTwinMemory({
      id: crypto.randomUUID(),
      userId: user.id,
      category: parsed.category,
      title: parsed.title,
      content: parsed.content,
      sourceType: parsed.sourceType,
      sourceId: parsed.sourceId ?? null,
      importance: parsed.importance,
      pinned: parsed.pinned,
      includeInAi: parsed.includeInAi,
      createdAt: now,
      updatedAt: now,
    });

    return okJson({ memory }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
