"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import type { CalendarEventItem } from "@/types/lifeloop";

type EnrichedCalendarEvent = CalendarEventItem & {
  googleCalendarUrl: string;
};

type SuggestedBlock = Omit<CalendarEventItem, "id" | "createdAt">;

export default function CalendarIntegrationPage() {
  const [events, setEvents] = useState<EnrichedCalendarEvent[]>([]);
  const [suggested, setSuggested] = useState<SuggestedBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Custom Event Form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dateTimeLocal, setDateTimeLocal] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(19, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [recurrenceRule, setRecurrenceRule] = useState("FREQ=DAILY;COUNT=14");

  async function refreshCalendar() {
    try {
      const res = await fetch("/api/calendar");
      const json = await res.json();
      setEvents(json.events ?? []);
      setSuggested(json.suggested ?? []);
    } catch {
      setError("Failed to load calendar schedule.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshCalendar();
  }, []);

  async function addEvent(payload: {
    sourceType: CalendarEventItem["sourceType"];
    sourceId?: string | null;
    title: string;
    description: string;
    startIso: string;
    durationMinutes: number;
    recurrenceRule: string;
  }) {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not schedule event.");
        return;
      }
      setEvents((prev) => [...prev, json.event]);
      setStatusMsg(`Scheduled "${payload.title}" into your LIFELOOP Calendar.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleCustomSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await addEvent({
      sourceType: "custom",
      title: title.trim(),
      description: description.trim(),
      startIso: new Date(dateTimeLocal).toISOString(),
      durationMinutes,
      recurrenceRule,
    });
    setTitle("");
    setDescription("");
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/calendar/${id}`, { method: "DELETE" });
    if (res.ok) {
      setEvents((prev) => prev.filter((e) => e.id !== id));
    }
  }

  return (
    <AppShell
      title="Calendar Integration"
      subtitle="Turn Life Experiment routines, Future Map milestones, and Decision Reviews into scheduled events exportable to Google, Apple, or Outlook."
      actions={
        <a
          href="/api/calendar/ics"
          download
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-3.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          Export .ICS
        </a>
      }
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}
        {statusMsg && (
          <div role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-200">
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            {statusMsg}
          </div>
        )}

        {/* Auto-Suggested Blocks from Experiments / Milestones / Journal */}
        {suggested.length > 0 && (
          <section className="ll-glass-cyan rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles aria-hidden="true" className="h-5 w-5 text-cyan-300" />
              <div>
                <h2 className="text-base font-bold text-slate-50">
                  Auto-Detected Action Blocks Ready to Schedule
                </h2>
                <p className="text-xs text-slate-300">
                  Generated from your active Life Experiments, Milestones, and
                  Decision Journal review dates using your Life Twin peak focus window.
                </p>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {suggested.map((item, idx) => (
                <div
                  key={`${item.sourceType}-${idx}`}
                  className="flex flex-col rounded-2xl border border-indigo-400/25 bg-[#060c1f]/90 p-4 text-xs space-y-2"
                >
                  <span className="font-mono-telemetry text-[10px] text-purple-300 uppercase">
                    {item.sourceType.replace("_", " ")} · {item.durationMinutes} min
                  </span>
                  <h3 className="text-sm font-bold text-slate-100">{item.title}</h3>
                  <p className="text-slate-400">{item.description}</p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void addEvent(item)}
                    className="mt-auto inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-cyan-400/20 px-3 font-semibold text-cyan-200 hover:bg-cyan-400/30"
                  >
                    <CalendarPlus aria-hidden="true" className="h-3.5 w-3.5" />
                    Add to Schedule
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Custom Event Scheduler */}
        <form onSubmit={handleCustomSubmit} className="ll-glass rounded-3xl p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-50">
            <Calendar aria-hidden="true" className="h-5 w-5 text-purple-300" />
            Schedule a Custom Action Block
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              aria-label="Event title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deep Coding Sprint / Mock Test"
              className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100 sm:col-span-2"
            />
            <input
              type="datetime-local"
              aria-label="Start date and time"
              required
              value={dateTimeLocal}
              onChange={(e) => setDateTimeLocal(e.target.value)}
              className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
            />
            <select
              aria-label="Recurrence"
              value={recurrenceRule}
              onChange={(e) => setRecurrenceRule(e.target.value)}
              className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
            >
              <option value="">One-time event</option>
              <option value="FREQ=DAILY;COUNT=14">Daily (14 days)</option>
              <option value="FREQ=DAILY;COUNT=30">Daily (30 days)</option>
              <option value="FREQ=WEEKLY;COUNT=12">Weekly (12 weeks)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              aria-label="Event description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes, target output, or checklist..."
              className="min-h-[42px] flex-1 rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>Minutes:</span>
              <input
                type="number"
                min={10}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-[42px] w-20 rounded-xl border border-indigo-400/30 bg-[#050a1c] px-2.5 text-xs text-slate-100"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-5 text-xs font-semibold text-slate-950"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Schedule Event
            </button>
          </div>
        </form>

        {/* Scheduled Events List */}
        <section className="ll-glass rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-50">
              Scheduled Events ({events.length})
            </h2>
            {events.length > 0 && (
              <a
                href="/api/calendar/ics"
                download
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:underline"
              >
                <Download aria-hidden="true" className="h-3.5 w-3.5" />
                Download All as .ICS (Apple / Google / Outlook)
              </a>
            )}
          </div>

          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-800/40" />
          ) : events.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-400">
              No scheduled events yet. Add an auto-detected experiment block or create a custom session above.
            </p>
          ) : (
            <div className="space-y-2.5">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs"
                >
                  <div>
                    <p className="font-mono-telemetry text-[11px] text-cyan-300">
                      {new Date(ev.startIso).toLocaleString()} · {ev.durationMinutes} min
                      {ev.recurrenceRule ? ` · ${ev.recurrenceRule}` : ""}
                    </p>
                    <h3 className="mt-1 text-sm font-bold text-slate-100">{ev.title}</h3>
                    {ev.description && (
                      <p className="mt-0.5 text-slate-400">{ev.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={ev.googleCalendarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      Google Calendar
                      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      aria-label={`Remove event ${ev.title}`}
                      onClick={() => void handleDelete(ev.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
