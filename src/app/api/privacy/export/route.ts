import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { exportAllUserData } from "@/lib/db/repository";
import { handleApiError } from "@/lib/http/response";

export async function GET() {
  try {
    const user = await requireUser();
    const exportPayload = await exportAllUserData(user.id);
    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="lifeloop-private-export-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
