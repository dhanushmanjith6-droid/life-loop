"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  Check,
  Flag,
  GitFork,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { formatCurrency } from "@/lib/utils";
import type { Scenario, Simulation, TimelineHorizonKey } from "@/types/lifeloop";

const HORIZONS: Array<{ key: TimelineHorizonKey; label: string }> = [
  { key: "current", label: "Current Situation" },
  { key: "30d", label: "30-Day Plan" },
  { key: "90d", label: "90-Day Progress" },
  { key: "6m", label: "6-Month Milestones" },
  { key: "1y", label: "1-Year Possibilities" },
  { key: "5y", label: "5-Year Scenarios" },
];

const LINE_COLORS = ["#22d3ee", "#a855f7", "#10b981"];

function TimelineContent() {
  const searchParams = useSearchParams();
  const simIdParam = searchParams.get("simId");

  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [selectedSimId, setSelectedSimId] = useState<string>("");
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [focusedHorizon, setFocusedHorizon] = useState<TimelineHorizonKey | "all">("all");
  const [chartMetric, setChartMetric] = useState<"skill" | "cost">("skill");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/simulations")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.simulations as Simulation[]) ?? [];
        setSimulations(list);
        const sim = list.find((s) => s.id === simIdParam) ?? list[0];
        if (sim) {
          setSelectedSimId(sim.id);
          setComparedIds(sim.scenarios.slice(0, 3).map((s) => s.id));
        }
      })
      .finally(() => setLoading(false));
  }, [simIdParam]);

  const activeSim = useMemo(
    () => simulations.find((s) => s.id === selectedSimId) ?? simulations[0] ?? null,
    [simulations, selectedSimId]
  );

  const selectedScenarios: Scenario[] = useMemo(() => {
    if (!activeSim) return [];
    const matched = activeSim.scenarios.filter((s) => comparedIds.includes(s.id));
    return matched.length > 0 ? matched : activeSim.scenarios.slice(0, 2);
  }, [activeSim, comparedIds]);

  const trajectoryChartData = useMemo(() => {
    return HORIZONS.map((h) => {
      const point: Record<string, string | number> = { horizon: h.label.replace(" Possibilities", "").replace(" Scenarios", "").replace(" Milestones", "") };
      selectedScenarios.forEach((sc, idx) => {
        const step = sc.timeline.find((t) => t.horizon === h.key);
        point[`s${idx}`] =
          chartMetric === "skill"
            ? step?.skillReadinessIndex ?? 0
            : step?.estimatedCumulativeCost ?? 0;
      });
      return point;
    });
  }, [selectedScenarios, chartMetric]);

  function toggleCompare(id: string) {
    setComparedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />;
  }

  if (!activeSim) {
    return (
      <div className="ll-glass rounded-3xl p-10 text-center">
        <GitFork aria-hidden="true" className="mx-auto h-8 w-8 text-cyan-300" />
        <h2 className="mt-3 text-xl font-bold text-slate-50">
          No Future Timelines Generated Yet
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Run a What-If simulation to generate 30-day, 90-day, 6-month, 1-year,
          and 5-year visual timelines you can compare side by side.
        </p>
        <Link
          href="/simulator"
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950"
        >
          <Sparkles aria-hidden="true" className="h-4 w-4" />
          Open What-If Simulator
        </Link>
      </div>
    );
  }

  const visibleHorizons =
    focusedHorizon === "all"
      ? HORIZONS
      : HORIZONS.filter((h) => h.key === focusedHorizon);

  return (
    <div className="space-y-6">
      <DisclaimerBanner
        aiMode={activeSim.aiMode}
        aiModel={activeSim.aiModel}
        compact
      />

      {/* Simulation & Parallel Timeline Selector */}
      <section className="ll-glass rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <label
              htmlFor="timeline-sim-select"
              className="block font-mono-telemetry text-[11px] text-cyan-300 uppercase"
            >
              Active Simulation
            </label>
            <select
              id="timeline-sim-select"
              value={activeSim.id}
              onChange={(e) => {
                const next = simulations.find((s) => s.id === e.target.value);
                setSelectedSimId(e.target.value);
                if (next) setComparedIds(next.scenarios.slice(0, 3).map((s) => s.id));
              }}
              className="mt-1 min-h-[42px] rounded-xl border border-indigo-400/35 bg-[#050a1c] px-3 text-sm font-semibold text-slate-100"
            >
              {simulations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeSim.scenarios.map((sc, idx) => {
              const active = selectedScenarios.some((s) => s.id === sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCompare(sc.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-cyan-400/50 bg-cyan-500/15 text-slate-50"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                  />
                  <span>
                    {sc.label}: {sc.name}
                  </span>
                  {active && <Check aria-hidden="true" className="h-3.5 w-3.5 text-cyan-300" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Horizon Filter Pills */}
        <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setFocusedHorizon("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              focusedHorizon === "all"
                ? "bg-purple-500 text-white"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            All Horizons
          </button>
          {HORIZONS.map((h) => (
            <button
              key={h.key}
              type="button"
              onClick={() => setFocusedHorizon(h.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                focusedHorizon === h.key
                  ? "bg-cyan-400 text-slate-950"
                  : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </section>

      {/* Illustrative Trajectory Curve Chart */}
      <section className="ll-glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-50">
              Multi-Horizon Trajectory Comparison
            </h2>
            <p className="text-xs text-slate-400">
              Illustrative progression comparing selected timelines from today out to 5 years.
            </p>
          </div>
          <div className="flex rounded-xl border border-indigo-400/25 bg-[#050a1c] p-1 text-xs">
            <button
              type="button"
              onClick={() => setChartMetric("skill")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                chartMetric === "skill"
                  ? "bg-cyan-400 text-slate-950"
                  : "text-slate-300"
              }`}
            >
              Skill Readiness Index
            </button>
            <button
              type="button"
              onClick={() => setChartMetric("cost")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                chartMetric === "cost"
                  ? "bg-purple-500 text-white"
                  : "text-slate-300"
              }`}
            >
              Cumulative Est. Cost
            </button>
          </div>
        </div>

        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trajectoryChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="horizon" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#090f24",
                  border: "1px solid rgba(34,211,238,0.4)",
                  borderRadius: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {selectedScenarios.map((sc, idx) => (
                <Line
                  key={sc.id}
                  type="monotone"
                  name={`${sc.label}: ${sc.name}`}
                  dataKey={`s${idx}`}
                  stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                  strokeWidth={2.6}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Side-by-Side Visual Timeline Nodes */}
      <section className="space-y-4">
        {visibleHorizons.map((h, hIdx) => (
          <div
            key={h.key}
            className="ll-glass relative rounded-3xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/30 to-cyan-500/30 font-mono-telemetry text-xs font-bold text-cyan-200">
                  0{hIdx + 1}
                </span>
                <h2 className="text-base font-bold text-slate-50">{h.label}</h2>
              </div>
              <span className="font-mono-telemetry text-[11px] text-slate-400 uppercase">
                Horizon: {h.key}
              </span>
            </div>

            <div
              className={`mt-4 grid gap-4 ${
                selectedScenarios.length === 1
                  ? "grid-cols-1"
                  : selectedScenarios.length === 2
                    ? "md:grid-cols-2"
                    : "lg:grid-cols-3"
              }`}
            >
              {selectedScenarios.map((sc, idx) => {
                const node = sc.timeline.find((t) => t.horizon === h.key);
                if (!node) return null;
                return (
                  <article
                    key={sc.id}
                    className="flex flex-col rounded-2xl border border-indigo-400/20 bg-[#060c1f]/90 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-telemetry text-[11px] font-bold"
                        style={{ color: LINE_COLORS[idx % LINE_COLORS.length] }}
                      >
                        {sc.label} · {sc.name}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-100">
                      {node.headline}
                    </h3>

                    <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                      {node.actions.map((act, i) => (
                        <li key={i}>{act}</li>
                      ))}
                    </ul>

                    <div className="mt-3 rounded-xl border border-emerald-400/20 bg-emerald-950/20 p-2.5">
                      <p className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                        <Flag aria-hidden="true" className="h-3.5 w-3.5" />
                        Milestone
                      </p>
                      <p className="mt-0.5 text-slate-200">{node.milestone}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2 font-mono-telemetry text-[11px]">
                      <span className="text-slate-400">
                        Est. Spend:{" "}
                        <strong className="text-slate-100">
                          {formatCurrency(
                            node.estimatedCumulativeCost,
                            sc.estimatedCosts.currency
                          )}
                        </strong>
                      </span>
                      <span className="text-slate-400">
                        Skill Index:{" "}
                        <strong className="text-cyan-300">
                          {node.skillReadinessIndex}/100
                        </strong>
                      </span>
                    </div>

                    <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-amber-200/85">
                      <AlertCircle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{node.uncertaintyNote}</span>
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function TimelinePage() {
  return (
    <AppShell
      title="Interactive Future Timeline"
      subtitle="Compare Current → 30-day → 90-day → 6-month → 1-year → 5-year milestones side by side."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />}>
        <TimelineContent />
      </Suspense>
    </AppShell>
  );
}
