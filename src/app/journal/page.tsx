"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  BookMarked,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { formatShortDate } from "@/lib/utils";
import type { DecisionJournalEntry } from "@/types/lifeloop";

export default function DecisionJournalPage() {
  const [entries, setEntries] = useState<DecisionJournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Entry Form
  const [title, setTitle] = useState("");
  const [decisionMade, setDecisionMade] = useState("");
  const [rationale, setRationale] = useState("");
  const [expectedOutcome, setExpectedOutcome] = useState("");
  const [assumptionsText, setAssumptionsText] = useState("");
  const [confidenceLevel, setConfidenceLevel] = useState(70);
  const [reviewDate, setReviewDate] = useState("");
  const [saveToMemory, setSaveToMemory] = useState(true);

  // Retrospective Review Editor
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [actualOutcome, setActualOutcome] = useState("");
  const [lessonsLearned, setLessonsLearned] = useState("");
  const [outcomeRating, setOutcomeRating] = useState(4);
  const [reviewStatus, setReviewStatus] = useState<"reviewed" | "pivoted">("reviewed");

  useEffect(() => {
    fetch("/api/journal")
      .then((r) => r.json())
      .then((d) => setEntries(d.entries ?? []))
      .catch(() => setError("Could not load decision journal."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !decisionMade.trim() || !rationale.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const assumptions = assumptionsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          decisionMade: decisionMade.trim(),
          rationale: rationale.trim(),
          expectedOutcome: expectedOutcome.trim(),
          assumptions,
          confidenceLevel,
          reviewDate: reviewDate || null,
          saveToMemory,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not record decision.");
        return;
      }
      setEntries((prev) => [json.entry, ...prev]);
      setTitle("");
      setDecisionMade("");
      setRationale("");
      setExpectedOutcome("");
      setAssumptionsText("");
      setReviewDate("");
      setStatusMsg(
        saveToMemory
          ? "Decision logged and synced to AI Digital Twin Memory."
          : "Decision logged privately to your journal."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveReview(entryId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/journal/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: reviewStatus,
          actualOutcome,
          lessonsLearned,
          outcomeRating,
          saveLessonToMemory: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save retrospective.");
        return;
      }
      setEntries((prev) =>
        prev.map((item) => (item.id === entryId ? json.entry : item))
      );
      setReviewingId(null);
      setStatusMsg("Outcome review saved and lesson promoted to Digital Twin Memory.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/journal/${id}`, { method: "DELETE" });
    if (res.ok) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    }
  }

  const reviewedCount = entries.filter((e) => e.status !== "open").length;
  const avgConfidence =
    entries.length > 0
      ? Math.round(
          entries.reduce((acc, e) => acc + e.confidenceLevel, 0) / entries.length
        )
      : 0;

  return (
    <AppShell
      title="Decision Journal"
      subtitle="Capture why you chose a path, your assumptions, confidence level, and real-world outcomes for lifelong calibration."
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

        {/* Stats Strip */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="ll-glass rounded-2xl p-4">
            <p className="text-xs text-slate-400">Logged Decisions</p>
            <p className="mt-1 font-mono-telemetry text-2xl font-bold text-slate-50">
              {entries.length}
            </p>
          </div>
          <div className="ll-glass rounded-2xl p-4">
            <p className="text-xs text-slate-400">Completed Retrospectives</p>
            <p className="mt-1 font-mono-telemetry text-2xl font-bold text-emerald-300">
              {reviewedCount}
            </p>
          </div>
          <div className="ll-glass rounded-2xl p-4">
            <p className="text-xs text-slate-400">Avg Initial Confidence</p>
            <p className="mt-1 font-mono-telemetry text-2xl font-bold text-cyan-300">
              {avgConfidence}%
            </p>
          </div>
        </div>

        {/* Record New Decision Form */}
        <form onSubmit={handleCreate} className="ll-glass-cyan rounded-3xl p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-50">
            <BookMarked aria-hidden="true" className="h-5 w-5 text-cyan-300" />
            Log a Life Decision Before Outcomes Unfold
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="dj-title" className="mb-1 block text-xs text-slate-300">
                Decision Title *
              </label>
              <input
                id="dj-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 90-Day Hybrid Split: Programming + Exam Prep"
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="dj-decision" className="mb-1 block text-xs text-slate-300">
                Choice Committed To *
              </label>
              <input
                id="dj-decision"
                type="text"
                required
                value={decisionMade}
                onChange={(e) => setDecisionMade(e.target.value)}
                placeholder="e.g. Commit 12 hrs/wk to Python & keep exam study in mornings"
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="dj-rationale" className="mb-1 block text-xs text-slate-300">
                Why This Choice? (Rationale &amp; Trade-Offs Accepted) *
              </label>
              <textarea
                id="dj-rationale"
                rows={3}
                required
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                placeholder="Document your reasoning while context is fresh..."
                className="w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="dj-assumptions" className="mb-1 block text-xs text-slate-300">
                Key Assumptions (One per Line)
              </label>
              <textarea
                id="dj-assumptions"
                rows={3}
                value={assumptionsText}
                onChange={(e) => setAssumptionsText(e.target.value)}
                placeholder={"I can sustain 2h/evening without burnout\nMonthly living costs stay under budget"}
                className="w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="dj-expected" className="mb-1 block text-xs text-slate-300">
                Expected Outcome at Review Date
              </label>
              <input
                id="dj-expected"
                type="text"
                value={expectedOutcome}
                onChange={(e) => setExpectedOutcome(e.target.value)}
                placeholder="e.g. 2 deployed apps + 85% mock score"
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="dj-review" className="mb-1 block text-xs text-slate-300">
                Scheduled Review Date
              </label>
              <input
                id="dj-review"
                type="date"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="dj-conf" className="mb-1 flex justify-between text-xs text-slate-300">
                <span>Initial Confidence</span>
                <span className="font-mono-telemetry text-cyan-300">{confidenceLevel}%</span>
              </label>
              <input
                id="dj-conf"
                type="range"
                min={10}
                max={95}
                value={confidenceLevel}
                onChange={(e) => setConfidenceLevel(Number(e.target.value))}
                className="mt-2.5 w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToMemory}
                onChange={(e) => setSaveToMemory(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Also remember this decision in AI Digital Twin Memory</span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-5 text-xs font-semibold text-slate-950 hover:brightness-110 disabled:opacity-50"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Record Decision
            </button>
          </div>
        </form>

        {/* Journal Feed */}
        {loading ? (
          <div className="h-60 animate-pulse rounded-3xl bg-slate-800/40" />
        ) : entries.length === 0 ? (
          <div className="ll-glass rounded-3xl p-8 text-center text-sm text-slate-400">
            No decisions recorded yet. Capturing your reasoning before outcomes happen prevents hindsight bias.
          </div>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => {
              const isReviewing = reviewingId === entry.id;
              return (
                <article key={entry.id} className="ll-glass rounded-3xl p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono-telemetry text-[10px] font-bold uppercase ${
                            entry.status === "open"
                              ? "bg-cyan-500/20 text-cyan-200"
                              : entry.status === "reviewed"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {entry.status}
                        </span>
                        <span className="text-slate-400">
                          Logged {formatShortDate(entry.createdAt)} · Confidence{" "}
                          <strong className="text-cyan-300">{entry.confidenceLevel}%</strong>
                          {entry.reviewDate ? ` · Review by ${entry.reviewDate}` : ""}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-slate-50">
                        {entry.title}
                      </h3>
                      <p className="mt-1 text-sm text-cyan-100">{entry.decisionMade}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingId(isReviewing ? null : entry.id);
                          setActualOutcome(entry.actualOutcome);
                          setLessonsLearned(entry.lessonsLearned);
                          setOutcomeRating(entry.outcomeRating ?? 4);
                          setReviewStatus(entry.status === "pivoted" ? "pivoted" : "reviewed");
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/20 px-3 text-xs font-semibold text-purple-100 hover:bg-purple-500/30"
                      >
                        <ClipboardCheck aria-hidden="true" className="h-3.5 w-3.5" />
                        {entry.status === "open" ? "Record Outcome" : "Edit Review"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete decision ${entry.title}`}
                        onClick={() => void handleDelete(entry.id)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-[#050b1d] p-3.5">
                      <p className="font-semibold text-slate-300">Rationale</p>
                      <p className="mt-1 leading-relaxed text-slate-200">{entry.rationale}</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#050b1d] p-3.5">
                      <p className="font-semibold text-amber-300">Assumptions &amp; Expected Outcome</p>
                      {entry.expectedOutcome && (
                        <p className="mt-1 text-slate-200">Expected: {entry.expectedOutcome}</p>
                      )}
                      {entry.assumptions.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-slate-300">
                          {entry.assumptions.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {entry.actualOutcome && (
                    <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-4">
                      <p className="font-semibold text-emerald-300">
                        Actual Outcome (Rating {entry.outcomeRating ?? "—"}/5)
                      </p>
                      <p className="mt-1 text-slate-100">{entry.actualOutcome}</p>
                      {entry.lessonsLearned && (
                        <p className="mt-2 text-cyan-200">
                          <strong>Lesson Learned:</strong> {entry.lessonsLearned}
                        </p>
                      )}
                    </div>
                  )}

                  {isReviewing && (
                    <div className="rounded-2xl border border-purple-400/35 bg-[#060c1f] p-4 space-y-3">
                      <p className="font-semibold text-purple-200">
                        Outcome Retrospective (Promotes Lesson to Twin Memory)
                      </p>
                      <div className="grid gap-3 md:grid-cols-2">
                        <textarea
                          rows={2}
                          aria-label="Actual outcome"
                          value={actualOutcome}
                          onChange={(e) => setActualOutcome(e.target.value)}
                          placeholder="What actually happened compared to your expectation?"
                          className="w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 py-2 text-xs text-slate-100"
                        />
                        <textarea
                          rows={2}
                          aria-label="Lessons learned"
                          value={lessonsLearned}
                          onChange={(e) => setLessonsLearned(e.target.value)}
                          placeholder="What principle should your Digital Twin remember next time?"
                          className="w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 py-2 text-xs text-slate-100"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4">
                          <select
                            aria-label="Review status"
                            value={reviewStatus}
                            onChange={(e) =>
                              setReviewStatus(e.target.value as "reviewed" | "pivoted")
                            }
                            className="min-h-[38px] rounded-lg border border-indigo-400/30 bg-[#050a1c] px-2.5 text-xs text-slate-100"
                          >
                            <option value="reviewed">Reviewed (Completed)</option>
                            <option value="pivoted">Pivoted Direction</option>
                          </select>
                          <label className="flex items-center gap-2 text-slate-300">
                            <span>Outcome Quality ({outcomeRating}/5)</span>
                            <input
                              type="range"
                              min={1}
                              max={5}
                              value={outcomeRating}
                              onChange={(e) => setOutcomeRating(Number(e.target.value))}
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSaveReview(entry.id)}
                          className="min-h-[38px] rounded-xl bg-emerald-400 px-4 text-xs font-semibold text-slate-950 hover:brightness-110"
                        >
                          Save Retrospective
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
