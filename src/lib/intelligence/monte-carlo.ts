import type {
  LifeProfile,
  MonteCarloAssumptions,
  MonteCarloScenarioResult,
  Scenario,
  SimulationVariables,
} from "@/types/lifeloop";
import { calculateScenarioScores } from "@/lib/scoring/calculator";

export const DEFAULT_MONTE_CARLO_ASSUMPTIONS: MonteCarloAssumptions = {
  iterations: 2500,
  costVolatilityPct: 22,
  hoursVolatilityPct: 18,
  opportunityVolatilityPct: 20,
  externalShockProbabilityPct: 15,
  targetFitThreshold: 70,
};

/** Fast, deterministic Mulberry32 PRNG for reproducible stochastic simulations */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box-Muller transform for standard normal N(0, 1) draws */
function sampleNormal(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((p / 100) * (sorted.length - 1)))
  );
  return sorted[idx];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Runs N stochastic trials (default 2,500) per scenario using explicit volatility & shock assumptions.
 * Outputs P10/P25/P50/P75/P90 uncertainty bands and probability distributions — never guarantees.
 */
export function runMonteCarloSimulation(params: {
  scenarios: Scenario[];
  profile: LifeProfile;
  variables: SimulationVariables;
  assumptions?: Partial<MonteCarloAssumptions>;
}): MonteCarloScenarioResult[] {
  const cfg: MonteCarloAssumptions = {
    ...DEFAULT_MONTE_CARLO_ASSUMPTIONS,
    ...params.assumptions,
  };
  const iterations = Math.round(clamp(cfg.iterations, 500, 5000));
  const baseSeed = cfg.seed ?? 20261230;
  const budgetCap = Math.max(
    250,
    params.variables.budgetAmount + params.profile.financial.currentSavings * 0.25
  );

  return params.scenarios.map((scenario, scIndex) => {
    const rand = createSeededRng(baseSeed + scIndex * 9973);
    const fitScores: number[] = new Array(iterations);
    const costs: number[] = new Array(iterations);
    const weeklyHoursArr: number[] = new Array(iterations);

    let aboveThresholdCount = 0;
    let withinBudgetCount = 0;
    let downsideTailCount = 0;

    const costStd = cfg.costVolatilityPct / 100;
    const hoursStd = cfg.hoursVolatilityPct / 100;
    const oppStd = cfg.opportunityVolatilityPct / 100;
    const shockProb = cfg.externalShockProbabilityPct / 100;

    const baseInputs = scenario.scoringInputs;
    const highRiskCount = baseInputs.riskItems.filter(
      (r) => r.severity === "high"
    ).length;

    for (let i = 0; i < iterations; i++) {
      // Right-skewed cost variance (real projects overrun more often than they underrun)
      const costFactor = clamp(1 + sampleNormal(rand) * costStd + 0.04, 0.55, 2.3);
      const hoursFactor = clamp(1 + sampleNormal(rand) * hoursStd + 0.03, 0.65, 1.85);
      const oppFactor = clamp(1 + sampleNormal(rand) * oppStd, 0.45, 1.45);

      const shockHit = rand() < shockProb;
      const shockCostMultiplier = shockHit ? 1.28 + rand() * 0.3 : 1.0;
      const shockOppPenalty = shockHit ? 0.72 - highRiskCount * 0.05 : 1.0;

      const trialCost = Math.max(
        0,
        Math.round(baseInputs.estimatedTotalCost * costFactor * shockCostMultiplier)
      );
      const trialHours = Number(
        clamp(
          baseInputs.weeklyHoursRequired * hoursFactor * (shockHit ? 1.15 : 1.0),
          2,
          75
        ).toFixed(1)
      );

      const trialScoring = calculateScenarioScores(
        {
          ...baseInputs,
          estimatedTotalCost: trialCost,
          weeklyHoursRequired: trialHours,
          opportunityBreadth: clamp(
            baseInputs.opportunityBreadth * oppFactor * shockOppPenalty,
            1,
            10
          ),
          incomeUpsideFactor: clamp(
            baseInputs.incomeUpsideFactor * oppFactor * shockOppPenalty,
            1,
            10
          ),
        },
        params.profile,
        {
          ...params.variables,
          safetyNetMonths: shockHit
            ? Math.max(0, params.variables.safetyNetMonths - 2)
            : params.variables.safetyNetMonths,
        }
      );

      const score = trialScoring.overallFitScore;
      fitScores[i] = score;
      costs[i] = trialCost;
      weeklyHoursArr[i] = trialHours;

      if (score >= cfg.targetFitThreshold) aboveThresholdCount += 1;
      if (trialCost <= budgetCap) withinBudgetCount += 1;
      if (score < 45) downsideTailCount += 1;
    }

    fitScores.sort((a, b) => a - b);
    costs.sort((a, b) => a - b);
    weeklyHoursArr.sort((a, b) => a - b);

    const mean = Math.round(
      fitScores.reduce((acc, v) => acc + v, 0) / iterations
    );

    // Build 10-bucket histogram across 0-100 score range
    const buckets = Array.from({ length: 10 }, (_, b) => ({
      bucket: `${b * 10}–${b * 10 + 10}`,
      count: 0,
      pct: 0,
    }));
    for (const s of fitScores) {
      const idx = Math.min(9, Math.max(0, Math.floor(s / 10)));
      buckets[idx].count += 1;
    }
    for (const b of buckets) {
      b.pct = Number(((b.count / iterations) * 100).toFixed(1));
    }

    return {
      scenarioId: scenario.id,
      label: scenario.label,
      name: scenario.name,
      iterations,
      scorePercentiles: {
        p10: percentile(fitScores, 10),
        p25: percentile(fitScores, 25),
        p50: percentile(fitScores, 50),
        p75: percentile(fitScores, 75),
        p90: percentile(fitScores, 90),
        mean,
      },
      costPercentiles: {
        p10: percentile(costs, 10),
        p50: percentile(costs, 50),
        p90: percentile(costs, 90),
        currency: scenario.estimatedCosts.currency || params.profile.financial.currency || "USD",
      },
      weeklyHoursP50: percentile(weeklyHoursArr, 50),
      weeklyHoursP90: percentile(weeklyHoursArr, 90),
      probabilityAboveThresholdPct: Math.round(
        (aboveThresholdCount / iterations) * 100
      ),
      probabilityWithinBudgetPct: Math.round(
        (withinBudgetCount / iterations) * 100
      ),
      downsideTailRiskPct: Number(
        ((downsideTailCount / iterations) * 100).toFixed(1)
      ),
      histogram: buckets,
      assumptionNotes: [
        `${iterations.toLocaleString()} stochastic trials sampled with ±${cfg.costVolatilityPct}% cost volatility, ±${cfg.hoursVolatilityPct}% time slippage, and ±${cfg.opportunityVolatilityPct}% opportunity variance.`,
        `${cfg.externalShockProbabilityPct}% external shock probability models setbacks (unexpected expenses, delays, or tighter runway).`,
        `Uncertainty ranges reflect stated model assumptions—not statistical guarantees about real-world events.`,
      ],
    };
  });
}
