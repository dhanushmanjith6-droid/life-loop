import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import {
  createTwinMemory,
  deleteJournalEntry,
  updateJournalEntry,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { updateJournalEntrySchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateJournalEntrySchema.parse(body);

    const updated = await updateJournalEntry(user.id, id, {
      status: parsed.status,
      actualOutcome: parsed.actualOutcome,
      lessonsLearned: parsed.lessonsLearned,
      outcomeRating: parsed.outcomeRating,
    });

    if (!updated) return okJson({ error: "Journal entry not found." }, 404);

    if (parsed.saveLessonToMemory && updated.lessonsLearned.trim()) {
      const now = new Date().toISOString();
      await createTwinMemory({
        id: crypto.randomUUID(),
        userId: user.id,
        category: "lesson",
        title: `Lesson from: ${updated.title}`,
        content: `${updated.lessonsLearned}${updated.actualOutcome ? ` | Actual outcome: ${updated.actualOutcome}` : ""}`,
        sourceType: "decision_journal",
        sourceId: updated.id,
        importance: 5,
        pinned: true,
        includeInAi: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    return okJson({ entry: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const deleted = await deleteJournalEntry(user.id, id);
    if (!deleted) return okJson({ error: "Journal entry not found." }, 404);
    return okJson({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
