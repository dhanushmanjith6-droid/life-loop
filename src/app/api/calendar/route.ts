import crypto from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import {
  createCalendarEvent,
  getOrCreateLifeProfile,
  listCalendarEvents,
  listExperiments,
  listJournalEntries,
  listMilestones,
} from "@/lib/db/repository";
import { handleApiError, okJson } from "@/lib/http/response";
import {
  buildGoogleCalendarUrl,
  buildSuggestedCalendarBlocks,
} from "@/lib/intelligence/calendar-ics";
import { createCalendarEventSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireUser();
    const [profile, events, experiments, milestones, journalEntries] =
      await Promise.all([
        getOrCreateLifeProfile(user.id, user.displayName),
        listCalendarEvents(user.id),
        listExperiments(user.id),
        listMilestones(user.id),
        listJournalEntries(user.id),
      ]);

    const suggested = buildSuggestedCalendarBlocks({
      userId: user.id,
      profile,
      experiments,
      milestones,
      journalEntries,
    });

    const enrichedEvents = events.map((ev) => ({
      ...ev,
      googleCalendarUrl: buildGoogleCalendarUrl(ev),
    }));

    return okJson({ events: enrichedEvents, suggested });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createCalendarEventSchema.parse(body);
    const now = new Date().toISOString();

    const event = await createCalendarEvent({
      id: crypto.randomUUID(),
      userId: user.id,
      sourceType: parsed.sourceType,
      sourceId: parsed.sourceId ?? null,
      title: parsed.title,
      description: parsed.description,
      startIso: parsed.startIso,
      durationMinutes: parsed.durationMinutes,
      recurrenceRule: parsed.recurrenceRule,
      createdAt: now,
    });

    return okJson(
      { event: { ...event, googleCalendarUrl: buildGoogleCalendarUrl(event) } },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
