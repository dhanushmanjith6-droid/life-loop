import { generateLifeSimulation } from "@/lib/ai/simulation-engine";
import { requireUser } from "@/lib/auth/session";
import {
  getOrCreateLifeProfile,
  getOrCreatePrivacySettings,
  listSimulations,
  listTwinMemories,
  saveSimulation,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { createSimulationSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const simulations = await listSimulations(user.id);
    return okJson({ simulations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createSimulationSchema.parse(body);

    const [profile, privacy, memories] = await Promise.all([
      getOrCreateLifeProfile(user.id, user.displayName),
      getOrCreatePrivacySettings(user.id),
      listTwinMemories(user.id),
    ]);

    const simulation = await generateLifeSimulation({
      userId: user.id,
      profile,
      privacy,
      memories,
      question: parsed.question,
      category: parsed.category,
      variables: parsed.variables,
      forceDevMode: parsed.forceDevMode,
    });

    await saveSimulation(simulation);
    return okJson({ simulation }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
