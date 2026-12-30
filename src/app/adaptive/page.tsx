"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Brain,
  CheckCircle2,
  Eye,
  EyeOff,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { formatShortDate } from "@/lib/utils";
import type {
  AdaptivePlanRecommendation,
  TwinMemoryCategory,
  TwinMemoryItem,
} from "@/types/lifeloop";

export default function AdaptiveAndMemoryPage() {
  const [plan, setPlan] = useState<{
    overallReadinessScore: number;
    planStatus: string;
    recommendations: AdaptivePlanRecommendation[];
  } | null>(null);
  const [memories, setMemories] = useState<TwinMemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Memory form
  const [memTitle, setMemTitle] = useState("");
  const [memContent, setMemContent] = useState("");
  const [memCategory, setMemCategory] = useState<TwinMemoryCategory>("lesson");
  const [memImportance, setMemImportance] = useState(4);
  const [memPinned, setMemPinned] = useState(false);
  const [busy, setBusy] = useState(false);

  async function refreshAll() {
    try {
      const [planRes, memRes] = await Promise.all([
        fetch("/api/adaptive-plan"),
        fetch("/api/memory"),
      ]);
      const planJson = await planRes.json();
      const memJson = await memRes.json();
      if (planJson.adaptivePlan) setPlan(planJson.adaptivePlan);
      if (memJson.memories) setMemories(memJson.memories);
    } catch {
      setError("Failed to load adaptive plan and memory vault.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  async function applyRecommendation(rec: AdaptivePlanRecommendation) {
    setBusy(true);
    setStatusMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/adaptive-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: rec.applyAction.type,
          payload: rec.applyAction.payload,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        setError(j.error || "Could not apply adaptation.");
        return;
      }
      setStatusMsg(`Applied adaptation: ${rec.applyAction.label}`);
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMemory(e: FormEvent) {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: memTitle.trim(),
          content: memContent.trim(),
          category: memCategory,
          importance: memImportance,
          pinned: memPinned,
          includeInAi: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save memory.");
        return;
      }
      setMemories((prev) => [json.memory, ...prev]);
      setMemTitle("");
      setMemContent("");
      setMemPinned(false);
      setStatusMsg("Memory stored in your user-controlled Digital Twin Vault.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleMemoryField(
    item: TwinMemoryItem,
    field: "pinned" | "includeInAi"
  ) {
    const res = await fetch(`/api/memory/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !item[field] }),
    });
    if (res.ok) {
      const json = await res.json();
      setMemories((prev) =>
        prev.map((m) => (m.id === item.id ? json.memory : m))
      );
    }
  }

  async function deleteMemory(id: string) {
    const res = await fetch(`/api/memory/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMemories((prev) => prev.filter((m) => m.id !== id));
    }
  }

  const activeAiMemoryCount = memories.filter((m) => m.includeInAi).length;

  return (
    <AppShell
      title="Adaptive Plans & AI Twin Memory"
      subtitle="Automatically recalibrate your life plans from real-world progress and control exactly what your AI Digital Twin remembers."
    >
      {loading ? (
        <div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />
      ) : (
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

          {/* ADAPTIVE LIFE PLANS */}
          {plan && (
            <section className="ll-glass-cyan rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300">
                    <Wand2 aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-slate-50">
                      Adaptive Life Plans Engine
                    </h2>
                    <p className="text-xs text-slate-300">
                      Live recalibrations derived from your experiments, habits,
                      savings buffer, milestones, and decision journal.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-cyan-400/30 bg-[#050b1d] px-4 py-2 text-center">
                    <p className="font-mono-telemetry text-lg font-bold text-cyan-300">
                      {plan.overallReadinessScore}/100
                    </p>
                    <p className="text-[10px] text-slate-400 uppercase">
                      {plan.planStatus.replace("_", " ")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {plan.recommendations.map((rec) => {
                  const badgeCls =
                    rec.severity === "urgent"
                      ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                      : rec.severity === "adjust"
                        ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                        : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200";
                  return (
                    <article
                      key={rec.id}
                      className="flex flex-col rounded-2xl border border-indigo-400/25 bg-[#060c1f]/90 p-5 text-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-50">
                          {rec.title}
                        </h3>
                        <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${badgeCls}`}>
                          {rec.severity}
                        </span>
                      </div>
                      <p className="text-slate-300">
                        <strong className="text-slate-100">Observed Signal:</strong>{" "}
                        {rec.evidenceSummary}
                      </p>
                      <p className="text-cyan-100/90">
                        <strong className="text-cyan-300">Suggested Revision:</strong>{" "}
                        {rec.suggestedChange}
                      </p>
                      <p className="text-slate-400">
                        Expected Impact: {rec.expectedImpact}
                      </p>
                      <div className="pt-2 mt-auto">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void applyRecommendation(rec)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-4 text-xs font-semibold text-slate-950 hover:brightness-110 disabled:opacity-50"
                        >
                          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                          {rec.applyAction.label}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* AI DIGITAL TWIN MEMORY VAULT */}
          <section className="ll-glass rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-500/20 text-purple-300">
                  <Brain aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-slate-50">
                    AI Digital Twin Memory ({memories.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    {activeAiMemoryCount} memory items actively shared with the
                    What-If Simulator &amp; AI Assistant. Pause or delete any item anytime.
                  </p>
                </div>
              </div>
            </div>

            {/* Add Memory Form */}
            <form onSubmit={handleAddMemory} className="rounded-2xl border border-indigo-400/20 bg-[#060c1f]/80 p-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  aria-label="Memory title"
                  required
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="e.g. Prefer remote roles to avoid 2h daily commute"
                  className="min-h-[42px] rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100 sm:col-span-2"
                />
                <select
                  aria-label="Memory category"
                  value={memCategory}
                  onChange={(e) => setMemCategory(e.target.value as TwinMemoryCategory)}
                  className="min-h-[42px] rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
                >
                  <option value="lesson">Lesson Learned</option>
                  <option value="decision">Past Decision</option>
                  <option value="goal">Long-Term Goal</option>
                  <option value="constraint">Hard Constraint</option>
                  <option value="experiment">Experiment Result</option>
                  <option value="voice_note">Voice Decision Note</option>
                </select>
              </div>
              <textarea
                rows={2}
                aria-label="Memory details"
                required
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Write the principle, constraint, or real-world lesson your AI Life Twin should recall..."
                className="w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 py-2 text-xs text-slate-100"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                  <label className="flex items-center gap-2">
                    <span>Importance ({memImportance}/5)</span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={memImportance}
                      onChange={(e) => setMemImportance(Number(e.target.value))}
                      className="w-24"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={memPinned}
                      onChange={(e) => setMemPinned(e.target.checked)}
                      className="h-4 w-4"
                    />
                    <span>Pin to top</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-purple-500/25 border border-purple-400/40 px-4 text-xs font-semibold text-purple-100 hover:bg-purple-500/35"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Save to Twin Memory
                </button>
              </div>
            </form>

            {/* Memory List */}
            {memories.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-400">
                No memories saved yet. Add constraints or lessons above—or save
                insights automatically from the Decision Journal and Voice Assistant.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {memories.map((mem) => (
                  <article
                    key={mem.id}
                    className={`rounded-2xl border p-4 text-xs space-y-2 ${
                      mem.includeInAi
                        ? "border-purple-400/30 bg-white/[0.03]"
                        : "border-white/10 bg-white/[0.01] opacity-65"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-md bg-purple-500/20 px-2 py-0.5 font-mono-telemetry text-[10px] text-purple-200 uppercase">
                          {mem.category.replace("_", " ")}
                        </span>
                        <span className="ml-2 text-[10px] text-slate-400">
                          {formatShortDate(mem.updatedAt)} · ★ {mem.importance}/5
                        </span>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-100">
                          {mem.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-pressed={mem.pinned}
                          aria-label={mem.pinned ? "Unpin memory" : "Pin memory"}
                          onClick={() => void toggleMemoryField(mem, "pinned")}
                          className={`rounded-lg p-1.5 ${
                            mem.pinned
                              ? "bg-cyan-500/25 text-cyan-200"
                              : "text-slate-400 hover:bg-white/10"
                          }`}
                        >
                          <Pin aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-pressed={mem.includeInAi}
                          aria-label={
                            mem.includeInAi
                              ? "Exclude memory from AI prompts"
                              : "Include memory in AI prompts"
                          }
                          onClick={() => void toggleMemoryField(mem, "includeInAi")}
                          className={`rounded-lg p-1.5 ${
                            mem.includeInAi
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {mem.includeInAi ? (
                            <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete memory ${mem.title}`}
                          onClick={() => void deleteMemory(mem.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="leading-relaxed text-slate-300">{mem.content}</p>
                    <p className="text-[10px] text-slate-500">
                      AI Recall:{" "}
                      <strong className={mem.includeInAi ? "text-emerald-300" : "text-slate-400"}>
                        {mem.includeInAi ? "Active in Simulator & Assistant" : "Paused (Private Archive Only)"}
                      </strong>
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
