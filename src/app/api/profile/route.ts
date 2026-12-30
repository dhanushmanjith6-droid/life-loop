import { requireUser } from "@/lib/auth/session";
import {
  getOrCreateLifeProfile,
  updateLifeProfile,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { lifeProfileUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const profile = await getOrCreateLifeProfile(user.id, user.displayName);
    return okJson({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = lifeProfileUpdateSchema.parse(body);
    const profile = await updateLifeProfile(user.id, parsed);
    return okJson({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}
