import { requireUser } from "@/lib/auth/session";
import { getOrCreateLifeProfile, listSimulations } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import {
  DEFAULT_MONTE_CARLO_ASSUMPTIONS,
  runMonteCarloSimulation,
} from "@/lib/intelligence/monte-carlo";
import { runDecisionSensitivityAnalysis } from "@/lib/intelligence/sensitivity";
import {
  DEFAULT_STRESS_TEST,
  runWhatIfStressTest,
} from "@/lib/intelligence/stress-test";
import { intelligenceAnalyzeSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = intelligenceAnalyzeSchema.parse(body);

    const [profile, simulations] = await Promise.all([
      getOrCreateLifeProfile(user.id, user.displayName),
      listSimulations(user.id),
    ]);

    const simulation = simulations.find((s) => s.id === parsed.simulationId);
    if (!simulation) {
      return okJson({ error: "Simulation not found." }, 404);
    }

    const monteCarlo = runMonteCarloSimulation({
      scenarios: simulation.scenarios,
      profile,
      variables: simulation.variables,
      assumptions: parsed.monteCarlo ?? DEFAULT_MONTE_CARLO_ASSUMPTIONS,
    });

    const sensitivity = runDecisionSensitivityAnalysis({
      scenarios: simulation.scenarios,
      profile,
      variables: simulation.variables,
    });

    const stressTest = runWhatIfStressTest({
      scenarios: simulation.scenarios,
      profile,
      variables: simulation.variables,
      config: parsed.stressTest ?? DEFAULT_STRESS_TEST,
    });

    return okJson({
      simulationId: simulation.id,
      simulationTitle: simulation.title,
      monteCarlo,
      sensitivity,
      stressTest,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
