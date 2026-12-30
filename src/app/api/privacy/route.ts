import { requireUser } from "@/lib/auth/session";
import {
  getOrCreatePrivacySettings,
  updatePrivacySettings,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import { isProductionEncryptionKeyConfigured } from "@/lib/security/crypto";
import { getStorageMode } from "@/lib/supabase/config";
import { privacySettingsUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const settings = await getOrCreatePrivacySettings(user.id);
    return okJson({
      settings,
      securityMeta: {
        storageMode: getStorageMode(),
        encryptionAlgorithm: "AES-256-GCM",
        productionKeyConfigured: isProductionEncryptionKeyConfigured(),
        publicExposureBlocked: true,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = privacySettingsUpdateSchema.parse(body);
    const settings = await updatePrivacySettings(user.id, parsed);
    return okJson({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}
