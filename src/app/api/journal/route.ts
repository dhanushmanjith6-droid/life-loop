import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import {
  createJournalEntry,
  createTwinMemory,
  listJournalEntries,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { createJournalEntrySchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const entries = await listJournalEntries(user.id);
    return okJson({ entries });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createJournalEntrySchema.parse(body);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    const entry = await createJournalEntry({
      id,
      userId: user.id,
      linkedSimulationId: parsed.linkedSimulationId ?? null,
      linkedScenarioId: parsed.linkedScenarioId ?? null,
      title: parsed.title,
      decisionMade: parsed.decisionMade,
      rationale: parsed.rationale,
      expectedOutcome: parsed.expectedOutcome,
      assumptions: parsed.assumptions,
      confidenceLevel: parsed.confidenceLevel,
      reviewDate: parsed.reviewDate ?? null,
      status: "open",
      actualOutcome: "",
      lessonsLearned: "",
      outcomeRating: null,
      createdAt: now,
      updatedAt: now,
    });

    if (parsed.saveToMemory) {
      await createTwinMemory({
        id: crypto.randomUUID(),
        userId: user.id,
        category: "decision",
        title: `Decision: ${entry.title}`,
        content: `${entry.decisionMade} — Rationale: ${entry.rationale} (Confidence ${entry.confidenceLevel}%)`,
        sourceType: "decision_journal",
        sourceId: entry.id,
        importance: 4,
        pinned: false,
        includeInAi: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    return okJson({ entry }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
