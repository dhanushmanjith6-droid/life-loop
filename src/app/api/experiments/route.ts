import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import {
  createExperiment,
  listExperiments,
  listSimulations,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { calculateExperimentVariance } from "@/lib/scoring/calculator";
import { createExperimentSchema } from "@/lib/validation/schemas";
import type { LifeExperiment } from "@/types/lifeloop";

export async function GET() {
  try {
    const user = await requireUser();
    const [experiments, simulations] = await Promise.all([
      listExperiments(user.id),
      listSimulations(user.id),
    ]);

    const scenarioNameById = new Map<string, string>();
    for (const sim of simulations) {
      for (const sc of sim.scenarios) {
        scenarioNameById.set(sc.id, `${sc.label}: ${sc.name}`);
      }
    }

    const enriched = experiments.map((exp) => ({
      ...exp,
      linkedScenarioName: exp.linkedScenarioId
        ? scenarioNameById.get(exp.linkedScenarioId) ?? null
        : null,
      variance: calculateExperimentVariance(exp),
    }));

    return okJson({ experiments: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createExperimentSchema.parse(body);

    const now = new Date().toISOString();
    const experiment: LifeExperiment = {
      id: crypto.randomUUID(),
      userId: user.id,
      linkedScenarioId: parsed.linkedScenarioId ?? null,
      title: parsed.title,
      category: parsed.category,
      description: parsed.description,
      durationDays: parsed.durationDays,
      targetDailyMinutes: parsed.targetDailyMinutes,
      targetMetricLabel: parsed.targetMetricLabel,
      targetMetricValue: parsed.targetMetricValue,
      targetMetricUnit: parsed.targetMetricUnit,
      simulatedExpectation: parsed.simulatedExpectation ?? {
        expectedWeeklyHours: Number(
          ((parsed.targetDailyMinutes * 7) / 60).toFixed(1)
        ),
        expectedBudgetImpact: 0,
        expectedSkillGain: 15,
        expectedConfidence: 70,
        notes: "",
      },
      status: "active",
      startDate: now.slice(0, 10),
      logs: [],
      createdAt: now,
      updatedAt: now,
    };

    await createExperiment(experiment);
    return okJson(
      {
        experiment: {
          ...experiment,
          variance: calculateExperimentVariance(experiment),
        },
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
