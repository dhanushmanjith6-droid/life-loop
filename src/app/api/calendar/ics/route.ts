import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { listCalendarEvents } from "@/lib/db/repository";
import { handleApiError } from "@/lib/http/response";
import { buildIcsCalendarDocument } from "@/lib/intelligence/calendar-ics";

export async function GET() {
  try {
    const user = await requireUser();
    const events = await listCalendarEvents(user.id);
    const ics = buildIcsCalendarDocument(events);

    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="lifeloop-schedule-${new Date().toISOString().slice(0, 10)}.ics"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
