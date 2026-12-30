import crypto from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import {
  createMilestone,
  createTwinMemory,
  getOrCreateLifeProfile,
  listExperiments,
  listJournalEntries,
  listMilestones,
  listSavingsEntries,
  updateLifeProfile,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { generateAdaptiveLifePlan } from "@/lib/intelligence/adaptive-plan";

const applyAdaptationSchema = z.object({
  type: z.enum([
    "update_available_time",
    "update_savings_target",
    "create_milestone",
    "record_memory",
  ]),
  payload: z.record(z.unknown()),
});

export async function GET() {
  try {
    const user = await requireUser();
    const [profile, experiments, milestones, savingsEntries, journalEntries] =
      await Promise.all([
        getOrCreateLifeProfile(user.id, user.displayName),
        listExperiments(user.id),
        listMilestones(user.id),
        listSavingsEntries(user.id),
        listJournalEntries(user.id),
      ]);

    const adaptivePlan = generateAdaptiveLifePlan({
      profile,
      experiments,
      milestones,
      savingsEntries,
      journalEntries,
    });

    return okJson({ adaptivePlan });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = applyAdaptationSchema.parse(body);
    const now = new Date().toISOString();

    if (parsed.type === "update_available_time") {
      const profile = await getOrCreateLifeProfile(user.id, user.displayName);
      const weekdayHours = Math.max(
        0.5,
        Math.min(14, Number(parsed.payload.weekdayHours ?? profile.availableTime.weekdayHours))
      );
      const weekendHours = Math.max(
        0.5,
        Math.min(14, Number(parsed.payload.weekendHours ?? profile.availableTime.weekendHours))
      );
      const updated = await updateLifeProfile(user.id, {
        availableTime: {
          ...profile.availableTime,
          weekdayHours,
          weekendHours,
        },
      });
      return okJson({ applied: true, profile: updated });
    }

    if (parsed.type === "update_savings_target") {
      const profile = await getOrCreateLifeProfile(user.id, user.displayName);
      const monthlySavingsTarget = Math.max(
        50,
        Number(parsed.payload.monthlySavingsTarget ?? profile.financial.monthlySavingsTarget)
      );
      const updated = await updateLifeProfile(user.id, {
        financial: {
          ...profile.financial,
          monthlySavingsTarget,
        },
      });
      return okJson({ applied: true, profile: updated });
    }

    if (parsed.type === "create_milestone") {
      const milestone = await createMilestone({
        id: crypto.randomUUID(),
        userId: user.id,
        title: String(parsed.payload.title ?? "Adaptive Plan Milestone").slice(0, 140),
        category: "milestone",
        status: "in_progress",
        progressPercent: Number(parsed.payload.progressPercent ?? 15),
        targetDate: null,
        completedAt: null,
        notes: String(parsed.payload.notes ?? ""),
        createdAt: now,
        updatedAt: now,
      });
      return okJson({ applied: true, milestone }, 201);
    }

    const memory = await createTwinMemory({
      id: crypto.randomUUID(),
      userId: user.id,
      category: "constraint",
      title: String(parsed.payload.title ?? "Adaptive Plan Insight").slice(0, 140),
      content: String(parsed.payload.content ?? "Recorded via Adaptive Life Plan."),
      sourceType: "adaptive_plan",
      sourceId: null,
      importance: Number(parsed.payload.importance ?? 4),
      pinned: Boolean(parsed.payload.pinned ?? true),
      includeInAi: true,
      createdAt: now,
      updatedAt: now,
    });
    return okJson({ applied: true, memory }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
