"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CalendarPlus,
  Compass,
  Flag,
  GitBranch,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { formatCurrency } from "@/lib/utils";
import type {
  Scenario,
  Simulation,
  TimelineMilestone,
} from "@/types/lifeloop";

const LANE_COLORS = ["#22d3ee", "#a855f7", "#10b981", "#f59e0b"];

interface SelectedNodeInfo {
  type: "root" | "scenario" | "milestone";
  scenario?: Scenario;
  milestone?: TimelineMilestone;
  laneColor?: string;
}

function FutureMapContent() {
  const searchParams = useSearchParams();
  const simIdParam = searchParams.get("simId");

  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [selectedSimId, setSelectedSimId] = useState<string>("");
  const [zoom, setZoom] = useState(1);
  const [selectedNode, setSelectedNode] = useState<SelectedNodeInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [calendarToast, setCalendarToast] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/simulations")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.simulations as Simulation[]) ?? [];
        setSimulations(list);
        const sim = list.find((s) => s.id === simIdParam) ?? list[0];
        if (sim) {
          setSelectedSimId(sim.id);
          if (sim.scenarios[0]) {
            setSelectedNode({
              type: "scenario",
              scenario: sim.scenarios[0],
              laneColor: LANE_COLORS[0],
            });
          }
        }
      })
      .finally(() => setLoading(false));
  }, [simIdParam]);

  const activeSim = useMemo(
    () => simulations.find((s) => s.id === selectedSimId) ?? simulations[0] ?? null,
    [simulations, selectedSimId]
  );

  async function scheduleMilestoneToCalendar(sc: Scenario, ms: TimelineMilestone) {
    setCalendarToast(null);
    const offsetDaysMap: Record<string, number> = {
      current: 1,
      "30d": 30,
      "90d": 90,
      "6m": 180,
      "1y": 365,
      "5y": 365,
    };
    const dt = new Date();
    dt.setDate(dt.getDate() + (offsetDaysMap[ms.horizon] ?? 14));
    dt.setHours(18, 0, 0, 0);

    const res = await fetch("/api/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceType: "timeline",
        sourceId: sc.id,
        title: `${sc.label} (${ms.label}): ${ms.headline}`,
        description: `Milestone: ${ms.milestone}. Actions: ${ms.actions.join("; ")}`,
        startIso: dt.toISOString(),
        durationMinutes: 60,
        recurrenceRule: "",
      }),
    });
    if (res.ok) {
      setCalendarToast(`Scheduled "${ms.headline}" to your LIFELOOP Calendar.`);
    }
  }

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />;
  }

  if (!activeSim) {
    return (
      <div className="ll-glass rounded-3xl p-10 text-center">
        <Compass aria-hidden="true" className="mx-auto h-9 w-9 text-cyan-300" />
        <h2 className="mt-3 text-xl font-bold text-slate-50">
          Generate a Simulation to Unlock Your Future Map
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Your branching decision tree visualizes every scenario path and
          clickable milestone from today through year 5.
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

  // Graph Geometry
  const laneCount = activeSim.scenarios.length;
  const laneSpacing = 175;
  const svgHeight = Math.max(440, laneCount * laneSpacing + 90);
  const svgWidth = 1140;
  const rootX = 88;
  const rootY = svgHeight / 2;
  const scenarioX = 275;
  const horizonXs = [430, 565, 700, 835, 970, 1085];

  return (
    <div className="space-y-6">
      <DisclaimerBanner
        aiMode={activeSim.aiMode}
        aiModel={activeSim.aiModel}
        compact
      />

      {/* Toolbar */}
      <section className="ll-glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="map-sim-select" className="text-xs font-semibold text-cyan-300 uppercase">
            Active Decision Tree
          </label>
          <select
            id="map-sim-select"
            value={activeSim.id}
            onChange={(e) => {
              const next = simulations.find((s) => s.id === e.target.value);
              setSelectedSimId(e.target.value);
              if (next?.scenarios[0]) {
                setSelectedNode({
                  type: "scenario",
                  scenario: next.scenarios[0],
                  laneColor: LANE_COLORS[0],
                });
              }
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Zoom out map"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            <ZoomOut aria-hidden="true" className="h-4 w-4" />
          </button>
          <span className="font-mono-telemetry w-12 text-center text-xs text-cyan-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in map"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            <ZoomIn aria-hidden="true" className="h-4 w-4" />
          </button>
          <Link
            href={`/lab?simId=${activeSim.id}`}
            className="ml-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-purple-500/25 border border-purple-400/40 px-3.5 text-xs font-semibold text-purple-100 hover:bg-purple-500/35"
          >
            Run Monte Carlo &amp; Stress Test
          </Link>
        </div>
      </section>

      {calendarToast && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200"
        >
          {calendarToast}
        </div>
      )}

      {/* Interactive Branching SVG Graph */}
      <section className="ll-glass overflow-x-auto rounded-3xl p-4 sm:p-6">
        <p className="mb-3 text-xs text-slate-400">
          Click any branching scenario or horizon milestone node below to inspect
          actions, costs, risks, or fork a deeper simulation.
        </p>

        <div
          style={{
            width: `${Math.round(svgWidth * zoom)}px`,
            minWidth: "100%",
          }}
        >
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label={`Interactive branching future map for ${activeSim.title}`}
          >
            <defs>
              <filter id="node-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Horizon Column Guides */}
            {["Now", "30 Days", "90 Days", "6 Months", "1 Year", "5 Years"].map(
              (lbl, idx) => (
                <g key={lbl}>
                  <line
                    x1={horizonXs[idx]}
                    y1={36}
                    x2={horizonXs[idx]}
                    y2={svgHeight - 20}
                    stroke="rgba(148,163,184,0.12)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={horizonXs[idx]}
                    y={24}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    {lbl}
                  </text>
                </g>
              )
            )}

            {/* Curves & Nodes for Each Scenario Lane */}
            {activeSim.scenarios.map((sc, sIdx) => {
              const laneY = 95 + sIdx * laneSpacing;
              const color = LANE_COLORS[sIdx % LANE_COLORS.length];
              const isScenarioSelected =
                selectedNode?.type === "scenario" &&
                selectedNode.scenario?.id === sc.id;

              return (
                <g key={sc.id}>
                  {/* Root -> Scenario Bezier Branch */}
                  <path
                    d={`M ${rootX + 36} ${rootY} C ${rootX + 115} ${rootY}, ${scenarioX - 95} ${laneY}, ${scenarioX - 75} ${laneY}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={isScenarioSelected ? 3.5 : 2.2}
                    strokeOpacity={0.75}
                  />

                  {/* Scenario -> Timeline Spine */}
                  <line
                    x1={scenarioX + 75}
                    y1={laneY}
                    x2={horizonXs[horizonXs.length - 1]}
                    y2={laneY}
                    stroke={color}
                    strokeWidth={2}
                    strokeOpacity={0.45}
                  />

                  {/* Scenario Node */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`${sc.label}: ${sc.name}, Fit ${sc.scores.overallFitScore}`}
                    onClick={() =>
                      setSelectedNode({
                        type: "scenario",
                        scenario: sc,
                        laneColor: color,
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedNode({
                          type: "scenario",
                          scenario: sc,
                          laneColor: color,
                        });
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={scenarioX - 78}
                      y={laneY - 34}
                      width={156}
                      height={68}
                      rx={16}
                      fill="#09112b"
                      stroke={color}
                      strokeWidth={isScenarioSelected ? 3 : 1.5}
                      filter={isScenarioSelected ? "url(#node-glow)" : undefined}
                    />
                    <text
                      x={scenarioX - 64}
                      y={laneY - 12}
                      fill={color}
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {sc.label} · Fit {sc.scores.overallFitScore}
                    </text>
                    <text
                      x={scenarioX - 64}
                      y={laneY + 8}
                      fill="#f8fafc"
                      fontSize="11.5"
                      fontWeight="600"
                    >
                      {sc.name.length > 20 ? `${sc.name.slice(0, 19)}…` : sc.name}
                    </text>
                    <text
                      x={scenarioX - 64}
                      y={laneY + 24}
                      fill="#94a3b8"
                      fontSize="10"
                    >
                      {sc.timeRequirements.weeklyHours}h/wk ·{" "}
                      {formatCurrency(
                        sc.estimatedCosts.totalEstimated,
                        sc.estimatedCosts.currency
                      )}
                    </text>
                  </g>

                  {/* 6 Clickable Milestone Nodes */}
                  {sc.timeline.map((ms, mIdx) => {
                    const cx = horizonXs[mIdx] ?? horizonXs[5];
                    const isSelected =
                      selectedNode?.type === "milestone" &&
                      selectedNode.scenario?.id === sc.id &&
                      selectedNode.milestone?.horizon === ms.horizon;
                    return (
                      <g
                        key={ms.horizon}
                        role="button"
                        tabIndex={0}
                        aria-label={`${sc.label} ${ms.label}: ${ms.headline}`}
                        onClick={() =>
                          setSelectedNode({
                            type: "milestone",
                            scenario: sc,
                            milestone: ms,
                            laneColor: color,
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedNode({
                              type: "milestone",
                              scenario: sc,
                              milestone: ms,
                              laneColor: color,
                            });
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={cx}
                          cy={laneY}
                          r={isSelected ? 17 : 13}
                          fill={isSelected ? color : "#0b1433"}
                          stroke={color}
                          strokeWidth={isSelected ? 3 : 2}
                          filter={isSelected ? "url(#node-glow)" : undefined}
                        />
                        <text
                          x={cx}
                          y={laneY + 4}
                          textAnchor="middle"
                          fill={isSelected ? "#040714" : "#f8fafc"}
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {ms.skillReadinessIndex}
                        </text>
                        <text
                          x={cx}
                          y={laneY + 32}
                          textAnchor="middle"
                          fill="#cbd5e1"
                          fontSize="9.5"
                        >
                          {ms.headline.length > 16
                            ? `${ms.headline.slice(0, 15)}…`
                            : ms.headline}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Root Decision Origin Node */}
            <g
              role="button"
              tabIndex={0}
              aria-label={`Decision origin: ${activeSim.title}`}
              onClick={() => setSelectedNode({ type: "root" })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedNode({ type: "root" });
                }
              }}
              className="cursor-pointer"
            >
              <circle
                cx={rootX}
                cy={rootY}
                r={36}
                fill="#121c42"
                stroke="#22d3ee"
                strokeWidth={2.8}
                filter="url(#node-glow)"
              />
              <text
                x={rootX}
                y={rootY - 4}
                textAnchor="middle"
                fill="#22d3ee"
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                TODAY
              </text>
              <text
                x={rootX}
                y={rootY + 12}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="9.5"
              >
                Crossroads
              </text>
            </g>
          </svg>
        </div>
      </section>

      {/* Node Inspector Panel */}
      {selectedNode && (
        <section className="ll-glass-cyan rounded-3xl p-6">
          {selectedNode.type === "root" && (
            <div className="space-y-2">
              <p className="font-mono-telemetry text-xs text-cyan-300 uppercase">
                Decision Origin Point
              </p>
              <h2 className="text-xl font-bold text-slate-50">
                {activeSim.title}
              </h2>
              <p className="text-sm text-slate-300">{activeSim.question}</p>
              <p className="text-xs text-slate-400">
                Variables: {activeSim.variables.horizonMonths}m horizon ·{" "}
                {activeSim.variables.weeklyHours} hrs/wk ·{" "}
                {formatCurrency(
                  activeSim.variables.budgetAmount,
                  activeSim.profileSnapshot.currency
                )}{" "}
                budget · {activeSim.variables.safetyNetMonths}m safety net
              </p>
            </div>
          )}

          {selectedNode.type === "scenario" && selectedNode.scenario && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span
                    className="font-mono-telemetry text-xs font-bold uppercase"
                    style={{ color: selectedNode.laneColor }}
                  >
                    {selectedNode.scenario.label} Branch Overview
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-slate-50">
                    {selectedNode.scenario.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-300">
                    {selectedNode.scenario.summary}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/simulator?prompt=${encodeURIComponent(
                      `What happens if I commit to "${selectedNode.scenario.name}" and explore 3 sub-variations (lean, mentored, accelerated)?`
                    )}`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-4 text-xs font-semibold text-slate-950"
                  >
                    <GitBranch aria-hidden="true" className="h-4 w-4" />
                    Fork Sub-Path in Simulator
                  </Link>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-[#050b1d] p-3.5">
                  <p className="text-slate-400">Overall Fit Score</p>
                  <p className="mt-1 font-mono-telemetry text-xl font-bold text-cyan-300">
                    {selectedNode.scenario.scores.overallFitScore}/100
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050b1d] p-3.5">
                  <p className="text-slate-400">Estimated Total Cost</p>
                  <p className="mt-1 font-mono-telemetry text-xl font-bold text-emerald-300">
                    {formatCurrency(
                      selectedNode.scenario.estimatedCosts.totalEstimated,
                      selectedNode.scenario.estimatedCosts.currency
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050b1d] p-3.5">
                  <p className="text-slate-400">Required Weekly Time</p>
                  <p className="mt-1 font-mono-telemetry text-xl font-bold text-purple-200">
                    {selectedNode.scenario.timeRequirements.weeklyHours} hrs/wk
                  </p>
                </div>
              </div>
            </div>
          )}

          {selectedNode.type === "milestone" &&
            selectedNode.scenario &&
            selectedNode.milestone && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span
                      className="font-mono-telemetry text-xs font-bold uppercase"
                      style={{ color: selectedNode.laneColor }}
                    >
                      {selectedNode.scenario.label} · {selectedNode.milestone.label}
                    </span>
                    <h2 className="mt-1 text-xl font-bold text-slate-50">
                      {selectedNode.milestone.headline}
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void scheduleMilestoneToCalendar(
                          selectedNode.scenario!,
                          selectedNode.milestone!
                        )
                      }
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-4 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
                    >
                      <CalendarPlus aria-hidden="true" className="h-4 w-4" />
                      Add Milestone to Calendar
                    </button>
                    <Link
                      href={`/simulator?prompt=${encodeURIComponent(
                        `Starting from the ${selectedNode.milestone.label} milestone ("${selectedNode.milestone.headline}") in "${selectedNode.scenario.name}", what are my next branching options?`
                      )}`}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-purple-500/25 border border-purple-400/40 px-4 text-xs font-semibold text-purple-100 hover:bg-purple-500/35"
                    >
                      <GitBranch aria-hidden="true" className="h-4 w-4" />
                      Fork From Here
                    </Link>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3 text-xs">
                  <div className="rounded-2xl border border-white/10 bg-[#050b1d] p-4">
                    <p className="font-semibold text-cyan-300">Concrete Actions</p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-200">
                      {selectedNode.milestone.actions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-950/20 p-4">
                    <p className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                      <Flag aria-hidden="true" className="h-3.5 w-3.5" />
                      Checkpoint Milestone
                    </p>
                    <p className="mt-2 text-slate-100">
                      {selectedNode.milestone.milestone}
                    </p>
                    <p className="mt-3 font-mono-telemetry text-[11px] text-slate-300">
                      Cumulative Est. Cost:{" "}
                      {formatCurrency(
                        selectedNode.milestone.estimatedCumulativeCost,
                        selectedNode.scenario.estimatedCosts.currency
                      )}{" "}
                      · Skill Readiness:{" "}
                      {selectedNode.milestone.skillReadinessIndex}/100
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-400/20 bg-amber-950/15 p-4">
                    <p className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />
                      Key Uncertainty Note
                    </p>
                    <p className="mt-2 leading-relaxed text-amber-100/90">
                      {selectedNode.milestone.uncertaintyNote}
                    </p>
                  </div>
                </div>
              </div>
            )}
        </section>
      )}
    </div>
  );
}

export default function FutureMapPage() {
  return (
    <AppShell
      title="Interactive Future Map"
      subtitle="Explore branching life paths visually with clickable scenario forks, milestones, and calendar scheduling."
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-800/40" />}>
        <FutureMapContent />
      </Suspense>
    </AppShell>
  );
}
