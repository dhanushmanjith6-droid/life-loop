import { getCurrentUser } from "@/lib/auth/session";
import { handleApiError, okJson } from "@/lib/http/response";
import { isProductionEncryptionKeyConfigured } from "@/lib/security/crypto";
import {
  getActiveAiModel,
  getRuntimeAiMode,
  getStorageMode,
} from "@/lib/supabase/config";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return okJson({
      user,
      runtime: {
        storageMode: getStorageMode(),
        aiMode: getRuntimeAiMode(),
        aiModel: getActiveAiModel(),
        encryptionActive: true,
        productionEncryptionKey: isProductionEncryptionKeyConfigured(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
