import { requireUser } from "@/lib/auth/session";
import { updateMilestone } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { updateMilestoneSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateMilestoneSchema.parse(body);
    const updated = await updateMilestone(user.id, id, parsed);
    if (!updated) {
      return okJson({ error: "Milestone not found." }, 404);
    }
    return okJson({ milestone: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
