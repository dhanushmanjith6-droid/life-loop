import { requireUser } from "@/lib/auth/session";
import {
  updateLifeProfile,
  uploadPrivateUserFile,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "application/json",
]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return okJson({ error: "Please attach a file to upload." }, 400);
    }
    if (file.size > MAX_BYTES) {
      return okJson({ error: "File exceeds the 5 MB private vault limit." }, 400);
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return okJson(
        { error: "Unsupported file type. Allowed: PNG, JPEG, WebP, PDF, JSON." },
        400
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const result = await uploadPrivateUserFile({
      userId: user.id,
      fileName: file.name,
      mimeType: file.type,
      bytes,
    });

    if (file.type.startsWith("image/")) {
      await updateLifeProfile(user.id, {
        avatarStoragePath: result.storagePath,
      });
    }

    return okJson({ uploaded: result }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
