import type {
  CalendarEventItem,
  DecisionJournalEntry,
  LifeExperiment,
  LifeProfile,
  ProgressMilestone,
} from "@/types/lifeloop";

function formatIcsUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Generates a standards-compliant RFC 5545 `.ics` calendar file compatible with
 * Google Calendar, Apple Calendar, and Microsoft Outlook.
 */
export function buildIcsCalendarDocument(events: CalendarEventItem[]): string {
  const nowStamp = formatIcsUtc(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LIFELOOP//AI Personal Life Simulator//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:LIFELOOP Action Schedule",
  ];

  for (const ev of events) {
    const start = new Date(ev.startIso);
    if (Number.isNaN(start.getTime())) continue;
    const end = new Date(start.getTime() + ev.durationMinutes * 60_000);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@lifeloop.app`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${formatIcsUtc(start)}`);
    lines.push(`DTEND:${formatIcsUtc(end)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    if (ev.recurrenceRule) {
      lines.push(`RRULE:${ev.recurrenceRule}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Generates a direct Google Calendar quick-add link for any LIFELOOP scheduled block.
 */
export function buildGoogleCalendarUrl(event: CalendarEventItem): string {
  const start = new Date(event.startIso);
  const safeStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = new Date(safeStart.getTime() + event.durationMinutes * 60_000);
  const dates = `${formatIcsUtc(safeStart)}/${formatIcsUtc(end)}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates,
    details: event.description || "Scheduled via LIFELOOP Personal Life Simulator.",
  });
  if (event.recurrenceRule) {
    params.set("recur", `RRULE:${event.recurrenceRule}`);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Suggests ready-to-schedule calendar blocks from active Life Experiments,
 * Milestones, and Decision Journal review dates using the user's preferred focus window.
 */
export function buildSuggestedCalendarBlocks(params: {
  userId: string;
  profile: LifeProfile;
  experiments: LifeExperiment[];
  milestones: ProgressMilestone[];
  journalEntries: DecisionJournalEntry[];
}): Array<Omit<CalendarEventItem, "id" | "createdAt">> {
  const hourMap = {
    morning: 7,
    afternoon: 14,
    evening: 19,
    flexible: 18,
  } as const;
  const baseHour = hourMap[params.profile.availableTime.preferredWindow] ?? 19;

  const suggestions: Array<Omit<CalendarEventItem, "id" | "createdAt">> = [];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(baseHour, 0, 0, 0);

  for (const exp of params.experiments.filter((e) => e.status === "active").slice(0, 3)) {
    suggestions.push({
      userId: params.userId,
      sourceType: "experiment",
      sourceId: exp.id,
      title: `LIFELOOP Experiment: ${exp.title}`,
      description: `Daily focus session (${exp.targetDailyMinutes} min). Target: ${exp.targetMetricValue} ${exp.targetMetricUnit}.`,
      startIso: tomorrow.toISOString(),
      durationMinutes: Math.max(15, Math.min(180, exp.targetDailyMinutes || 45)),
      recurrenceRule: `FREQ=DAILY;COUNT=${Math.min(60, exp.durationDays)}`,
    });
  }

  for (const ms of params.milestones.filter((m) => m.status !== "completed").slice(0, 3)) {
    const dt = ms.targetDate ? new Date(`${ms.targetDate}T${String(baseHour).padStart(2, "0")}:00:00Z`) : new Date(tomorrow.getTime() + 7 * 86400_000);
    suggestions.push({
      userId: params.userId,
      sourceType: "milestone",
      sourceId: ms.id,
      title: `Milestone Checkpoint: ${ms.title}`,
      description: `Progress review (${ms.progressPercent}% complete). ${ms.notes}`.trim(),
      startIso: Number.isNaN(dt.getTime()) ? tomorrow.toISOString() : dt.toISOString(),
      durationMinutes: 45,
      recurrenceRule: "",
    });
  }

  for (const j of params.journalEntries.filter((e) => e.status === "open" && e.reviewDate).slice(0, 2)) {
    const dt = new Date(`${j.reviewDate}T18:00:00Z`);
    suggestions.push({
      userId: params.userId,
      sourceType: "journal_review",
      sourceId: j.id,
      title: `Decision Review: ${j.title}`,
      description: `Revisit rationale & real outcomes for: ${j.decisionMade}`,
      startIso: Number.isNaN(dt.getTime()) ? tomorrow.toISOString() : dt.toISOString(),
      durationMinutes: 30,
      recurrenceRule: "",
    });
  }

  return suggestions;
}
