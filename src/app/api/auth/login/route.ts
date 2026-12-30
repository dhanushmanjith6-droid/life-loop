import { loginUser } from "@/lib/auth/session";
import { handleApiError, okJson } from "@/lib/http/response";
import { loginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);
    const user = await loginUser(parsed);
    return okJson({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
