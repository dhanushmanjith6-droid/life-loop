"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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
  Activity,
  AlertTriangle,
  Dices,
  Flame,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { DEFAULT_MONTE_CARLO_ASSUMPTIONS } from "@/lib/intelligence/monte-carlo";
import {
  DEFAULT_STRESS_TEST,
  STRESS_TEST_PRESETS,
} from "@/lib/intelligence/stress-test";
import { formatCurrency } from "@/lib/utils";
import type {
  MonteCarloAssumptions,
  MonteCarloScenarioResult,
  SensitivityAnalysisReport,
  Simulation,
  StressTestConfig,
  StressTestScenarioOutcome,
} from "@/types/lifeloop";

const COLORS = ["#22d3ee", "#a855f7", "#10b981", "#f59e0b"];

interface LabResult {
  simulationId: string;
  simulationTitle: string;
  monteCarlo: MonteCarloScenarioResult[];
  sensitivity: SensitivityAnalysisReport;
  stressTest: StressTestScenarioOutcome[];
}

function SimulationLabContent() {
  const searchParams = useSearchParams();
  const simIdParam = searchParams.get("simId");

  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [selectedSimId, setSelectedSimId] = useState("");
  const [activeTab, setActiveTab] = useState<"monte-carlo" | "sensitivity" | "stress">(
    "monte-carlo"
  );
  const [mcConfig, setMcConfig] = useState<MonteCarloAssumptions>({
    ...DEFAULT_MONTE_CARLO_ASSUMPTIONS,
  });
  const [stressConfig, setStressConfig] = useState<StressTestConfig>({
    ...DEFAULT_STRESS_TEST,
  });
  const [selectedSweepKey, setSelectedSweepKey] = useState<string>("budgetAmount");
  const [result, setResult] = useState<LabResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = useCallback(
    async (simId: string, mc: MonteCarloAssumptions, stress: StressTestConfig) => {
      if (!simId) return;
      setRunning(true);
      setError(null);
      try {
        const res = await fetch("/api/intelligence/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            simulationId: simId,
            monteCarlo: mc,
            stressTest: stress,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Analysis failed.");
          return;
        }
        setResult(json as LabResult);
      } catch {
        setError("Network error running quantitative analysis.");
      } finally {
        setRunning(false);
      }
    },
    []
  );

  useEffect(() => {
    fetch("/api/simulations")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.simulations as Simulation[]) ?? [];
        setSimulations(list);
        const sim = list.find((s) => s.id === simIdParam) ?? list[0];
        if (sim) {
          setSelectedSimId(sim.id);
          void runAnalysis(sim.id, mcConfig, stressConfig);
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simIdParam]);

  const activeSim = simulations.find((s) => s.id === selectedSimId) ?? null;

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />;
  }

  if (simulations.length === 0) {
    return (
      <div className="ll-glass rounded-3xl p-10 text-center">
        <Dices aria-hidden="true" className="mx-auto h-9 w-9 text-cyan-300" />
        <h2 className="mt-3 text-xl font-bold text-slate-50">
          Simulation Lab Needs a Saved Simulation
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Create a What-If simulation first to run 2,500-trial Monte Carlo
          uncertainty bands, Sensitivity Tipping Points, and Stress Tests.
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

  // Combined Monte Carlo histogram data for chart
  const mcHistogramData =
    result?.monteCarlo[0]?.histogram.map((bucket, idx) => {
      const row: Record<string, string | number> = { bucket: bucket.bucket };
      result.monteCarlo.forEach((sc, sIdx) => {
        row[`s${sIdx}`] = sc.histogram[idx]?.pct ?? 0;
      });
      return row;
    }) ?? [];

  const activeSweep =
    result?.sensitivity.sweeps.find((s) => s.variableKey === selectedSweepKey) ??
    result?.sensitivity.sweeps[0] ??
    null;

  const sweepChartData =
    activeSweep?.points.map((pt) => {
      const row: Record<string, string | number> = { label: pt.label };
      activeSim?.scenarios.forEach((sc, idx) => {
        row[`s${idx}`] = pt.scoresByScenario[sc.id] ?? 0;
      });
      return row;
    }) ?? [];

  const stressBarData =
    result?.stressTest.map((st) => ({
      name: st.label,
      Baseline: st.baselineFit,
      Stressed: st.stressedFit,
    })) ?? [];

  return (
    <div className="space-y-6">
      <DisclaimerBanner compact />

      {/* Top Selector & Tabs */}
      <section className="ll-glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="lab-sim-select" className="font-mono-telemetry text-xs text-cyan-300 uppercase">
            Simulation
          </label>
          <select
            id="lab-sim-select"
            value={selectedSimId}
            onChange={(e) => {
              setSelectedSimId(e.target.value);
              void runAnalysis(e.target.value, mcConfig, stressConfig);
            }}
            className="min-h-[42px] rounded-xl border border-indigo-400/35 bg-[#050a1c] px-3 text-sm font-semibold text-slate-100"
          >
            {simulations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Simulation Lab analytical tools"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              { id: "monte-carlo", label: "Monte Carlo", icon: Dices },
              { id: "sensitivity", label: "Sensitivity Analysis", icon: SlidersHorizontal },
              { id: "stress", label: "What-If Stress Testing", icon: Flame },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-purple-500 to-cyan-400 text-slate-950"
                    : "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                }`}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* TAB 1: MONTE CARLO SIMULATION */}
      {activeTab === "monte-carlo" && result && (
        <div className="space-y-6">
          <section className="ll-glass-cyan rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-50">
                  Explicit Stochastic Assumptions ({mcConfig.iterations.toLocaleString()} Trials / Scenario)
                </h2>
                <p className="text-xs text-slate-300">
                  Vary cost volatility, time slippage, opportunity variance, and shock probability to visualize real uncertainty bands.
                </p>
              </div>
              <button
                type="button"
                disabled={running}
                onClick={() => void runAnalysis(selectedSimId, mcConfig, stressConfig)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-400 px-4 text-xs font-semibold text-slate-950 hover:brightness-110 disabled:opacity-50"
              >
                <RefreshCw aria-hidden="true" className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
                Re-Run {mcConfig.iterations.toLocaleString()} Trials
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
              <div>
                <label htmlFor="mc-iter" className="flex justify-between text-slate-300">
                  <span>Trials</span>
                  <span className="font-mono-telemetry text-cyan-300">{mcConfig.iterations}</span>
                </label>
                <input
                  id="mc-iter"
                  type="range"
                  min={500}
                  max={5000}
                  step={500}
                  value={mcConfig.iterations}
                  onChange={(e) => setMcConfig({ ...mcConfig, iterations: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="mc-cost" className="flex justify-between text-slate-300">
                  <span>Cost Volatility</span>
                  <span className="font-mono-telemetry text-cyan-300">±{mcConfig.costVolatilityPct}%</span>
                </label>
                <input
                  id="mc-cost"
                  type="range"
                  min={5}
                  max={60}
                  value={mcConfig.costVolatilityPct}
                  onChange={(e) => setMcConfig({ ...mcConfig, costVolatilityPct: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="mc-hrs" className="flex justify-between text-slate-300">
                  <span>Time Slippage</span>
                  <span className="font-mono-telemetry text-cyan-300">±{mcConfig.hoursVolatilityPct}%</span>
                </label>
                <input
                  id="mc-hrs"
                  type="range"
                  min={5}
                  max={50}
                  value={mcConfig.hoursVolatilityPct}
                  onChange={(e) => setMcConfig({ ...mcConfig, hoursVolatilityPct: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="mc-shock" className="flex justify-between text-slate-300">
                  <span>Shock Probability</span>
                  <span className="font-mono-telemetry text-rose-300">{mcConfig.externalShockProbabilityPct}%</span>
                </label>
                <input
                  id="mc-shock"
                  type="range"
                  min={0}
                  max={50}
                  value={mcConfig.externalShockProbabilityPct}
                  onChange={(e) => setMcConfig({ ...mcConfig, externalShockProbabilityPct: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="mc-target" className="flex justify-between text-slate-300">
                  <span>Target Fit Bar</span>
                  <span className="font-mono-telemetry text-purple-300">{mcConfig.targetFitThreshold}/100</span>
                </label>
                <input
                  id="mc-target"
                  type="range"
                  min={45}
                  max={85}
                  value={mcConfig.targetFitThreshold}
                  onChange={(e) => setMcConfig({ ...mcConfig, targetFitThreshold: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
            </div>
          </section>

          {/* Outcome Distribution Chart */}
          <section className="ll-glass rounded-3xl p-6">
            <h3 className="text-base font-bold text-slate-50">
              Simulated Fit Score Probability Distribution (% of Trials per Score Band)
            </h3>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mcHistogramData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="bucket" stroke="#94a3b8" fontSize={11} />
                  <YAxis unit="%" stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#090f24",
                      border: "1px solid rgba(34,211,238,0.4)",
                      borderRadius: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {result.monteCarlo.map((mc, idx) => (
                    <Area
                      key={mc.scenarioId}
                      type="monotone"
                      name={`${mc.label}: ${mc.name}`}
                      dataKey={`s${idx}`}
                      stroke={COLORS[idx % COLORS.length]}
                      fill={COLORS[idx % COLORS.length]}
                      fillOpacity={0.18}
                      strokeWidth={2.2}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Percentile Band Cards */}
          <div className="grid gap-5 lg:grid-cols-3">
            {result.monteCarlo.map((mc, idx) => (
              <article key={mc.scenarioId} className="ll-glass rounded-3xl p-5 space-y-4">
                <div>
                  <span
                    className="font-mono-telemetry text-xs font-bold"
                    style={{ color: COLORS[idx % COLORS.length] }}
                  >
                    {mc.label} · {mc.iterations.toLocaleString()} Trials
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-50">{mc.name}</h3>
                </div>

                {/* Visual P10 - P50 - P90 Uncertainty Bar */}
                <div className="rounded-2xl border border-white/10 bg-[#050b1d] p-4 text-xs">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>P10 Downside: <strong className="text-rose-300">{mc.scorePercentiles.p10}</strong></span>
                    <span>P50 Median: <strong className="text-cyan-300">{mc.scorePercentiles.p50}</strong></span>
                    <span>P90 Upside: <strong className="text-emerald-300">{mc.scorePercentiles.p90}</strong></span>
                  </div>
                  <div className="relative mt-3 h-3 w-full rounded-full bg-slate-800">
                    <div
                      className="absolute top-0 h-3 rounded-full opacity-45"
                      style={{
                        left: `${mc.scorePercentiles.p10}%`,
                        width: `${Math.max(4, mc.scorePercentiles.p90 - mc.scorePercentiles.p10)}%`,
                        backgroundColor: COLORS[idx % COLORS.length],
                      }}
                    />
                    <div
                      className="absolute top-0 h-3 rounded-full"
                      style={{
                        left: `${mc.scorePercentiles.p25}%`,
                        width: `${Math.max(3, mc.scorePercentiles.p75 - mc.scorePercentiles.p25)}%`,
                        backgroundColor: COLORS[idx % COLORS.length],
                      }}
                    />
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <dt className="text-slate-400">Meets Fit ≥ {mcConfig.targetFitThreshold}</dt>
                    <dd className="mt-1 font-mono-telemetry text-lg font-bold text-cyan-200">
                      {mc.probabilityAboveThresholdPct}%
                    </dd>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <dt className="text-slate-400">Stays Within Budget</dt>
                    <dd className="mt-1 font-mono-telemetry text-lg font-bold text-emerald-300">
                      {mc.probabilityWithinBudgetPct}%
                    </dd>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <dt className="text-slate-400">Cost Range (P10–P90)</dt>
                    <dd className="mt-1 font-mono-telemetry text-xs font-semibold text-slate-100">
                      {formatCurrency(mc.costPercentiles.p10, mc.costPercentiles.currency)} –{" "}
                      {formatCurrency(mc.costPercentiles.p90, mc.costPercentiles.currency)}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <dt className="text-slate-400">Tail Risk (Score &lt; 45)</dt>
                    <dd className="mt-1 font-mono-telemetry text-lg font-bold text-rose-300">
                      {mc.downsideTailRiskPct}%
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: DECISION SENSITIVITY ANALYSIS */}
      {activeTab === "sensitivity" && result && (
        <div className="space-y-6">
          <section className="ll-glass-cyan rounded-3xl p-6">
            <p className="font-mono-telemetry text-xs text-cyan-300 uppercase">
              Headline Sensitivity Finding
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-50">
              {result.sensitivity.headlineInsight}
            </h2>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Tornado Impact Swing Chart */}
            <section className="ll-glass rounded-3xl p-6">
              <h3 className="text-base font-bold text-slate-50">
                Sensitivity Tornado — Which Variables Move Scores Most?
              </h3>
              <p className="text-xs text-slate-400">
                Maximum overall score swing (points) across each variable&apos;s tested range.
              </p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={result.sensitivity.tornadoSummary}
                    layout="vertical"
                    margin={{ top: 8, right: 18, left: 20, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      type="category"
                      dataKey="variable"
                      width={135}
                      stroke="#cbd5e1"
                      fontSize={11}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090f24",
                        border: "1px solid rgba(139,92,246,0.4)",
                        borderRadius: "12px",
                      }}
                    />
                    <Bar dataKey="maxSwing" name="Max Score Swing (pts)" fill="#8b5cf6" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Interactive Variable Crossover Chart */}
            <section className="ll-glass rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-50">
                  Scenario Crossover Curve
                </h3>
                <select
                  aria-label="Select sensitivity variable"
                  value={selectedSweepKey}
                  onChange={(e) => setSelectedSweepKey(e.target.value)}
                  className="min-h-[38px] rounded-xl border border-indigo-400/35 bg-[#050a1c] px-3 text-xs text-slate-100"
                >
                  {result.sensitivity.sweeps.map((sw) => (
                    <option key={sw.variableKey} value={sw.variableKey}>
                      {sw.variableLabel} {sw.tippingPoints.length > 0 ? "(Flips Winner!)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sweepChartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} />
                    <YAxis domain={[20, 100]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090f24",
                        border: "1px solid rgba(34,211,238,0.4)",
                        borderRadius: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    {activeSim?.scenarios.map((sc, idx) => (
                      <Line
                        key={sc.id}
                        type="monotone"
                        name={sc.label}
                        dataKey={`s${idx}`}
                        stroke={COLORS[idx % COLORS.length]}
                        strokeWidth={2.4}
                        dot={{ r: 3.5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Detected Tipping Points */}
          <section className="ll-glass rounded-3xl p-6 space-y-3">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-50">
              <Activity aria-hidden="true" className="h-5 w-5 text-cyan-300" />
              Detected Decision Tipping Points
            </h3>
            {result.sensitivity.sweeps.every((s) => s.tippingPoints.length === 0) ? (
              <p className="text-xs text-slate-300">
                No single-variable sweep flipped the #1 ranked scenario ({result.sensitivity.baselineWinnerLabel}), indicating high structural stability across budget, time, and weight changes.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {result.sensitivity.sweeps.flatMap((sw) =>
                  sw.tippingPoints.map((tp, idx) => (
                    <div
                      key={`${sw.variableKey}-${idx}`}
                      className="rounded-2xl border border-amber-400/30 bg-amber-950/20 p-4 text-xs"
                    >
                      <p className="font-mono-telemetry font-bold text-amber-300">
                        {sw.variableLabel} → Threshold: {tp.thresholdLabel}
                      </p>
                      <p className="mt-1 text-slate-200">{tp.explanation}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: WHAT-IF STRESS TESTING */}
      {activeTab === "stress" && result && (
        <div className="space-y-6">
          <section className="ll-glass rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-50">
                  Simulate Real-World Setbacks &amp; Shocks
                </h2>
                <p className="text-xs text-slate-400">
                  Apply sudden income drops, lost focus hours, emergency expenses, or 6-month delays to test which path survives.
                </p>
              </div>
              <button
                type="button"
                disabled={running}
                onClick={() => void runAnalysis(selectedSimId, mcConfig, stressConfig)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-500 px-4 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                <Flame aria-hidden="true" className="h-4 w-4" />
                Apply Stress Test
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {STRESS_TEST_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setStressConfig(preset.config);
                    void runAnalysis(selectedSimId, mcConfig, preset.config);
                  }}
                  className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/20"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
              <div>
                <label htmlFor="st-inc" className="flex justify-between text-slate-300">
                  <span>Income Drop</span>
                  <span className="font-mono-telemetry text-rose-300">−{stressConfig.incomeDropPct}%</span>
                </label>
                <input
                  id="st-inc"
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={stressConfig.incomeDropPct}
                  onChange={(e) => setStressConfig({ ...stressConfig, incomeDropPct: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="st-hrs" className="flex justify-between text-slate-300">
                  <span>Lost Study/Focus Time</span>
                  <span className="font-mono-telemetry text-rose-300">−{stressConfig.lostWeeklyHoursPct}%</span>
                </label>
                <input
                  id="st-hrs"
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={stressConfig.lostWeeklyHoursPct}
                  onChange={(e) => setStressConfig({ ...stressConfig, lostWeeklyHoursPct: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="st-exp" className="flex justify-between text-slate-300">
                  <span>Unexpected Expense</span>
                  <span className="font-mono-telemetry text-rose-300">${stressConfig.unexpectedExpense.toLocaleString()}</span>
                </label>
                <input
                  id="st-exp"
                  type="range"
                  min={0}
                  max={15000}
                  step={500}
                  value={stressConfig.unexpectedExpense}
                  onChange={(e) => setStressConfig({ ...stressConfig, unexpectedExpense: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label htmlFor="st-del" className="flex justify-between text-slate-300">
                  <span>Hiring/Exam Delay</span>
                  <span className="font-mono-telemetry text-amber-300">+{stressConfig.delayMonths} mo</span>
                </label>
                <input
                  id="st-del"
                  type="range"
                  min={0}
                  max={12}
                  value={stressConfig.delayMonths}
                  onChange={(e) => setStressConfig({ ...stressConfig, delayMonths: Number(e.target.value) })}
                  className="mt-1.5 w-full"
                />
              </div>
              <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={stressConfig.burnoutShock}
                  onChange={(e) => setStressConfig({ ...stressConfig, burnoutShock: e.target.checked })}
                  className="h-4 w-4"
                />
                <span>Include Burnout Dip</span>
              </label>
            </div>
          </section>

          {/* Baseline vs Stressed Chart */}
          <section className="ll-glass rounded-3xl p-6">
            <h3 className="text-base font-bold text-slate-50">
              Baseline vs. Stressed Resilience Comparison
            </h3>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stressBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#090f24",
                      border: "1px solid rgba(244,63,94,0.4)",
                      borderRadius: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Baseline" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Stressed" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Scenario Stress Outcomes */}
          <div className="grid gap-5 lg:grid-cols-3">
            {result.stressTest.map((st) => {
              const tierStyle =
                st.resilienceTier === "antifragile" || st.resilienceTier === "resilient"
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  : st.resilienceTier === "strained"
                    ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                    : "border-rose-400/40 bg-rose-500/20 text-rose-200";
              return (
                <article key={st.scenarioId} className="ll-glass rounded-3xl p-5 space-y-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-telemetry text-cyan-300">{st.label}</span>
                      <h3 className="mt-0.5 text-base font-bold text-slate-50">{st.name}</h3>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${tierStyle}`}>
                      {st.resilienceTier}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#050b1d] p-3 text-center">
                    <div>
                      <p className="text-[10px] text-slate-400">Stressed Fit</p>
                      <p className="font-mono-telemetry text-base font-bold text-slate-100">
                        {st.stressedFit}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Impact</p>
                      <p className="font-mono-telemetry text-base font-bold text-rose-300">
                        {st.fitDelta >= 0 ? `+${st.fitDelta}` : st.fitDelta}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Runway Left</p>
                      <p className="font-mono-telemetry text-base font-bold text-amber-200">
                        {st.runwayMonthsAfterShock}m
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="inline-flex items-center gap-1 font-semibold text-rose-300">
                      <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
                      Breaking Points Detected
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                      {st.breakingPoints.map((bp, i) => (
                        <li key={i}>{bp}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-3">
                    <p className="inline-flex items-center gap-1 font-semibold text-cyan-300">
                      <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                      Contingency Playbook
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-200">
                      {st.contingencyPlaybook.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LabPage() {
  return (
    <AppShell
      title="Simulation Lab"
      subtitle="Run thousands of Monte Carlo trials, uncover Decision Sensitivity tipping points, and stress-test against real-world setbacks."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />}>
        <SimulationLabContent />
      </Suspense>
    </AppShell>
  );
}
