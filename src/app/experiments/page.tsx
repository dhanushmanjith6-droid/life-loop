"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  FlaskConical,
  PauseCircle,
  PlayCircle,
  Plus,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { EXPERIMENT_TEMPLATES } from "@/lib/db/defaults";
import { formatShortDate } from "@/lib/utils";
import type {
  ExperimentVarianceReport,
  LifeExperiment,
} from "@/types/lifeloop";

type EnrichedExperiment = LifeExperiment & {
  variance: ExperimentVarianceReport;
};

function ExperimentsContent() {
  const searchParams = useSearchParams();
  const scenarioIdParam = searchParams.get("scenarioId");
  const titleParam = searchParams.get("title");
  const hoursParam = searchParams.get("hours");

  const [experiments, setExperiments] = useState<EnrichedExperiment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Create experiment form
  const [title, setTitle] = useState(titleParam || "");
  const [category, setCategory] = useState("skills");
  const [description, setDescription] = useState("");
  const [durationDays, setDurationDays] = useState(30);
  const [targetDailyMinutes, setTargetDailyMinutes] = useState(
    hoursParam ? Math.round((Number(hoursParam) * 60) / 7) : 60
  );
  const [targetMetricLabel, setTargetMetricLabel] = useState("Sessions completed");
  const [targetMetricValue, setTargetMetricValue] = useState(30);
  const [targetMetricUnit, setTargetMetricUnit] = useState("sessions");
  const [expectedWeeklyHours, setExpectedWeeklyHours] = useState(
    hoursParam ? Number(hoursParam) : 7
  );
  const [expectedBudgetImpact, setExpectedBudgetImpact] = useState(0);

  // Daily check-in log form
  const [minutesSpent, setMinutesSpent] = useState(45);
  const [metricDelta, setMetricDelta] = useState(1);
  const [spendOrSaved, setSpendOrSaved] = useState(0);
  const [energyRating, setEnergyRating] = useState(4);
  const [completed, setCompleted] = useState(true);
  const [reflection, setReflection] = useState("");

  async function loadExperiments() {
    try {
      const res = await fetch("/api/experiments");
      const json = await res.json();
      const list = (json.experiments as EnrichedExperiment[]) ?? [];
      setExperiments(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch {
      setError("Failed to load life experiments.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExperiments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createNewExperiment(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/experiments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linkedScenarioId: scenarioIdParam || null,
          title: title.trim(),
          category,
          description: description.trim(),
          durationDays,
          targetDailyMinutes,
          targetMetricLabel,
          targetMetricValue,
          targetMetricUnit,
          simulatedExpectation: {
            expectedWeeklyHours,
            expectedBudgetImpact,
            expectedSkillGain: 15,
            expectedConfidence: 70,
            notes: scenarioIdParam
              ? "Linked directly from What-If Simulator scenario"
              : "Custom life experiment",
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not create experiment.");
        return;
      }
      const created = json.experiment as EnrichedExperiment;
      setExperiments((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setTitle("");
      setDescription("");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogCheckIn(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/experiments/${selectedId}/logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed,
          minutesSpent,
          metricDelta,
          spendOrSaved,
          energyRating,
          reflection,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not log daily check-in.");
        return;
      }
      if (json.experiment) {
        setExperiments((prev) =>
          prev.map((item) =>
            item.id === selectedId ? (json.experiment as EnrichedExperiment) : item
          )
        );
      }
      setReflection("");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(exp: EnrichedExperiment) {
    const next = exp.status === "active" ? "completed" : "active";
    const res = await fetch(`/api/experiments/${exp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      setExperiments((prev) =>
        prev.map((item) => (item.id === exp.id ? { ...item, status: next } : item))
      );
    }
  }

  const activeExperiment =
    experiments.find((e) => e.id === selectedId) ?? experiments[0] ?? null;

  const varianceChartData = activeExperiment
    ? [
        {
          metric: "Weekly Hours",
          Simulated: activeExperiment.variance.expectedWeeklyHours,
          Actual: activeExperiment.variance.actualWeeklyHours,
        },
        {
          metric: "Progress %",
          Simulated: Math.min(
            100,
            Math.round(
              (Math.max(1, activeExperiment.variance.daysLogged) /
                activeExperiment.durationDays) *
                100
            )
          ),
          Actual: activeExperiment.variance.metricProgressPercent,
        },
        {
          metric: "Consistency %",
          Simulated: 85,
          Actual: activeExperiment.variance.completionRatePercent,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Quick-Start Templates */}
      <section className="ll-glass rounded-3xl p-5">
        <p className="font-mono-telemetry text-xs text-cyan-300 uppercase">
          Proven Real-World Life Experiment Templates
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {EXPERIMENT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setTitle(tpl.title);
                setCategory(tpl.category);
                setDescription(tpl.description);
                setDurationDays(tpl.durationDays);
                setTargetDailyMinutes(tpl.targetDailyMinutes);
                setTargetMetricLabel(tpl.targetMetricLabel);
                setTargetMetricValue(tpl.targetMetricValue);
                setTargetMetricUnit(tpl.targetMetricUnit);
                setExpectedWeeklyHours(tpl.expectedWeeklyHours);
                setExpectedBudgetImpact(tpl.expectedBudgetImpact);
              }}
              className="rounded-2xl border border-indigo-400/25 bg-white/[0.03] p-3.5 text-left transition hover:border-cyan-400/50 hover:bg-cyan-500/10"
            >
              <p className="font-mono-telemetry text-[10px] text-purple-300 uppercase">
                {tpl.durationDays} Days
              </p>
              <p className="mt-1 text-xs font-bold text-slate-100">{tpl.title}</p>
              <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                {tpl.targetDailyMinutes} min/day · {tpl.expectedWeeklyHours}h/wk
              </p>
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Create New Experiment Form */}
      <form
        onSubmit={createNewExperiment}
        className="ll-glass rounded-3xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-50">
            <FlaskConical aria-hidden="true" className="h-5 w-5 text-cyan-300" />
            Launch a Life Experiment
          </h2>
          {scenarioIdParam && (
            <span className="rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-1 text-xs text-purple-200">
              Linked to Simulated Scenario
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="exp-title" className="mb-1 block text-xs text-slate-300">
              Experiment Title
            </label>
            <input
              id="exp-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 30-Day Coding Challenge"
              className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="exp-days" className="mb-1 block text-xs text-slate-300">
              Duration (Days)
            </label>
            <input
              id="exp-days"
              type="number"
              min={3}
              max={365}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="exp-sim-hrs" className="mb-1 block text-xs text-slate-300">
              Simulated Weekly Hrs
            </label>
            <input
              id="exp-sim-hrs"
              type="number"
              min={0.5}
              max={60}
              step={0.5}
              value={expectedWeeklyHours}
              onChange={(e) => setExpectedWeeklyHours(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="exp-metric-label" className="mb-1 block text-xs text-slate-300">
              Target Metric Label
            </label>
            <input
              id="exp-metric-label"
              type="text"
              value={targetMetricLabel}
              onChange={(e) => setTargetMetricLabel(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="exp-metric-val" className="mb-1 block text-xs text-slate-300">
              Target Value ({targetMetricUnit})
            </label>
            <input
              id="exp-metric-val"
              type="number"
              min={1}
              value={targetMetricValue}
              onChange={(e) => setTargetMetricValue(Number(e.target.value))}
              className="min-h-[42px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-4 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Start Real-World Experiment
            </button>
          </div>
        </div>
      </form>

      {/* Active Experiments List + Reality vs Simulation Tracker */}
      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-slate-800/40" />
      ) : experiments.length === 0 ? (
        <div className="ll-glass rounded-3xl p-8 text-center text-sm text-slate-400">
          Pick one of the templates above or design your own micro-experiment to
          begin comparing actual execution against simulated assumptions.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Experiment List */}
          <div className="space-y-2.5">
            {experiments.map((exp) => {
              const selected = activeExperiment?.id === exp.id;
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => setSelectedId(exp.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-cyan-400/60 bg-cyan-500/15"
                      : "border-white/10 bg-white/[0.03] hover:border-indigo-400/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-slate-100">
                      {exp.title}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        exp.status === "completed"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-cyan-500/20 text-cyan-200"
                      }`}
                    >
                      {exp.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {exp.variance.daysLogged}/{exp.durationDays} logs ·{" "}
                    {exp.variance.completionRatePercent}% consistency
                  </p>
                  {exp.linkedScenarioName && (
                    <p className="mt-1 truncate text-[11px] text-purple-300">
                      Linked: {exp.linkedScenarioName}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Detail + Reality vs Simulation Variance Panel */}
          {activeExperiment && (
            <div className="space-y-5">
              <section className="ll-glass-cyan rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono-telemetry text-xs text-cyan-300 uppercase">
                      Reality vs. Original Simulation Comparison
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-50">
                      {activeExperiment.title}
                    </h2>
                    {activeExperiment.description && (
                      <p className="mt-1 text-xs text-slate-300">
                        {activeExperiment.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStatus(activeExperiment)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10"
                  >
                    {activeExperiment.status === "active" ? (
                      <>
                        <PauseCircle aria-hidden="true" className="h-4 w-4 text-emerald-300" />
                        Mark Completed
                      </>
                    ) : (
                      <>
                        <PlayCircle aria-hidden="true" className="h-4 w-4 text-cyan-300" />
                        Resume Active
                      </>
                    )}
                  </button>
                </div>

                {/* Variance Metrics */}
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-white/10 bg-[#060c1f] p-3.5">
                    <p className="text-[11px] text-slate-400">Actual vs Sim Hrs/Wk</p>
                    <p className="mt-1 font-mono-telemetry text-lg font-bold text-cyan-300">
                      {activeExperiment.variance.actualWeeklyHours}h{" "}
                      <span className="text-xs font-normal text-slate-400">
                        vs {activeExperiment.variance.expectedWeeklyHours}h
                      </span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#060c1f] p-3.5">
                    <p className="text-[11px] text-slate-400">Metric Progress</p>
                    <p className="mt-1 font-mono-telemetry text-lg font-bold text-purple-200">
                      {activeExperiment.variance.actualTotalMetric}/
                      {activeExperiment.targetMetricValue}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        {activeExperiment.targetMetricUnit}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#060c1f] p-3.5">
                    <p className="text-[11px] text-slate-400">Avg Energy Rating</p>
                    <p className="mt-1 font-mono-telemetry text-lg font-bold text-emerald-300">
                      {activeExperiment.variance.averageEnergy || "—"}/5
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#060c1f] p-3.5">
                    <p className="text-[11px] text-slate-400">Alignment Status</p>
                    <p className="mt-1 text-sm font-bold text-slate-100 capitalize">
                      {activeExperiment.variance.alignmentStatus.replace("_", " ")}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-cyan-400/20 bg-[#050b1d] p-4 text-xs text-slate-200">
                  <p className="flex items-start gap-2">
                    <TrendingUp aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                    <span>{activeExperiment.variance.insightSummary}</span>
                  </p>
                </div>

                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={varianceChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="metric" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#090f24",
                          border: "1px solid rgba(34,211,238,0.4)",
                          borderRadius: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="Simulated" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Actual" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* Daily Check-In Logger */}
              <form
                onSubmit={handleLogCheckIn}
                className="ll-glass rounded-3xl p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-50">
                  Log Today&apos;s Real-World Check-In
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label htmlFor="log-min" className="mb-1 block text-xs text-slate-300">
                      Minutes Spent
                    </label>
                    <input
                      id="log-min"
                      type="number"
                      min={0}
                      max={720}
                      value={minutesSpent}
                      onChange={(e) => setMinutesSpent(Number(e.target.value))}
                      className="min-h-[42px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="log-delta" className="mb-1 block text-xs text-slate-300">
                      {activeExperiment.targetMetricLabel} (+{activeExperiment.targetMetricUnit})
                    </label>
                    <input
                      id="log-delta"
                      type="number"
                      step="any"
                      value={metricDelta}
                      onChange={(e) => setMetricDelta(Number(e.target.value))}
                      className="min-h-[42px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="log-fin" className="mb-1 block text-xs text-slate-300">
                      Saved (+) / Spent (−)
                    </label>
                    <input
                      id="log-fin"
                      type="number"
                      step="any"
                      value={spendOrSaved}
                      onChange={(e) => setSpendOrSaved(Number(e.target.value))}
                      className="min-h-[42px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="log-energy" className="mb-1 block text-xs text-slate-300">
                      Energy &amp; Enjoyment ({energyRating}/5)
                    </label>
                    <input
                      id="log-energy"
                      type="range"
                      min={1}
                      max={5}
                      value={energyRating}
                      onChange={(e) => setEnergyRating(Number(e.target.value))}
                      className="mt-2.5 w-full"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={completed}
                      onChange={(e) => setCompleted(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Completed today&apos;s commitment
                  </label>
                  <input
                    type="text"
                    aria-label="Reflection note"
                    value={reflection}
                    onChange={(e) => setReflection(e.target.value)}
                    placeholder="Short reflection: what felt harder or easier than simulated?"
                    className="min-h-[42px] flex-1 rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-400 px-5 text-xs font-semibold text-slate-950 hover:brightness-110 disabled:opacity-50"
                  >
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                    Log Check-In
                  </button>
                </div>

                {/* Recent Logs */}
                {activeExperiment.logs.length > 0 && (
                  <div className="space-y-2 border-t border-white/10 pt-4">
                    <p className="text-xs font-semibold text-slate-300">
                      Recent Check-In History
                    </p>
                    {activeExperiment.logs.slice(0, 6).map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono-telemetry text-cyan-300">
                            {formatShortDate(log.logDate)}
                          </span>{" "}
                          · {log.minutesSpent} min · +{log.metricDelta}{" "}
                          {activeExperiment.targetMetricUnit} · Energy {log.energyRating}/5
                          {log.reflection && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              &ldquo;{log.reflection}&rdquo;
                            </p>
                          )}
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            log.completed
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {log.completed ? "Done" : "Partial"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ExperimentsPage() {
  return (
    <AppShell
      title="Life Experiments"
      subtitle="Run low-risk 21- to 30-day real-world trials and compare actual results directly against original simulations."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />}>
        <ExperimentsContent />
      </Suspense>
    </AppShell>
  );
}
