import { requireUser } from "@/lib/auth/session";
import { deleteSimulation } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const deleted = await deleteSimulation(user.id, id);
    if (!deleted) {
      return okJson({ error: "Simulation not found." }, 404);
    }
    return okJson({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
