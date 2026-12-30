"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Clock,
  FlaskConical,
  GitCompare,
  GitFork,
  History,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import {
  DEFAULT_SIMULATION_VARIABLES,
  WHAT_IF_PRESETS,
} from "@/lib/db/defaults";
import { formatCurrency, formatShortDate } from "@/lib/utils";
import type { Simulation, SimulationVariables } from "@/types/lifeloop";

function SimulatorContent() {
  const searchParams = useSearchParams();
  const initialPrompt = searchParams.get("prompt");

  const [question, setQuestion] = useState(
    initialPrompt || WHAT_IF_PRESETS[0].question
  );
  const [category, setCategory] = useState<string>("career");
  const [variables, setVariables] = useState<SimulationVariables>({
    ...DEFAULT_SIMULATION_VARIABLES,
    ...WHAT_IF_PRESETS[0].suggestedVariables,
  });
  const [forceDevMode, setForceDevMode] = useState(false);

  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [activeSimulation, setActiveSimulation] = useState<Simulation | null>(
    null
  );
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/simulations")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.simulations as Simulation[]) ?? [];
        setSimulations(list);
        if (list.length > 0 && !initialPrompt) {
          setActiveSimulation(list[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [initialPrompt]);

  async function runSimulation(e?: FormEvent) {
    if (e) e.preventDefault();
    setError(null);
    setRunning(true);
    try {
      const res = await fetch("/api/simulations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          category,
          variables,
          forceDevMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not run simulation.");
        return;
      }
      const created = json.simulation as Simulation;
      setActiveSimulation(created);
      setSimulations((prev) => [created, ...prev]);
    } catch {
      setError("Network error while simulating scenarios.");
    } finally {
      setRunning(false);
    }
  }

  async function handleDeleteSimulation(id: string) {
    const res = await fetch(`/api/simulations/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSimulations((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (activeSimulation?.id === id) {
          setActiveSimulation(next[0] ?? null);
        }
        return next;
      });
    }
  }

  return (
    <div className="space-y-6">
      <DisclaimerBanner
        aiMode={activeSimulation?.aiMode}
        aiModel={activeSimulation?.aiModel}
      />

      {/* Preset Library */}
      <section className="ll-glass rounded-3xl p-5">
        <p className="font-mono-telemetry text-xs tracking-wider text-cyan-300 uppercase">
          Explore Common Life Crossroads
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {WHAT_IF_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setQuestion(preset.question);
                setCategory(preset.category);
                setVariables({
                  ...DEFAULT_SIMULATION_VARIABLES,
                  ...preset.suggestedVariables,
                });
              }}
              className="rounded-xl border border-indigo-400/25 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-100"
            >
              {preset.title}
            </button>
          ))}
        </div>
      </section>

      {/* Main Prompt + Variable Controls */}
      <form
        onSubmit={runSimulation}
        className="ll-glass-cyan rounded-3xl p-6 space-y-5"
      >
        <div className="grid gap-4 lg:grid-cols-4">
          <div className="lg:col-span-3">
            <label
              htmlFor="what-if-question"
              className="mb-1.5 block text-sm font-semibold text-slate-100"
            >
              Ask a What-If Life Question
            </label>
            <textarea
              id="what-if-question"
              rows={3}
              required
              minLength={10}
              maxLength={800}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What happens if I learn programming for 6 months instead of preparing for government exams?"
              className="w-full rounded-2xl border border-cyan-400/30 bg-[#050a1c] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-300"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="sim-category"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Decision Domain
              </label>
              <select
                id="sim-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#050a1c] px-3 text-sm text-slate-100"
              >
                <option value="career">Career &amp; Exams</option>
                <option value="skills">Skill Acquisition</option>
                <option value="relocation">Move to Another City</option>
                <option value="business">Start a Business</option>
                <option value="finance">Savings &amp; Finance</option>
                <option value="education">Study Abroad / Degree</option>
                <option value="freelancing">Start Freelancing</option>
                <option value="custom">Custom Life Decision</option>
              </select>
            </div>

            <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={forceDevMode}
                onChange={(e) => setForceDevMode(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Run in Instant Dev Mode</span>
            </label>
          </div>
        </div>

        {/* Adjustable Simulation Variables */}
        <div className="rounded-2xl border border-indigo-400/20 bg-[#060c1f]/80 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-purple-200">
            <Sliders aria-hidden="true" className="h-4 w-4 text-cyan-300" />
            Adjustable Variables — Change Anytime &amp; Rerun Simulation
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="var-horizon" className="flex justify-between text-xs text-slate-300">
                <span>Time Horizon</span>
                <span className="font-mono-telemetry text-cyan-300">
                  {variables.horizonMonths} months
                </span>
              </label>
              <input
                id="var-horizon"
                type="range"
                min={3}
                max={60}
                step={3}
                value={variables.horizonMonths}
                onChange={(e) =>
                  setVariables({ ...variables, horizonMonths: Number(e.target.value) })
                }
                className="mt-1.5 w-full"
              />
            </div>

            <div>
              <label htmlFor="var-hours" className="flex justify-between text-xs text-slate-300">
                <span>Weekly Time Commitment</span>
                <span className="font-mono-telemetry text-cyan-300">
                  {variables.weeklyHours} hrs/wk
                </span>
              </label>
              <input
                id="var-hours"
                type="range"
                min={3}
                max={45}
                value={variables.weeklyHours}
                onChange={(e) =>
                  setVariables({ ...variables, weeklyHours: Number(e.target.value) })
                }
                className="mt-1.5 w-full"
              />
            </div>

            <div>
              <label htmlFor="var-budget" className="flex justify-between text-xs text-slate-300">
                <span>Allocated Budget</span>
                <span className="font-mono-telemetry text-cyan-300">
                  ${variables.budgetAmount.toLocaleString()}
                </span>
              </label>
              <input
                id="var-budget"
                type="range"
                min={0}
                max={30000}
                step={250}
                value={variables.budgetAmount}
                onChange={(e) =>
                  setVariables({ ...variables, budgetAmount: Number(e.target.value) })
                }
                className="mt-1.5 w-full"
              />
            </div>

            <div>
              <label htmlFor="var-safety" className="flex justify-between text-xs text-slate-300">
                <span>Financial Safety Net</span>
                <span className="font-mono-telemetry text-cyan-300">
                  {variables.safetyNetMonths} months
                </span>
              </label>
              <input
                id="var-safety"
                type="range"
                min={0}
                max={18}
                value={variables.safetyNetMonths}
                onChange={(e) =>
                  setVariables({ ...variables, safetyNetMonths: Number(e.target.value) })
                }
                className="mt-1.5 w-full"
              />
            </div>

            <div>
              <label htmlFor="var-risk" className="mb-1 block text-xs text-slate-300">
                Risk Appetite
              </label>
              <select
                id="var-risk"
                value={variables.riskAppetite}
                onChange={(e) =>
                  setVariables({
                    ...variables,
                    riskAppetite: e.target.value as SimulationVariables["riskAppetite"],
                  })
                }
                className="min-h-[40px] w-full rounded-xl border border-indigo-400/25 bg-[#050a1c] px-3 text-xs text-slate-100"
              >
                <option value="conservative">Conservative</option>
                <option value="moderate">Moderate</option>
                <option value="bold">Bold</option>
              </select>
            </div>

            <div>
              <label htmlFor="var-intensity" className="mb-1 block text-xs text-slate-300">
                Execution Intensity
              </label>
              <select
                id="var-intensity"
                value={variables.intensity}
                onChange={(e) =>
                  setVariables({
                    ...variables,
                    intensity: e.target.value as SimulationVariables["intensity"],
                  })
                }
                className="min-h-[40px] w-full rounded-xl border border-indigo-400/25 bg-[#050a1c] px-3 text-xs text-slate-100"
              >
                <option value="steady">Steady (Lower Burnout)</option>
                <option value="balanced">Balanced</option>
                <option value="intensive">Intensive Sprint</option>
              </select>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Personalizes using your encrypted Life Twin profile &amp; priority weights.
          </p>
          <button
            type="submit"
            disabled={running}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 px-6 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.35)] transition hover:brightness-110 disabled:opacity-50"
          >
            {running ? (
              <>
                <RefreshCw aria-hidden="true" className="h-4 w-4 animate-spin" />
                Simulating Parallel Futures...
              </>
            ) : (
              <>
                <Sparkles aria-hidden="true" className="h-4 w-4" />
                {activeSimulation ? "Rerun Simulation" : "Simulate Possible Futures"}
              </>
            )}
          </button>
        </div>
      </form>

      {/* Active Simulation Output */}
      {activeSimulation && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono-telemetry text-xs text-purple-300 uppercase">
                Generated Scenarios · {formatShortDate(activeSimulation.createdAt)}
              </p>
              <h2 className="text-xl font-bold text-slate-50">
                {activeSimulation.title}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/compare?simId=${activeSimulation.id}`}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/20 px-4 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-500/30"
              >
                <GitCompare aria-hidden="true" className="h-4 w-4" />
                Compare All Scenarios
              </Link>
              <Link
                href={`/timeline?simId=${activeSimulation.id}`}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
              >
                <GitFork aria-hidden="true" className="h-4 w-4" />
                Visual Future Timeline
              </Link>
              <Link
                href={`/future-map?simId=${activeSimulation.id}`}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-4 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30"
              >
                Interactive Future Map
              </Link>
              <Link
                href={`/lab?simId=${activeSimulation.id}`}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
              >
                Monte Carlo &amp; Stress Lab
              </Link>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            {activeSimulation.scenarios.map((sc, idx) => (
              <motion.article
                key={sc.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
                className="ll-glass flex flex-col rounded-3xl p-5"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <span className="font-mono-telemetry text-xs font-semibold text-cyan-300">
                      {sc.label}
                    </span>
                    <h3 className="mt-1 text-lg font-bold text-slate-50">
                      {sc.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">{sc.tagline}</p>
                  </div>
                  <div className="shrink-0 rounded-2xl border border-purple-400/35 bg-purple-500/15 px-3 py-1.5 text-center">
                    <p className="font-mono-telemetry text-lg font-bold text-purple-100">
                      {sc.scores.overallFitScore}
                    </p>
                    <p className="text-[10px] text-purple-300 uppercase">Fit</p>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {sc.summary}
                </p>

                {/* Key Metrics Strip */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-white/10 bg-[#060c1f] p-3">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Wallet aria-hidden="true" className="h-3.5 w-3.5 text-emerald-300" />
                      Est. Total Cost
                    </span>
                    <p className="mt-1 font-mono-telemetry font-bold text-slate-100">
                      {formatCurrency(
                        sc.estimatedCosts.totalEstimated,
                        sc.estimatedCosts.currency
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#060c1f] p-3">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock aria-hidden="true" className="h-3.5 w-3.5 text-cyan-300" />
                      Time Required
                    </span>
                    <p className="mt-1 font-mono-telemetry font-bold text-slate-100">
                      {sc.timeRequirements.weeklyHours} hrs/wk
                    </p>
                  </div>
                </div>

                {/* Horizons */}
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-cyan-300">
                      Short-Term Outcomes (0–3m)
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                      {sc.shortTermOutcomes.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-purple-300">
                      Medium-Term Possibilities (3–12m)
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                      {sc.mediumTermPossibilities.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-sky-300">
                      Long-Term Possibilities (1–5y)
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                      {sc.longTermPossibilities.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Cost Breakdown */}
                <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs">
                  <p className="font-semibold text-emerald-300">Cost Breakdown</p>
                  <ul className="mt-1.5 space-y-1 text-slate-300">
                    {sc.estimatedCosts.breakdown.map((b, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span>{b.item}</span>
                        <span className="font-mono-telemetry text-slate-200">
                          {b.estimatedRange}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Potential Benefits */}
                <div className="mt-4 text-xs">
                  <p className="font-semibold text-emerald-300">Potential Benefits</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                    {sc.potentialBenefits.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>

                {/* Possible Risks */}
                <div className="mt-4 space-y-1.5 text-xs">
                  <p className="inline-flex items-center gap-1 font-semibold text-rose-300">
                    <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
                    Possible Risks &amp; Mitigations
                  </p>
                  {sc.possibleRisks.map((r, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-rose-400/20 bg-rose-950/20 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-rose-200">{r.title}</span>
                        <span className="rounded bg-rose-500/25 px-1.5 py-0.5 font-mono-telemetry text-[10px] text-rose-200 uppercase">
                          {r.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">
                        Mitigation: {r.mitigation}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Assumptions & Uncertainties */}
                <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-950/15 p-3 text-xs">
                  <p className="inline-flex items-center gap-1 font-semibold text-amber-300">
                    <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                    Important Assumptions &amp; Uncertainties
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                    {sc.importantAssumptions.map((a, i) => (
                      <li key={`a-${i}`}>{a}</li>
                    ))}
                    {sc.uncertainties.map((u, i) => (
                      <li key={`u-${i}`} className="text-amber-100/90">
                        Uncertainty: {u}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Footer */}
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <Link
                    href={`/experiments?scenarioId=${sc.id}&title=${encodeURIComponent(`30-Day Test: ${sc.name}`)}&hours=${sc.timeRequirements.weeklyHours}`}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/30"
                  >
                    <FlaskConical aria-hidden="true" className="h-3.5 w-3.5" />
                    Test as Experiment
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        </section>
      )}

      {/* Saved Simulation History */}
      <section className="ll-glass rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <History aria-hidden="true" className="h-4 w-4 text-purple-300" />
          <h2 className="text-base font-bold text-slate-50">
            Saved Simulation History ({simulations.length})
          </h2>
        </div>

        {loadingHistory ? (
          <div className="mt-3 h-20 animate-pulse rounded-xl bg-slate-800/40" />
        ) : simulations.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            Your saved simulations will appear privately here so you can compare
            scenarios and inspect timelines anytime.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {simulations.map((sim) => {
              const selected = activeSimulation?.id === sim.id;
              return (
                <div
                  key={sim.id}
                  className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 transition ${
                    selected
                      ? "border-cyan-400/50 bg-cyan-500/10"
                      : "border-white/10 bg-white/[0.02] hover:border-indigo-400/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSimulation(sim);
                      setQuestion(sim.question);
                      setCategory(sim.category);
                      setVariables(sim.variables);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-semibold text-slate-100">
                      {sim.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatShortDate(sim.createdAt)} · {sim.variables.weeklyHours}h/wk ·{" "}
                      {sim.aiMode === "live" ? "Live AI" : "Dev Mode"}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete simulation ${sim.title}`}
                    onClick={() => handleDeleteSimulation(sim.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function SimulatorPage() {
  return (
    <AppShell
      title="What-If Simulator"
      subtitle="Model multiple future scenarios, adjust real-world constraints, and inspect trade-offs without guesswork."
    >
      <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-slate-800/40" />}>
        <SimulatorContent />
      </Suspense>
    </AppShell>
  );
}
