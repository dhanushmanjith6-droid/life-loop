import { deleteAccountAndAllData, requireUser } from "@/lib/auth/session";
import { handleApiError, okJson } from "@/lib/http/response";
import { deleteAccountSchema } from "@/lib/validation/schemas";

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    deleteAccountSchema.parse(body);
    await deleteAccountAndAllData(user.id);
    return okJson({ ok: true, deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
