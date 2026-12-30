import { logoutUser } from "@/lib/auth/session";
import { handleApiError, okJson } from "@/lib/http/response";

export async function POST() {
  try {
    await logoutUser();
    return okJson({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
