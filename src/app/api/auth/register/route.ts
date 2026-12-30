import { registerUser } from "@/lib/auth/session";
import { handleApiError, okJson } from "@/lib/http/response";
import { registerSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);
    const user = await registerUser(parsed);
    return okJson({ user }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
