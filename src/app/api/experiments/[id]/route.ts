import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { updateExperimentStatus } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";

const patchSchema = z.object({
  status: z.enum(["active", "completed", "paused", "abandoned"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const { status } = patchSchema.parse(body);

    const updated = await updateExperimentStatus(user.id, id, status);
    if (!updated) {
      return okJson({ error: "Experiment not found." }, 404);
    }
    return okJson({ ok: true, status });
  } catch (error) {
    return handleApiError(error);
  }
}
