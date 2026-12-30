import { describe, expect, it } from "vitest";
import { createDefaultLifeProfile } from "@/lib/db/defaults";
import {
  calculateExperimentVariance,
  calculateScenarioScores,
} from "@/lib/scoring/calculator";
import type {
  LifeExperiment,
  ScenarioScoringInputs,
  SimulationVariables,
} from "@/types/lifeloop";

describe("Transparent Scenario Scoring & Experiment Variance Engine", () => {
  const baseProfile = createDefaultLifeProfile("u-1", "Jordan");
  baseProfile.skills = [
    {
      id: "s1",
      name: "TypeScript",
      level: "advanced",
      proficiency: 80,
      category: "Tech",
    },
    {
      id: "s2",
      name: "SQL & Databases",
      level: "intermediate",
      proficiency: 65,
      category: "Tech",
    },
  ];
  baseProfile.financial.currentSavings = 8000;

  const baseVars: SimulationVariables = {
    horizonMonths: 12,
    weeklyHours: 16,
    budgetAmount: 2000,
    riskAppetite: "moderate",
    safetyNetMonths: 4,
    intensity: "balanced",
  };

  it("produces auditable 0-100 scores with formulas and explanations across all 6 dimensions", () => {
    const inputs: ScenarioScoringInputs = {
      estimatedTotalCost: 1200,
      weeklyHoursRequired: 12,
      requiredSkills: ["TypeScript", "SQL & Databases", "System Design"],
      riskItems: [
        {
          title: "Market timing variance",
          severity: "medium",
          likelihood: "medium",
          mitigation: "Build portfolio early",
        },
      ],
      opportunityBreadth: 9,
      incomeUpsideFactor: 8,
      careerTransferability: 9,
      flexibility: "high",
      requiresRelocation: false,
      learningModeMatch: "hands-on",
    };

    const breakdown = calculateScenarioScores(inputs, baseProfile, baseVars);
    expect(breakdown.overallFitScore).toBeGreaterThanOrEqual(0);
    expect(breakdown.overallFitScore).toBeLessThanOrEqual(100);
    expect(breakdown.methodologySummary).toContain("Overall Fit");

    for (const dim of Object.values(breakdown.dimensions)) {
      expect(dim.score).toBeGreaterThanOrEqual(0);
      expect(dim.score).toBeLessThanOrEqual(100);
      expect(dim.formula.length).toBeGreaterThan(10);
      expect(dim.explanation.length).toBeGreaterThan(15);
      expect(dim.factors.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("penalizes scenarios that significantly exceed budget and weekly time capacity", () => {
    const affordable = calculateScenarioScores(
      {
        estimatedTotalCost: 500,
        weeklyHoursRequired: 10,
        requiredSkills: ["TypeScript"],
        riskItems: [],
        opportunityBreadth: 7,
        incomeUpsideFactor: 7,
        careerTransferability: 7,
        flexibility: "high",
        requiresRelocation: false,
        learningModeMatch: "hands-on",
      },
      baseProfile,
      baseVars
    );

    const stretched = calculateScenarioScores(
      {
        estimatedTotalCost: 22000,
        weeklyHoursRequired: 42,
        requiredSkills: ["Quantum Hardware", "Biotech Regulatory"],
        riskItems: [
          {
            title: "Severe capital burn",
            severity: "high",
            likelihood: "high",
            mitigation: "Cap spending",
          },
          {
            title: "Burnout risk",
            severity: "high",
            likelihood: "high",
            mitigation: "Reduce hours",
          },
        ],
        opportunityBreadth: 7,
        incomeUpsideFactor: 7,
        careerTransferability: 7,
        flexibility: "low",
        requiresRelocation: true,
        learningModeMatch: "structured",
      },
      baseProfile,
      baseVars
    );

    expect(affordable.dimensions.estimatedExpenses.score).toBeGreaterThan(
      stretched.dimensions.estimatedExpenses.score
    );
    expect(affordable.dimensions.timeInvestment.score).toBeGreaterThan(
      stretched.dimensions.timeInvestment.score
    );
    expect(affordable.dimensions.requiredSkills.score).toBeGreaterThan(
      stretched.dimensions.requiredSkills.score
    );
    expect(affordable.dimensions.risks.score).toBeGreaterThan(
      stretched.dimensions.risks.score
    );
  });

  it("computes real-vs-simulated experiment variance accurately", () => {
    const baseExperiment: LifeExperiment = {
      id: "exp-1",
      userId: "u-1",
      linkedScenarioId: null,
      title: "30-Day Coding Challenge",
      category: "skills",
      description: "Code daily",
      durationDays: 30,
      targetDailyMinutes: 60,
      targetMetricLabel: "Sessions",
      targetMetricValue: 30,
      targetMetricUnit: "sessions",
      simulatedExpectation: {
        expectedWeeklyHours: 7,
        expectedBudgetImpact: 0,
        expectedSkillGain: 18,
        expectedConfidence: 75,
        notes: "",
      },
      status: "active",
      startDate: "2026-12-01",
      logs: [],
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    };

    const emptyReport = calculateExperimentVariance(baseExperiment);
    expect(emptyReport.alignmentStatus).toBe("insufficient_data");

    const aheadExp: LifeExperiment = {
      ...baseExperiment,
      logs: [
        {
          id: "l1",
          experimentId: "exp-1",
          userId: "u-1",
          logDate: "2026-12-02",
          completed: true,
          minutesSpent: 75,
          metricDelta: 1,
          spendOrSaved: 0,
          energyRating: 5,
          reflection: "Strong focus",
          createdAt: "2026-12-02T00:00:00Z",
        },
        {
          id: "l2",
          experimentId: "exp-1",
          userId: "u-1",
          logDate: "2026-12-03",
          completed: true,
          minutesSpent: 80,
          metricDelta: 1,
          spendOrSaved: 0,
          energyRating: 4,
          reflection: "Shipped small feature",
          createdAt: "2026-12-03T00:00:00Z",
        },
      ],
    };

    const aheadReport = calculateExperimentVariance(aheadExp);
    expect(aheadReport.alignmentStatus).toBe("ahead");
    expect(aheadReport.completionRatePercent).toBe(100);
    expect(aheadReport.actualWeeklyHours).toBeGreaterThan(7);
  });
});
