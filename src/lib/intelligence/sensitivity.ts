import type {
  LifeProfile,
  Scenario,
  SensitivityAnalysisReport,
  SensitivityPoint,
  SensitivitySweepResult,
  SimulationVariables,
} from "@/types/lifeloop";
import { calculateScenarioScores } from "@/lib/scoring/calculator";

function pickWinner(
  scenarios: Scenario[],
  scoresByScenario: Record<string, number>
): { id: string; label: string } {
  let best = scenarios[0];
  let bestScore = -1;
  for (const sc of scenarios) {
    const score = scoresByScenario[sc.id] ?? 0;
    if (score > bestScore) {
      bestScore = score;
      best = sc;
    }
  }
  return { id: best.id, label: `${best.label}: ${best.name}` };
}

function runSweep(params: {
  scenarios: Scenario[];
  profile: LifeProfile;
  variables: SimulationVariables;
  variableKey: SensitivitySweepResult["variableKey"];
  variableLabel: string;
  unit: string;
  currentValue: number;
  values: number[];
  formatLabel: (v: number) => string;
  mutate: (
    val: number
  ) => { profile: LifeProfile; variables: SimulationVariables };
}): SensitivitySweepResult {
  const points: SensitivityPoint[] = [];
  const tippingPoints: SensitivitySweepResult["tippingPoints"] = [];
  let maxScoreSwing = 0;

  const minBySc: Record<string, number> = {};
  const maxBySc: Record<string, number> = {};

  for (const val of params.values) {
    const { profile, variables } = params.mutate(val);
    const scoresByScenario: Record<string, number> = {};
    for (const sc of params.scenarios) {
      const breakdown = calculateScenarioScores(
        sc.scoringInputs,
        profile,
        variables
      );
      scoresByScenario[sc.id] = breakdown.overallFitScore;
      minBySc[sc.id] = Math.min(
        minBySc[sc.id] ?? breakdown.overallFitScore,
        breakdown.overallFitScore
      );
      maxBySc[sc.id] = Math.max(
        maxBySc[sc.id] ?? breakdown.overallFitScore,
        breakdown.overallFitScore
      );
    }
    const winner = pickWinner(params.scenarios, scoresByScenario);
    const prev = points[points.length - 1];
    if (prev && prev.winnerScenarioId !== winner.id) {
      tippingPoints.push({
        thresholdLabel: params.formatLabel(val),
        fromScenario: prev.winnerLabel,
        toScenario: winner.label,
        explanation: `When ${params.variableLabel} reaches ${params.formatLabel(val)}, the top-fit path shifts from ${prev.winnerLabel} to ${winner.label}.`,
      });
    }

    points.push({
      value: val,
      label: params.formatLabel(val),
      winnerScenarioId: winner.id,
      winnerLabel: winner.label,
      scoresByScenario,
    });
  }

  for (const sc of params.scenarios) {
    const swing = (maxBySc[sc.id] ?? 0) - (minBySc[sc.id] ?? 0);
    if (swing > maxScoreSwing) maxScoreSwing = swing;
  }

  return {
    variableKey: params.variableKey,
    variableLabel: params.variableLabel,
    unit: params.unit,
    currentValue: params.currentValue,
    points,
    tippingPoints,
    maxScoreSwing,
  };
}

/**
 * Sweeps budget, weekly hours, safety net, and Life Twin priority weights
 * to expose exact decision tipping points and sensitivity swings.
 */
export function runDecisionSensitivityAnalysis(params: {
  scenarios: Scenario[];
  profile: LifeProfile;
  variables: SimulationVariables;
}): SensitivityAnalysisReport {
  const { scenarios, profile, variables } = params;
  const currency = profile.financial.currency || "USD";

  const baseScores: Record<string, number> = {};
  for (const sc of scenarios) {
    baseScores[sc.id] = calculateScenarioScores(
      sc.scoringInputs,
      profile,
      variables
    ).overallFitScore;
  }
  const baselineWinner = pickWinner(scenarios, baseScores);

  const baseBudget = Math.max(500, variables.budgetAmount);
  const budgetSteps = [0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0].map((m) =>
    Math.round((baseBudget * m) / 50) * 50
  );

  const sweeps: SensitivitySweepResult[] = [
    runSweep({
      scenarios,
      profile,
      variables,
      variableKey: "budgetAmount",
      variableLabel: "Available Budget",
      unit: currency,
      currentValue: variables.budgetAmount,
      values: budgetSteps,
      formatLabel: (v) => `${currency} ${v.toLocaleString()}`,
      mutate: (val) => ({
        profile,
        variables: { ...variables, budgetAmount: val },
      }),
    }),
    runSweep({
      scenarios,
      profile,
      variables,
      variableKey: "weeklyHours",
      variableLabel: "Weekly Time Capacity",
      unit: "hrs/wk",
      currentValue: variables.weeklyHours,
      values: [6, 10, 14, 18, 24, 30, 38],
      formatLabel: (v) => `${v} hrs/wk`,
      mutate: (val) => ({
        profile: {
          ...profile,
          availableTime: {
            ...profile.availableTime,
            weekdayHours: Number(((val * 0.65) / 5).toFixed(1)),
            weekendHours: Number(((val * 0.35) / 2).toFixed(1)),
          },
        },
        variables: { ...variables, weeklyHours: val },
      }),
    }),
    runSweep({
      scenarios,
      profile,
      variables,
      variableKey: "safetyNetMonths",
      variableLabel: "Financial Safety Net",
      unit: "months",
      currentValue: variables.safetyNetMonths,
      values: [0, 2, 4, 6, 9, 12, 18],
      formatLabel: (v) => `${v} mo`,
      mutate: (val) => ({
        profile,
        variables: { ...variables, safetyNetMonths: val },
      }),
    }),
    runSweep({
      scenarios,
      profile,
      variables,
      variableKey: "financialWeight",
      variableLabel: "Financial Priority Weight",
      unit: "weight",
      currentValue: profile.preferences.priorityWeights.financial,
      values: [5, 15, 25, 40, 60, 80],
      formatLabel: (v) => `Wt ${v}`,
      mutate: (val) => ({
        profile: {
          ...profile,
          preferences: {
            ...profile.preferences,
            priorityWeights: {
              ...profile.preferences.priorityWeights,
              financial: val,
            },
          },
        },
        variables,
      }),
    }),
    runSweep({
      scenarios,
      profile,
      variables,
      variableKey: "opportunityWeight",
      variableLabel: "Opportunity Priority Weight",
      unit: "weight",
      currentValue: profile.preferences.priorityWeights.opportunity,
      values: [5, 15, 25, 40, 60, 80],
      formatLabel: (v) => `Wt ${v}`,
      mutate: (val) => ({
        profile: {
          ...profile,
          preferences: {
            ...profile.preferences,
            priorityWeights: {
              ...profile.preferences.priorityWeights,
              opportunity: val,
            },
          },
        },
        variables,
      }),
    }),
    runSweep({
      scenarios,
      profile,
      variables,
      variableKey: "lowRiskWeight",
      variableLabel: "Risk-Safety Priority Weight",
      unit: "weight",
      currentValue: profile.preferences.priorityWeights.lowRisk,
      values: [5, 15, 25, 40, 60, 80],
      formatLabel: (v) => `Wt ${v}`,
      mutate: (val) => ({
        profile: {
          ...profile,
          preferences: {
            ...profile.preferences,
            priorityWeights: {
              ...profile.preferences.priorityWeights,
              lowRisk: val,
            },
          },
        },
        variables,
      }),
    }),
  ];

  const tornadoSummary = sweeps
    .map((sw) => ({
      variable: sw.variableLabel,
      maxSwing: sw.maxScoreSwing,
      flipsWinner: sw.tippingPoints.length > 0,
    }))
    .sort((a, b) => b.maxSwing - a.maxSwing);

  const flippingSweeps = sweeps.filter((s) => s.tippingPoints.length > 0);
  const topDriver = tornadoSummary[0];

  const headlineInsight =
    flippingSweeps.length > 0
      ? `Your recommended path (${baselineWinner.label}) is sensitive to ${flippingSweeps.map((f) => f.variableLabel).join(", ")}. Adjusting those assumptions crosses a tipping point where an alternative scenario becomes stronger.`
      : `${baselineWinner.label} stays the highest-fit option across all tested sweeps, though ${topDriver?.variable ?? "budget"} creates the largest score swing (±${topDriver?.maxSwing ?? 0} pts).`;

  return {
    baselineWinnerId: baselineWinner.id,
    baselineWinnerLabel: baselineWinner.label,
    sweeps,
    tornadoSummary,
    headlineInsight,
  };
}
