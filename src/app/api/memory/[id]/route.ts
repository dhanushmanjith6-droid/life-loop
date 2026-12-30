import { requireUser } from "@/lib/auth/session";
import { deleteTwinMemory, updateTwinMemory } from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { updateMemorySchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateMemorySchema.parse(body);
    const updated = await updateTwinMemory(user.id, id, parsed);
    if (!updated) return okJson({ error: "Memory item not found." }, 404);
    return okJson({ memory: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const deleted = await deleteTwinMemory(user.id, id);
    if (!deleted) return okJson({ error: "Memory item not found." }, 404);
    return okJson({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
