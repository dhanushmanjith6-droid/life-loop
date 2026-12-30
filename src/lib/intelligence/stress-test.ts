import type {
  LifeProfile,
  Scenario,
  SimulationVariables,
  StressTestConfig,
  StressTestScenarioOutcome,
} from "@/types/lifeloop";
import {
  calculateScenarioScores,
  getWeeklyAvailableHours,
} from "@/lib/scoring/calculator";

export const DEFAULT_STRESS_TEST: StressTestConfig = {
  incomeDropPct: 30,
  lostWeeklyHoursPct: 30,
  unexpectedExpense: 2000,
  delayMonths: 4,
  burnoutShock: false,
};

export interface StressTestPreset {
  id: string;
  label: string;
  description: string;
  config: StressTestConfig;
}

export const STRESS_TEST_PRESETS: StressTestPreset[] = [
  {
    id: "income-shock",
    label: "Income Cut (−40%)",
    description: "Sudden salary reduction, client loss, or family financial strain.",
    config: {
      incomeDropPct: 40,
      lostWeeklyHoursPct: 10,
      unexpectedExpense: 1000,
      delayMonths: 2,
      burnoutShock: false,
    },
  },
  {
    id: "time-crunch",
    label: "Lost Study / Focus Time (−45%)",
    description: "Work overtime, caregiving duties, or health dip shrinking weekly hours.",
    config: {
      incomeDropPct: 0,
      lostWeeklyHoursPct: 45,
      unexpectedExpense: 0,
      delayMonths: 3,
      burnoutShock: true,
    },
  },
  {
    id: "emergency-expense",
    label: "Unexpected Expense Spike",
    description: "Unplanned medical, housing, or equipment shock hitting liquid savings.",
    config: {
      incomeDropPct: 15,
      lostWeeklyHoursPct: 15,
      unexpectedExpense: 4500,
      delayMonths: 2,
      burnoutShock: false,
    },
  },
  {
    id: "perfect-storm",
    label: "Compounded Setback (Worst-Case)",
    description: "Income dip + lost study hours + 6-month hiring/exam delay simultaneously.",
    config: {
      incomeDropPct: 35,
      lostWeeklyHoursPct: 35,
      unexpectedExpense: 3000,
      delayMonths: 6,
      burnoutShock: true,
    },
  },
];

/**
 * Evaluates scenario resilience when real-world setbacks hit simultaneously.
 */
export function runWhatIfStressTest(params: {
  scenarios: Scenario[];
  profile: LifeProfile;
  variables: SimulationVariables;
  config: StressTestConfig;
}): StressTestScenarioOutcome[] {
  const { scenarios, profile, variables, config } = params;
  const currency = profile.financial.currency || "USD";

  const stressedMonthlyIncome = Math.max(
    0,
    profile.financial.monthlyIncome * (1 - config.incomeDropPct / 100)
  );
  const monthlyBurn = Math.max(
    600,
    profile.financial.monthlyExpenses || 1500
  );
  const netMonthlyGap = Math.max(0, monthlyBurn - stressedMonthlyIncome);
  const liquidAfterEmergency = Math.max(
    0,
    profile.financial.currentSavings - config.unexpectedExpense
  );

  const stressedProfile: LifeProfile = {
    ...profile,
    availableTime: {
      ...profile.availableTime,
      weekdayHours: Number(
        Math.max(
          0.5,
          profile.availableTime.weekdayHours * (1 - config.lostWeeklyHoursPct / 100)
        ).toFixed(1)
      ),
      weekendHours: Number(
        Math.max(
          0.5,
          profile.availableTime.weekendHours * (1 - config.lostWeeklyHoursPct / 100)
        ).toFixed(1)
      ),
    },
    financial: {
      ...profile.financial,
      monthlyIncome: Math.round(stressedMonthlyIncome),
      currentSavings: Math.round(liquidAfterEmergency),
    },
  };

  const stressedVars: SimulationVariables = {
    ...variables,
    weeklyHours: Math.max(
      3,
      Math.round(variables.weeklyHours * (1 - config.lostWeeklyHoursPct / 100))
    ),
    budgetAmount: Math.max(
      0,
      Math.round(
        variables.budgetAmount * (1 - config.incomeDropPct / 150) -
          config.unexpectedExpense * 0.5
      )
    ),
    safetyNetMonths: Math.max(
      0,
      Math.round(
        variables.safetyNetMonths -
          config.delayMonths * 0.45 -
          (config.unexpectedExpense > 1500 ? 1 : 0)
      )
    ),
  };

  const stressedCapacityHrs = Math.max(
    getWeeklyAvailableHours(stressedProfile),
    stressedVars.weeklyHours
  );

  return scenarios.map((sc) => {
    const baseline = calculateScenarioScores(
      sc.scoringInputs,
      profile,
      variables
    );

    const delayCostAdded = Math.round(
      ((sc.estimatedCosts.monthlyMax || 150) * config.delayMonths) +
        config.unexpectedExpense * 0.35
    );
    const stressedCost = sc.scoringInputs.estimatedTotalCost + delayCostAdded;

    const extraShockRisks = [...sc.scoringInputs.riskItems];
    if (config.burnoutShock) {
      extraShockRisks.push({
        title: "Burnout & consistency drop under stress",
        severity: "high",
        likelihood: "high",
        mitigation: "Switch to minimum viable daily habit for 21 days.",
      });
    }
    if (config.delayMonths >= 4) {
      extraShockRisks.push({
        title: `${config.delayMonths}-month outcome delay`,
        severity: "medium",
        likelihood: "high",
        mitigation: "Bridge cashflow with part-time income or reduced fixed burn.",
      });
    }

    const stressed = calculateScenarioScores(
      {
        ...sc.scoringInputs,
        estimatedTotalCost: stressedCost,
        riskItems: extraShockRisks,
        opportunityBreadth: Math.max(
          1,
          sc.scoringInputs.opportunityBreadth - (config.delayMonths >= 6 ? 1.5 : 0.5)
        ),
      },
      stressedProfile,
      stressedVars
    );

    const fitDelta = stressed.overallFitScore - baseline.overallFitScore;

    const effectiveMonthlyDrain = Math.max(
      200,
      netMonthlyGap + (sc.estimatedCosts.monthlyMax || 100)
    );
    const runwayMonthsAfterShock = Number(
      Math.max(
        0,
        (liquidAfterEmergency - sc.estimatedCosts.upfrontMin * 0.5) /
          effectiveMonthlyDrain
      ).toFixed(1)
    );

    const breakingPoints: string[] = [];
    if (sc.scoringInputs.weeklyHoursRequired > stressedCapacityHrs * 1.1) {
      breakingPoints.push(
        `Schedule breach: requires ${sc.scoringInputs.weeklyHoursRequired} hrs/wk while stressed capacity drops to ${stressedCapacityHrs} hrs/wk.`
      );
    }
    if (stressedCost > Math.max(300, stressedVars.budgetAmount + liquidAfterEmergency * 0.35)) {
      breakingPoints.push(
        `Cash crunch: stressed total cost (${currency} ${stressedCost.toLocaleString()}) outstrips liquid budget buffer.`
      );
    }
    if (runwayMonthsAfterShock < 2.5) {
      breakingPoints.push(
        `Thin safety margin: estimated ${runwayMonthsAfterShock} months of runway remaining after shock.`
      );
    }
    if (config.burnoutShock && sc.timeRequirements.flexibility === "low") {
      breakingPoints.push(
        "Rigid schedule amplifies burnout risk when energy drops."
      );
    }
    if (breakingPoints.length === 0) {
      breakingPoints.push(
        "No catastrophic breaking point triggered under this shock configuration."
      );
    }

    const contingencyPlaybook: string[] = [
      `Ring-fence ${currency} ${Math.max(1000, config.unexpectedExpense).toLocaleString()} in a dedicated liquid reserve before scaling fixed costs.`,
      sc.scoringInputs.weeklyHoursRequired > stressedCapacityHrs
        ? `Define a fallback "low-energy cadence" at ${Math.max(4, Math.round(stressedCapacityHrs * 0.7))} hrs/wk to preserve streaks without quitting.`
        : "Keep weekly focus blocks decoupled from daytime obligations.",
      config.delayMonths > 0
        ? `Extend checkpoint horizon by +${config.delayMonths} months and track leading skill/output metrics rather than delayed outcomes.`
        : "Review burn rate monthly against simulated cost bounds.",
    ];

    let resilienceTier: StressTestScenarioOutcome["resilienceTier"] = "resilient";
    if (stressed.overallFitScore >= 72 && fitDelta >= -6) {
      resilienceTier = "antifragile";
    } else if (stressed.overallFitScore >= 58 && breakingPoints.length <= 1) {
      resilienceTier = "resilient";
    } else if (stressed.overallFitScore >= 44) {
      resilienceTier = "strained";
    } else {
      resilienceTier = "fragile";
    }

    return {
      scenarioId: sc.id,
      label: sc.label,
      name: sc.name,
      baselineFit: baseline.overallFitScore,
      stressedFit: stressed.overallFitScore,
      fitDelta,
      baselineCost: sc.scoringInputs.estimatedTotalCost,
      stressedCost,
      runwayMonthsAfterShock,
      resilienceTier,
      breakingPoints,
      contingencyPlaybook,
    };
  });
}
