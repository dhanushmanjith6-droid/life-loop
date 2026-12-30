"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  FlaskConical,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { formatCurrency, formatShortDate } from "@/lib/utils";
import type { DashboardSnapshot, ProgressMilestone } from "@/types/lifeloop";

const CHART_COLORS = ["#22d3ee", "#8b5cf6", "#a855f7", "#10b981", "#f59e0b"];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick-add Milestone form
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneCategory, setMilestoneCategory] =
    useState<ProgressMilestone["category"]>("milestone");
  const [milestoneProgress, setMilestoneProgress] = useState(25);

  // Quick-add Savings form
  const [savingsAmount, setSavingsAmount] = useState("");
  const [savingsLabel, setSavingsLabel] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  async function refreshDashboard() {
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not load dashboard.");
        return;
      }
      setData(json);
    } catch {
      setError("Failed to connect to dashboard API.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshDashboard();
  }, []);

  async function toggleHabit(habitId: string) {
    if (!data) return;
    const updatedHabits = data.profile.habits.map((h) =>
      h.id === habitId
        ? {
            ...h,
            completedToday: !h.completedToday,
            streakDays: !h.completedToday
              ? h.streakDays + 1
              : Math.max(0, h.streakDays - 1),
          }
        : h
    );
    setData({
      ...data,
      profile: { ...data.profile, habits: updatedHabits },
    });
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ habits: updatedHabits }),
    });
    void refreshDashboard();
  }

  async function handleAddMilestone(e: FormEvent) {
    e.preventDefault();
    if (!milestoneTitle.trim()) return;
    setBusyAction(true);
    try {
      await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: milestoneTitle.trim(),
          category: milestoneCategory,
          progressPercent: milestoneProgress,
          status: milestoneProgress >= 100 ? "completed" : "in_progress",
        }),
      });
      setMilestoneTitle("");
      setMilestoneProgress(25);
      await refreshDashboard();
    } finally {
      setBusyAction(false);
    }
  }

  async function advanceMilestone(m: ProgressMilestone) {
    const nextProgress = m.progressPercent >= 100 ? 100 : Math.min(100, m.progressPercent + 25);
    await fetch(`/api/dashboard/milestones/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        progressPercent: nextProgress,
        status: nextProgress >= 100 ? "completed" : "in_progress",
      }),
    });
    await refreshDashboard();
  }

  async function handleAddSavings(e: FormEvent) {
    e.preventDefault();
    const num = Number(savingsAmount);
    if (!num || !savingsLabel.trim() || !data) return;
    setBusyAction(true);
    try {
      await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "savings",
          amount: num,
          currency: data.profile.financial.currency || "USD",
          label: savingsLabel.trim(),
        }),
      });
      setSavingsAmount("");
      setSavingsLabel("");
      await refreshDashboard();
    } finally {
      setBusyAction(false);
    }
  }

  const currency = data?.profile.financial.currency || "USD";
  const savingsPct = data
    ? Math.min(
        100,
        Math.round(
          (data.stats.totalMoneySaved / Math.max(1, data.stats.savingsTarget)) * 100
        )
      )
    : 0;

  const skillChartData =
    data && data.profile.skills.length > 0
      ? data.profile.skills.slice(0, 7).map((s) => ({
          name: s.name.length > 14 ? `${s.name.slice(0, 12)}…` : s.name,
          proficiency: s.proficiency,
        }))
      : [
          { name: "Add skills", proficiency: 20 },
          { name: "in My Life Twin", proficiency: 40 },
        ];

  const completionDonut = data
    ? [
        { name: "Completed Today", value: Math.max(0, data.stats.habitCompletionRate) },
        { name: "Remaining", value: Math.max(1, 100 - data.stats.habitCompletionRate) },
      ]
    : [];

  return (
    <AppShell
      title="Life Twin Dashboard"
      subtitle="Track goals, habits, skills, savings, learning momentum, active experiments, and personal milestones."
    >
      {loading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-800/40" />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-3xl bg-slate-800/40" />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <DisclaimerBanner
            aiMode={data.runtimeStatus.aiMode}
            aiModel={data.runtimeStatus.aiModel}
            compact
          />

          {/* Onboarding nudge if profile is sparse */}
          {!data.profile.onboardingCompleted && (
            <div className="ll-glass-cyan flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
              <div>
                <p className="text-sm font-semibold text-cyan-200">
                  Calibrate Your Life Twin for Deeper Simulations
                </p>
                <p className="mt-0.5 text-xs text-slate-300">
                  Add your current skills, weekly hours, and financial goals so
                  What-If scenarios reflect your real constraints.
                </p>
              </div>
              <Link
                href="/onboarding"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:brightness-110"
              >
                Complete Profile Setup
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          )}

          {/* Top KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="ll-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Goals Completed</span>
                <Target aria-hidden="true" className="h-4 w-4 text-cyan-300" />
              </div>
              <p className="mt-2 font-mono-telemetry text-3xl font-bold text-slate-50">
                {data.stats.goalsCompleted}
                <span className="text-base font-normal text-slate-400">
                  /{Math.max(1, data.stats.totalGoals)}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {data.stats.completedMilestones} personal milestones reached
              </p>
            </div>

            <div className="ll-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Money Saved (User Logged)</span>
                <PiggyBank aria-hidden="true" className="h-4 w-4 text-emerald-300" />
              </div>
              <p className="mt-2 font-mono-telemetry text-3xl font-bold text-emerald-300">
                {formatCurrency(data.stats.totalMoneySaved, currency)}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                  style={{ width: `${savingsPct}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {savingsPct}% of annual target ({formatCurrency(data.stats.savingsTarget, currency)})
              </p>
            </div>

            <div className="ll-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Skills &amp; Learning Progress</span>
                <BookOpen aria-hidden="true" className="h-4 w-4 text-purple-300" />
              </div>
              <p className="mt-2 font-mono-telemetry text-3xl font-bold text-purple-200">
                {data.stats.learningProgressAvg}%
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {data.stats.skillsCount} skills tracked · avg {data.stats.averageSkillProficiency}/100
              </p>
            </div>

            <div className="ll-glass rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Active Experiments &amp; Sims</span>
                <FlaskConical aria-hidden="true" className="h-4 w-4 text-cyan-300" />
              </div>
              <p className="mt-2 font-mono-telemetry text-3xl font-bold text-cyan-200">
                {data.stats.activeExperimentsCount}
                <span className="ml-2 text-sm font-normal text-slate-400">
                  active · {data.stats.simulationsRun} sims
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Real-world tests validating simulated paths
              </p>
            </div>
          </div>

          {/* Interactive Charts Row: Skills Developed + Daily Habits Ring */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="ll-glass rounded-3xl p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-50">
                    Skills Developed Profile
                  </h2>
                  <p className="text-xs text-slate-400">
                    Current proficiency index synced directly with My Life Twin
                  </p>
                </div>
                <Link
                  href="/profile"
                  className="text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Edit Skills
                </Link>
              </div>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090f24",
                        border: "1px solid rgba(34,211,238,0.35)",
                        borderRadius: "12px",
                        color: "#f8fafc",
                      }}
                    />
                    <Bar dataKey="proficiency" radius={[8, 8, 0, 0]}>
                      {skillChartData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Current Habits Check-In */}
            <section className="ll-glass rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-50">
                  Daily Habits ({data.stats.habitCompletionRate}%)
                </h2>
                <TrendingUp aria-hidden="true" className="h-4 w-4 text-cyan-300" />
              </div>

              <div className="mx-auto my-2 h-36 w-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={completionDonut}
                      dataKey="value"
                      innerRadius={44}
                      outerRadius={60}
                      stroke="none"
                      startAngle={90}
                      endAngle={-270}
                    >
                      <Cell fill="#22d3ee" />
                      <Cell fill="#1e293b" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="space-y-2">
                {data.profile.habits.map((habit) => (
                  <li key={habit.id}>
                    <button
                      type="button"
                      onClick={() => toggleHabit(habit.id)}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs transition hover:border-cyan-400/40"
                    >
                      <span className="flex items-center gap-2">
                        {habit.completedToday ? (
                          <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Circle aria-hidden="true" className="h-4 w-4 text-slate-500" />
                        )}
                        <span
                          className={
                            habit.completedToday
                              ? "text-slate-400 line-through"
                              : "font-medium text-slate-100"
                          }
                        >
                          {habit.name}
                        </span>
                      </span>
                      <span className="font-mono-telemetry text-[11px] text-purple-300">
                        {habit.streakDays}d
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Milestones & Money Saved Ledger */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Personal Milestones & Learning Progress */}
            <section className="ll-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award aria-hidden="true" className="h-5 w-5 text-purple-300" />
                  <h2 className="text-base font-bold text-slate-50">
                    Personal Milestones &amp; Learning Progress
                  </h2>
                </div>
              </div>

              <form onSubmit={handleAddMilestone} className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  aria-label="New milestone title"
                  required
                  value={milestoneTitle}
                  onChange={(e) => setMilestoneTitle(e.target.value)}
                  placeholder="e.g. Finish TypeScript module"
                  className="min-h-[42px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-xs text-slate-100 sm:col-span-2"
                />
                <select
                  aria-label="Milestone category"
                  value={milestoneCategory}
                  onChange={(e) =>
                    setMilestoneCategory(
                      e.target.value as ProgressMilestone["category"]
                    )
                  }
                  className="min-h-[42px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-2.5 text-xs text-slate-100"
                >
                  <option value="milestone">Milestone</option>
                  <option value="learning">Learning</option>
                  <option value="goal">Goal</option>
                  <option value="skill">Skill</option>
                  <option value="financial">Financial</option>
                </select>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-purple-500/25 px-3 text-xs font-semibold text-purple-100 hover:bg-purple-500/35"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Add
                </button>
              </form>

              <div className="space-y-2.5">
                {data.milestones.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-slate-400">
                    No milestones logged yet. Add a goal, learning checkpoint, or skill target above.
                  </p>
                ) : (
                  data.milestones.slice(0, 6).map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-slate-100">
                            {m.title}
                          </span>
                          <span className="ml-2 rounded-md bg-purple-500/20 px-2 py-0.5 text-[10px] font-medium text-purple-200 uppercase">
                            {m.category}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => advanceMilestone(m)}
                          disabled={m.progressPercent >= 100}
                          className="rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
                        >
                          {m.progressPercent >= 100 ? "Completed" : "+25%"}
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all"
                            style={{ width: `${m.progressPercent}%` }}
                          />
                        </div>
                        <span className="font-mono-telemetry text-xs text-cyan-300">
                          {m.progressPercent}%
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* User-Entered Savings Ledger */}
            <section className="ll-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PiggyBank aria-hidden="true" className="h-5 w-5 text-emerald-300" />
                  <h2 className="text-base font-bold text-slate-50">
                    Savings Progress Log
                  </h2>
                </div>
                <span className="font-mono-telemetry text-xs text-emerald-300">
                  Total: {formatCurrency(data.stats.totalMoneySaved, currency)}
                </span>
              </div>

              <form onSubmit={handleAddSavings} className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  aria-label="Savings entry description"
                  required
                  value={savingsLabel}
                  onChange={(e) => setSavingsLabel(e.target.value)}
                  placeholder="e.g. Monthly emergency transfer"
                  className="min-h-[42px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-xs text-slate-100 sm:col-span-2"
                />
                <input
                  type="number"
                  aria-label="Amount saved"
                  required
                  step="any"
                  value={savingsAmount}
                  onChange={(e) => setSavingsAmount(e.target.value)}
                  placeholder={`Amount (${currency})`}
                  className="min-h-[42px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  disabled={busyAction}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-emerald-500/25 px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/35"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Log
                </button>
              </form>

              <div className="space-y-2">
                {data.savingsEntries.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-slate-400">
                    Log deposits whenever you set money aside toward a simulated goal or runway buffer.
                  </p>
                ) : (
                  data.savingsEntries.slice(0, 6).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-100">{entry.label}</p>
                        <p className="text-[11px] text-slate-400">
                          {formatShortDate(entry.entryDate)}
                        </p>
                      </div>
                      <span
                        className={`font-mono-telemetry font-semibold ${
                          entry.amount >= 0 ? "text-emerald-300" : "text-rose-300"
                        }`}
                      >
                        {entry.amount >= 0 ? "+" : ""}
                        {formatCurrency(entry.amount, entry.currency)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Recent Simulations & Active Experiments */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="ll-glass rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-50">
                  Recent What-If Simulations
                </h2>
                <Link
                  href="/simulator"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Open Simulator
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 space-y-2.5">
                {data.recentSimulations.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-purple-400/30 p-6 text-center">
                    <Sparkles aria-hidden="true" className="mx-auto h-6 w-6 text-purple-300" />
                    <p className="mt-2 text-sm font-medium text-slate-200">
                      Run your first What-If simulation
                    </p>
                    <Link
                      href="/simulator"
                      className="mt-3 inline-flex rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950"
                    >
                      Launch What-If Simulator
                    </Link>
                  </div>
                ) : (
                  data.recentSimulations.map((sim) => (
                    <Link
                      key={sim.id}
                      href={`/compare?simId=${sim.id}`}
                      className="block rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition hover:border-cyan-400/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-100">
                          {sim.title}
                        </p>
                        <span className="rounded-md bg-purple-500/20 px-2 py-0.5 font-mono-telemetry text-[10px] text-purple-200">
                          {sim.scenarios.length} paths
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                        {sim.question}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </section>

            <section className="ll-glass rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-50">
                  Active Life Experiments
                </h2>
                <Link
                  href="/experiments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Manage Experiments
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 space-y-2.5">
                {data.activeExperiments.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-cyan-400/30 p-6 text-center">
                    <FlaskConical aria-hidden="true" className="mx-auto h-6 w-6 text-cyan-300" />
                    <p className="mt-2 text-sm font-medium text-slate-200">
                      Test a decision in real life for 21–30 days
                    </p>
                    <Link
                      href="/experiments"
                      className="mt-3 inline-flex rounded-xl bg-cyan-400/20 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/30"
                    >
                      Start a Life Experiment
                    </Link>
                  </div>
                ) : (
                  data.activeExperiments.slice(0, 4).map((exp) => (
                    <Link
                      key={exp.id}
                      href="/experiments"
                      className="block rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition hover:border-cyan-400/40"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-100">
                          {exp.title}
                        </p>
                        <span className="font-mono-telemetry text-xs text-cyan-300">
                          {exp.logs.length}/{exp.durationDays} days
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        Target: {exp.targetDailyMinutes} min/day · {exp.targetMetricValue}{" "}
                        {exp.targetMetricUnit}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
