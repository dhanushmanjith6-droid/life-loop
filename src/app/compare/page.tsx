"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calculator, Check, Info, Sparkles } from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { formatCurrency } from "@/lib/utils";
import type { Scenario, ScoreDimensionKey, Simulation } from "@/types/lifeloop";

const SERIES_COLORS = ["#22d3ee", "#a855f7", "#10b981", "#f59e0b"];

const DIMENSION_ORDER: Array<{ key: ScoreDimensionKey; short: string }> = [
  { key: "estimatedExpenses", short: "Expenses" },
  { key: "timeInvestment", short: "Time" },
  { key: "requiredSkills", short: "Skills" },
  { key: "risks", short: "Risk Safety" },
  { key: "potentialOpportunities", short: "Opportunity" },
  { key: "personalAlignment", short: "Alignment" },
];

function CompareContent() {
  const searchParams = useSearchParams();
  const simIdParam = searchParams.get("simId");

  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [focusedFormulaScenarioId, setFocusedFormulaScenarioId] = useState<
    string | null
  >(null);

  useEffect(() => {
    fetch("/api/simulations")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.simulations as Simulation[]) ?? [];
        setSimulations(list);
        const targetSim =
          list.find((s) => s.id === simIdParam) ?? list[0] ?? null;
        if (targetSim) {
          const initial = targetSim.scenarios.slice(0, 4).map((sc) => sc.id);
          setSelectedIds(initial);
          setFocusedFormulaScenarioId(initial[0] ?? null);
        }
      })
      .finally(() => setLoading(false));
  }, [simIdParam]);

  const allScenarios = useMemo(() => {
    const out: Array<{ scenario: Scenario; simTitle: string }> = [];
    for (const sim of simulations) {
      for (const sc of sim.scenarios) {
        out.push({ scenario: sc, simTitle: sim.title });
      }
    }
    return out;
  }, [simulations]);

  const selectedScenarios = useMemo(
    () =>
      selectedIds
        .map((id) => allScenarios.find((item) => item.scenario.id === id))
        .filter((v): v is { scenario: Scenario; simTitle: string } => Boolean(v)),
    [selectedIds, allScenarios]
  );

  function toggleScenario(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }

  const radarData = useMemo(() => {
    return DIMENSION_ORDER.map((dim) => {
      const row: Record<string, string | number> = { dimension: dim.short };
      selectedScenarios.forEach(({ scenario }, idx) => {
        row[`s${idx}`] = scenario.scores.dimensions[dim.key]?.score ?? 0;
      });
      return row;
    });
  }, [selectedScenarios]);

  const focusedScenario =
    selectedScenarios.find((s) => s.scenario.id === focusedFormulaScenarioId)
      ?.scenario ?? selectedScenarios[0]?.scenario ?? null;

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />;
  }

  if (allScenarios.length === 0) {
    return (
      <div className="ll-glass rounded-3xl p-10 text-center">
        <Sparkles aria-hidden="true" className="mx-auto h-8 w-8 text-cyan-300" />
        <h2 className="mt-3 text-xl font-bold text-slate-50">
          No scenarios to compare yet
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Run your first What-If simulation to generate 3 parallel trajectories
          and unlock interactive multi-scenario comparison charts.
        </p>
        <Link
          href="/simulator"
          className="mt-5 inline-flex rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950"
        >
          Go to What-If Simulator
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DisclaimerBanner compact />

      {/* Scenario Picker (Up to 4) */}
      <section className="ll-glass rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-50">
              Select up to 4 Scenarios to Compare ({selectedScenarios.length}/4)
            </h2>
            <p className="text-xs text-slate-400">
              Compare paths from the same simulation or mix scenarios across
              different life crossroads.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {allScenarios.map(({ scenario, simTitle }) => {
            const idx = selectedIds.indexOf(scenario.id);
            const active = idx >= 0;
            return (
              <button
                key={scenario.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleScenario(scenario.id)}
                className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-cyan-400/60 bg-cyan-500/15"
                    : "border-white/10 bg-white/[0.02] hover:border-indigo-400/40"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-mono-telemetry text-[11px] text-cyan-300">
                    {scenario.label} · Fit {scenario.scores.overallFitScore}/100
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-slate-100">
                    {scenario.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {simTitle}
                  </p>
                </div>
                <span
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/20 text-xs font-bold"
                  style={
                    active
                      ? { backgroundColor: SERIES_COLORS[idx], color: "#040714" }
                      : undefined
                  }
                >
                  {active ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : "+"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {selectedScenarios.length > 0 && (
        <>
          {/* Radar + Grouped Bar Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="ll-glass rounded-3xl p-6">
              <h2 className="text-base font-bold text-slate-50">
                6-Dimension Life Balance Radar
              </h2>
              <p className="text-xs text-slate-400">
                Higher scores indicate better affordability, schedule sustainability, skill readiness, safety, opportunity, and Life Twin alignment.
              </p>
              <div className="mt-4 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#233056" />
                    <PolarAngleAxis
                      dataKey="dimension"
                      tick={{ fill: "#cbd5e1", fontSize: 12 }}
                    />
                    <PolarRadiusAxis
                      angle={30}
                      domain={[0, 100]}
                      tick={{ fill: "#64748b", fontSize: 10 }}
                    />
                    {selectedScenarios.map(({ scenario }, idx) => (
                      <Radar
                        key={scenario.id}
                        name={`${scenario.label}: ${scenario.name}`}
                        dataKey={`s${idx}`}
                        stroke={SERIES_COLORS[idx]}
                        fill={SERIES_COLORS[idx]}
                        fillOpacity={0.18}
                        strokeWidth={2.2}
                      />
                    ))}
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090f24",
                        border: "1px solid rgba(139,92,246,0.4)",
                        borderRadius: "12px",
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="ll-glass rounded-3xl p-6">
              <h2 className="text-base font-bold text-slate-50">
                Dimension-by-Dimension Score Comparison
              </h2>
              <p className="text-xs text-slate-400">
                Direct side-by-side comparison across all 6 transparent scoring axes (0–100).
              </p>
              <div className="mt-4 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={radarData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="dimension" stroke="#94a3b8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090f24",
                        border: "1px solid rgba(34,211,238,0.4)",
                        borderRadius: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    {selectedScenarios.map(({ scenario }, idx) => (
                      <Bar
                        key={scenario.id}
                        name={scenario.label}
                        dataKey={`s${idx}`}
                        fill={SERIES_COLORS[idx]}
                        radius={[6, 6, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Accessible Structured Comparison Table */}
          <section className="ll-glass overflow-x-auto rounded-3xl p-6">
            <h2 className="text-base font-bold text-slate-50">
              Side-by-Side Scenario Matrix
            </h2>
            <table className="mt-4 w-full min-w-[680px] border-collapse text-left text-xs">
              <caption className="visually-hidden">
                Comparison of selected life simulation scenarios across overall fit, costs, time, skills, risks, opportunities, and personal alignment.
              </caption>
              <thead>
                <tr className="border-b border-white/15 text-slate-400">
                  <th scope="col" className="py-3 pr-4 font-semibold">
                    Metric
                  </th>
                  {selectedScenarios.map(({ scenario }, idx) => (
                    <th key={scenario.id} scope="col" className="px-3 py-3 font-semibold text-slate-100">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: SERIES_COLORS[idx] }}
                      />
                      {scenario.label}: {scenario.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-200">
                <tr>
                  <th scope="row" className="py-3 pr-4 font-semibold text-cyan-300">
                    Overall Life Twin Fit
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3 font-mono-telemetry text-base font-bold">
                      {scenario.scores.overallFitScore}/100
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-medium text-slate-300">
                    Estimated Expenses
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3">
                      <span className="font-mono-telemetry font-semibold">
                        {formatCurrency(
                          scenario.estimatedCosts.totalEstimated,
                          scenario.estimatedCosts.currency
                        )}
                      </span>{" "}
                      <span className="text-slate-400">
                        (Score {scenario.scores.dimensions.estimatedExpenses.score})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-medium text-slate-300">
                    Time Investment
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3">
                      <span className="font-mono-telemetry font-semibold">
                        {scenario.timeRequirements.weeklyHours} hrs/wk
                      </span>{" "}
                      <span className="text-slate-400">
                        (Score {scenario.scores.dimensions.timeInvestment.score})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-medium text-slate-300">
                    Required Skills
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3">
                      <p className="font-mono-telemetry font-semibold text-purple-200">
                        Score {scenario.scores.dimensions.requiredSkills.score}/100
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {scenario.requiredSkills.slice(0, 4).join(", ")}
                      </p>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-medium text-slate-300">
                    Risk Resilience
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3">
                      <span className="font-mono-telemetry font-semibold">
                        {scenario.scores.dimensions.risks.score}/100
                      </span>{" "}
                      <span className="text-slate-400">
                        ({scenario.scores.dimensions.risks.summaryMetric})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-medium text-slate-300">
                    Potential Opportunities
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3">
                      <span className="font-mono-telemetry font-semibold">
                        {scenario.scores.dimensions.potentialOpportunities.score}/100
                      </span>{" "}
                      <span className="text-slate-400">
                        ({scenario.scores.dimensions.potentialOpportunities.summaryMetric})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-medium text-slate-300">
                    Personal Alignment
                  </th>
                  {selectedScenarios.map(({ scenario }) => (
                    <td key={scenario.id} className="px-3 py-3 font-mono-telemetry font-semibold text-cyan-200">
                      {scenario.scores.dimensions.personalAlignment.score}/100
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </section>

          {/* Transparent Score Calculation Explainer */}
          {focusedScenario && (
            <section className="ll-glass-cyan rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Calculator aria-hidden="true" className="h-5 w-5 text-cyan-300" />
                  <div>
                    <h2 className="text-base font-bold text-slate-50">
                      How Every Score Is Calculated (Transparent Formula Audit)
                    </h2>
                    <p className="text-xs text-slate-300">
                      Zero black-box ratings — inspect exact formulas, inputs, and
                      your Life Twin weights.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedScenarios.map(({ scenario }) => (
                    <button
                      key={scenario.id}
                      type="button"
                      onClick={() => setFocusedFormulaScenarioId(scenario.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        focusedScenario.id === scenario.id
                          ? "bg-cyan-400 text-slate-950"
                          : "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      Inspect {scenario.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-cyan-400/25 bg-[#050b1d] p-4 text-xs text-slate-200">
                <p className="flex items-start gap-2">
                  <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                  <span>{focusedScenario.scores.methodologySummary}</span>
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {DIMENSION_ORDER.map(({ key }) => {
                  const detail = focusedScenario.scores.dimensions[key];
                  return (
                    <div
                      key={key}
                      className="rounded-2xl border border-indigo-400/25 bg-[#070d22] p-4 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-slate-100">
                          {detail.label}
                        </h3>
                        <span className="rounded-lg bg-purple-500/20 px-2 py-0.5 font-mono-telemetry font-bold text-cyan-200">
                          {detail.score}/100
                        </span>
                      </div>
                      <p className="mt-2 rounded-lg bg-slate-950/80 p-2 font-mono-telemetry text-[11px] text-purple-200">
                        {detail.formula}
                      </p>
                      <p className="mt-2 leading-relaxed text-slate-300">
                        {detail.explanation}
                      </p>
                      <ul className="mt-3 space-y-1 border-t border-white/10 pt-2">
                        {detail.factors.map((f, i) => (
                          <li key={i} className="flex justify-between gap-2 text-[11px]">
                            <span className="text-slate-400">{f.name}</span>
                            <span className="font-mono-telemetry text-slate-200">
                              {f.value} ({f.impact})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <AppShell
      title="Scenario Comparison"
      subtitle="Compare up to 4 future scenarios across costs, time, skills, risks, opportunities, and transparent formulas."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />}>
        <CompareContent />
      </Suspense>
    </AppShell>
  );
}
