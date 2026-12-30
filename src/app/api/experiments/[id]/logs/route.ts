import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import { addExperimentLog, listExperiments } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { calculateExperimentVariance } from "@/lib/scoring/calculator";
import { createExperimentLogSchema } from "@/lib/validation/schemas";
import type { ExperimentLog } from "@/types/lifeloop";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = createExperimentLogSchema.parse(body);

    const now = new Date().toISOString();
    const log: ExperimentLog = {
      id: crypto.randomUUID(),
      experimentId: id,
      userId: user.id,
      logDate: parsed.logDate ?? now.slice(0, 10),
      completed: parsed.completed,
      minutesSpent: parsed.minutesSpent,
      metricDelta: parsed.metricDelta,
      spendOrSaved: parsed.spendOrSaved,
      energyRating: parsed.energyRating,
      reflection: parsed.reflection,
      createdAt: now,
    };

    const saved = await addExperimentLog(user.id, id, log);
    if (!saved) {
      return okJson({ error: "Experiment not found." }, 404);
    }

    const all = await listExperiments(user.id);
    const updatedExp = all.find((e) => e.id === id);

    return okJson(
      {
        log: saved,
        experiment: updatedExp
          ? {
              ...updatedExp,
              variance: calculateExperimentVariance(updatedExp),
            }
          : null,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
