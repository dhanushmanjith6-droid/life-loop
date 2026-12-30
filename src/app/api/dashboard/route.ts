import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import {
  createMilestone,
  createSavingsEntry,
  getOrCreateLifeProfile,
  listExperiments,
  listMilestones,
  listSavingsEntries,
  listSimulations,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import {
  getActiveAiModel,
  getRuntimeAiMode,
  getStorageMode,
} from "@/lib/supabase/config";
import {
  createMilestoneSchema,
  createSavingsEntrySchema,
} from "@/lib/validation/schemas";
import type { DashboardSnapshot } from "@/types/lifeloop";

export async function GET() {
  try {
    const user = await requireUser();
    const [profile, milestones, savingsEntries, simulations, experiments] =
      await Promise.all([
        getOrCreateLifeProfile(user.id, user.displayName),
        listMilestones(user.id),
        listSavingsEntries(user.id),
        listSimulations(user.id),
        listExperiments(user.id),
      ]);

    const goalsCompleted =
      profile.personalGoals.filter((g) => g.completed).length +
      milestones.filter((m) => m.category === "goal" && m.status === "completed")
        .length;
    const totalGoals =
      profile.personalGoals.length +
      milestones.filter((m) => m.category === "goal").length;

    const activeHabits = profile.habits.length;
    const completedTodayHabits = profile.habits.filter(
      (h) => h.completedToday
    ).length;
    const habitCompletionRate =
      activeHabits > 0
        ? Math.round((completedTodayHabits / activeHabits) * 100)
        : 0;

    const avgSkill =
      profile.skills.length > 0
        ? Math.round(
            profile.skills.reduce((s, k) => s + k.proficiency, 0) /
              profile.skills.length
          )
        : 0;

    const ledgerSum = savingsEntries.reduce((s, e) => s + e.amount, 0);
    const totalMoneySaved = Number(
      (profile.financial.currentSavings + ledgerSum).toFixed(2)
    );
    const savingsTarget = Math.max(
      1000,
      profile.financial.monthlySavingsTarget * 12
    );

    const learningItems = milestones.filter(
      (m) => m.category === "learning" || m.category === "skill"
    );
    const learningProgressAvg =
      learningItems.length > 0
        ? Math.round(
            learningItems.reduce((s, m) => s + m.progressPercent, 0) /
              learningItems.length
          )
        : avgSkill;

    const activeExperiments = experiments.filter((e) => e.status === "active");

    const snapshot: DashboardSnapshot = {
      profile,
      stats: {
        goalsCompleted,
        totalGoals,
        activeHabits,
        habitCompletionRate,
        skillsCount: profile.skills.length,
        averageSkillProficiency: avgSkill,
        totalMoneySaved,
        savingsTarget,
        learningProgressAvg,
        activeExperimentsCount: activeExperiments.length,
        simulationsRun: simulations.length,
        completedMilestones: milestones.filter((m) => m.status === "completed")
          .length,
      },
      milestones,
      savingsEntries,
      recentSimulations: simulations.slice(0, 4),
      activeExperiments,
      runtimeStatus: {
        storageMode: getStorageMode(),
        aiMode: getRuntimeAiMode(),
        aiModel: getActiveAiModel(),
        encryptionActive: true,
      },
    };

    return okJson(snapshot);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();

    if (body?.kind === "savings") {
      const parsed = createSavingsEntrySchema.parse(body);
      const now = new Date().toISOString();
      const entry = await createSavingsEntry({
        id: crypto.randomUUID(),
        userId: user.id,
        amount: parsed.amount,
        currency: parsed.currency,
        label: parsed.label,
        entryDate: parsed.entryDate ?? now.slice(0, 10),
        createdAt: now,
      });
      return okJson({ savingsEntry: entry }, 201);
    }

    const parsed = createMilestoneSchema.parse(body);
    const now = new Date().toISOString();
    const milestone = await createMilestone({
      id: crypto.randomUUID(),
      userId: user.id,
      title: parsed.title,
      category: parsed.category,
      status: parsed.status,
      progressPercent:
        parsed.status === "completed" ? 100 : parsed.progressPercent,
      targetDate: parsed.targetDate ?? null,
      completedAt: parsed.status === "completed" ? now : null,
      notes: parsed.notes,
      createdAt: now,
      updatedAt: now,
    });
    return okJson({ milestone }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
