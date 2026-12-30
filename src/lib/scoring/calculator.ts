import type {
  ExperimentVarianceReport,
  LifeExperiment,
  LifeProfile,
  PriorityWeights,
  ScenarioScoreBreakdown,
  ScenarioScoringInputs,
  ScoreDimensionDetail,
  SimulationVariables,
} from "@/types/lifeloop";

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function getWeeklyAvailableHours(profile: LifeProfile): number {
  const weekday = Number(profile.availableTime?.weekdayHours ?? 2);
  const weekend = Number(profile.availableTime?.weekendHours ?? 4);
  return Math.max(1, Number((weekday * 5 + weekend * 2).toFixed(1)));
}

export function normalizeWeights(weights: PriorityWeights): PriorityWeights {
  const sum =
    weights.financial +
    weights.timeBalance +
    weights.skillGrowth +
    weights.opportunity +
    weights.lowRisk;
  if (sum <= 0) {
    return {
      financial: 20,
      timeBalance: 20,
      skillGrowth: 20,
      opportunity: 20,
      lowRisk: 20,
    };
  }
  return {
    financial: Math.round((weights.financial / sum) * 100),
    timeBalance: Math.round((weights.timeBalance / sum) * 100),
    skillGrowth: Math.round((weights.skillGrowth / sum) * 100),
    opportunity: Math.round((weights.opportunity / sum) * 100),
    lowRisk: Math.round((weights.lowRisk / sum) * 100),
  };
}

/**
 * Deterministic, transparent scoring engine.
 * Every 0-100 dimension score exposes its exact formula, raw inputs, and human explanation.
 */
export function calculateScenarioScores(
  inputs: ScenarioScoringInputs,
  profile: LifeProfile,
  variables: SimulationVariables
): ScenarioScoreBreakdown {
  const currency = profile.financial.currency || "USD";
  const availableBudget = Math.max(
    250,
    variables.budgetAmount + profile.financial.currentSavings * 0.25
  );
  const costRatio = inputs.estimatedTotalCost / availableBudget;

  // 1. Estimated Expenses (Affordability Score: 100 = well within budget, 0 = far exceeds budget)
  const expenseScore = clamp(
    costRatio <= 0.35
      ? 96 - costRatio * 20
      : costRatio <= 1.0
        ? 89 - (costRatio - 0.35) * 45
        : Math.max(12, 60 - (costRatio - 1.0) * 35)
  );

  const estimatedExpenses: ScoreDimensionDetail = {
    key: "estimatedExpenses",
    label: "Expense Efficiency",
    score: expenseScore,
    summaryMetric: `${currency} ${inputs.estimatedTotalCost.toLocaleString()} est.`,
    formula:
      "Score = f(Estimated Total Cost / (Simulation Budget + 25% of Liquid Savings))",
    explanation:
      costRatio <= 1
        ? `Estimated cost (${currency} ${inputs.estimatedTotalCost.toLocaleString()}) fits within your accessible budget buffer (${currency} ${Math.round(availableBudget).toLocaleString()}).`
        : `Estimated cost exceeds your current simulation budget buffer by ${Math.round((costRatio - 1) * 100)}%, requiring staging, financing, or phased spending.`,
    factors: [
      {
        name: "Estimated Total Cost",
        value: `${currency} ${inputs.estimatedTotalCost.toLocaleString()}`,
        impact: costRatio <= 0.6 ? "Positive" : costRatio <= 1 ? "Neutral" : "Constraint",
      },
      {
        name: "Accessible Budget Buffer",
        value: `${currency} ${Math.round(availableBudget).toLocaleString()}`,
        impact: "Baseline",
      },
      {
        name: "Cost-to-Buffer Ratio",
        value: `${Math.round(costRatio * 100)}%`,
        impact: costRatio <= 1 ? "Within range" : "Over budget",
      },
    ],
  };

  // 2. Time Investment (Schedule Sustainability Score)
  const profileWeeklyHours = getWeeklyAvailableHours(profile);
  const effectiveWeeklyCapacity = Math.max(
    profileWeeklyHours,
    variables.weeklyHours
  );
  const timeUtilization = inputs.weeklyHoursRequired / effectiveWeeklyCapacity;
  const flexibilityBonus =
    inputs.flexibility === "high" ? 10 : inputs.flexibility === "medium" ? 4 : -6;
  const timeScore = clamp(
    (timeUtilization <= 0.75
      ? 92 - timeUtilization * 12
      : timeUtilization <= 1.05
        ? 83 - (timeUtilization - 0.75) * 65
        : Math.max(15, 63 - (timeUtilization - 1.05) * 50)) + flexibilityBonus
  );

  const timeInvestment: ScoreDimensionDetail = {
    key: "timeInvestment",
    label: "Time Sustainability",
    score: timeScore,
    summaryMetric: `${inputs.weeklyHoursRequired} hrs/wk`,
    formula:
      "Score = CapacityFit(Required Weekly Hrs / Available Weekly Hrs) + FlexibilityModifier",
    explanation:
      timeUtilization <= 1
        ? `Requires ${inputs.weeklyHoursRequired} hrs/week (~${Math.round(timeUtilization * 100)}% of your ${effectiveWeeklyCapacity} hr capacity) with ${inputs.flexibility} schedule flexibility.`
        : `Requires ${inputs.weeklyHoursRequired} hrs/week, exceeding your stated ${effectiveWeeklyCapacity} hr capacity by ${Math.round((timeUtilization - 1) * 100)}%, increasing burnout risk.`,
    factors: [
      {
        name: "Required Weekly Time",
        value: `${inputs.weeklyHoursRequired} hrs/wk`,
        impact: timeUtilization <= 0.85 ? "Sustainable" : "Demanding",
      },
      {
        name: "Your Weekly Capacity",
        value: `${effectiveWeeklyCapacity} hrs/wk`,
        impact: "Baseline",
      },
      {
        name: "Schedule Flexibility",
        value: inputs.flexibility,
        impact: flexibilityBonus >= 0 ? `+${flexibilityBonus} pts` : `${flexibilityBonus} pts`,
      },
    ],
  };

  // 3. Required Skills (Skill Readiness Score)
  const userSkillMap = new Map(
    profile.skills.map((s) => [s.name.trim().toLowerCase(), s.proficiency])
  );
  const requiredCount = Math.max(1, inputs.requiredSkills.length);
  let matchedCount = 0;
  let proficiencyAccumulator = 0;

  for (const req of inputs.requiredSkills) {
    const reqLower = req.trim().toLowerCase();
    let bestMatch = 0;
    for (const [skillName, prof] of userSkillMap.entries()) {
      if (
        skillName === reqLower ||
        skillName.includes(reqLower) ||
        reqLower.includes(skillName)
      ) {
        bestMatch = Math.max(bestMatch, prof);
      }
    }
    if (bestMatch > 0) {
      matchedCount += 1;
      proficiencyAccumulator += bestMatch;
    }
  }

  const coverageRatio = matchedCount / requiredCount;
  const avgMatchedProficiency =
    matchedCount > 0 ? proficiencyAccumulator / matchedCount : 30;
  const skillScore = clamp(
    32 + coverageRatio * 48 + (avgMatchedProficiency / 100) * 20
  );

  const requiredSkills: ScoreDimensionDetail = {
    key: "requiredSkills",
    label: "Skill Readiness",
    score: skillScore,
    summaryMetric: `${matchedCount}/${requiredCount} matched`,
    formula:
      "Score = 32 + (MatchedSkills / RequiredSkills × 48) + (AvgProficiency / 100 × 20)",
    explanation:
      matchedCount > 0
        ? `You already carry ${matchedCount} of ${requiredCount} core skills needed, shortening your ramp-up curve.`
        : `All ${requiredCount} core skills represent new growth areas, meaning higher early learning investment before compounding returns.`,
    factors: [
      {
        name: "Core Skills Needed",
        value: `${requiredCount} skills`,
        impact: "Target",
      },
      {
        name: "Existing Profile Overlap",
        value: `${matchedCount} matched (${Math.round(coverageRatio * 100)}%)`,
        impact: coverageRatio >= 0.5 ? "Strong head start" : "Upskilling required",
      },
      {
        name: "Avg Proficiency on Matches",
        value: `${Math.round(avgMatchedProficiency)}/100`,
        impact: `+${Math.round((avgMatchedProficiency / 100) * 20)} pts`,
      },
    ],
  };

  // 4. Risks (Risk Exposure vs Safety Resilience — higher = safer / lower risk)
  const severityWeight = { low: 5, medium: 11, high: 19 };
  const likelihoodWeight = { low: 0.65, medium: 1.0, high: 1.35 };
  const rawRiskPenalty = inputs.riskItems.reduce((acc, risk) => {
    return acc + severityWeight[risk.severity] * likelihoodWeight[risk.likelihood];
  }, 0);
  const safetyBufferBonus = Math.min(14, variables.safetyNetMonths * 2.2);
  const toleranceMod =
    variables.riskAppetite === "bold"
      ? 6
      : variables.riskAppetite === "conservative"
        ? -6
        : 0;
  const riskSafetyScore = clamp(94 - rawRiskPenalty + safetyBufferBonus + toleranceMod);

  const highRisks = inputs.riskItems.filter((r) => r.severity === "high").length;
  const risks: ScoreDimensionDetail = {
    key: "risks",
    label: "Risk Safety",
    score: riskSafetyScore,
    summaryMetric: `${highRisks} high / ${inputs.riskItems.length} total risks`,
    formula:
      "Score = 94 − Σ(SeverityWeight × LikelihoodMultiplier) + SafetyNetBonus + RiskAppetiteMod",
    explanation:
      riskSafetyScore >= 65
        ? `Manageable downside profile with ${inputs.riskItems.length} identified risks cushioned by a ${variables.safetyNetMonths}-month safety net.`
        : `Elevated downside exposure (${highRisks} high-severity risk factors); mitigation milestones and staged commitments are strongly advised.`,
    factors: [
      {
        name: "Weighted Risk Penalty",
        value: `-${Math.round(rawRiskPenalty)} pts`,
        impact: highRisks > 0 ? "Needs mitigation" : "Contained",
      },
      {
        name: "Safety Runway Buffer",
        value: `${variables.safetyNetMonths} months`,
        impact: `+${Math.round(safetyBufferBonus)} pts`,
      },
      {
        name: "Risk Appetite Adjustment",
        value: variables.riskAppetite,
        impact: `${toleranceMod >= 0 ? "+" : ""}${toleranceMod} pts`,
      },
    ],
  };

  // 5. Potential Opportunities
  const oppScore = clamp(
    inputs.opportunityBreadth * 3.8 +
      inputs.incomeUpsideFactor * 3.4 +
      inputs.careerTransferability * 2.8
  );

  const potentialOpportunities: ScoreDimensionDetail = {
    key: "potentialOpportunities",
    label: "Opportunity Upside",
    score: oppScore,
    summaryMetric: `${inputs.opportunityBreadth}/10 breadth · ${inputs.incomeUpsideFactor}/10 upside`,
    formula:
      "Score = (OpportunityBreadth × 3.8) + (IncomeUpside × 3.4) + (Transferability × 2.8)",
    explanation: `Evaluates optionality (${inputs.opportunityBreadth}/10), long-term financial upside (${inputs.incomeUpsideFactor}/10), and how transferable gained credentials/skills are (${inputs.careerTransferability}/10).`,
    factors: [
      {
        name: "Opportunity Breadth",
        value: `${inputs.opportunityBreadth}/10`,
        impact: `+${Math.round(inputs.opportunityBreadth * 3.8)} pts`,
      },
      {
        name: "Income Upside Potential",
        value: `${inputs.incomeUpsideFactor}/10`,
        impact: `+${Math.round(inputs.incomeUpsideFactor * 3.4)} pts`,
      },
      {
        name: "Skill Transferability",
        value: `${inputs.careerTransferability}/10`,
        impact: `+${Math.round(inputs.careerTransferability * 2.8)} pts`,
      },
    ],
  };

  // 6. Personal Preference Alignment
  const relocationScore = !inputs.requiresRelocation
    ? 25
    : profile.preferences.relocationOpenness === "open"
      ? 24
      : profile.preferences.relocationOpenness === "hybrid"
        ? 16
        : 6;

  const learningMatchScore =
    inputs.learningModeMatch === profile.preferences.learningStyle ? 25 : 15;

  const riskMatchScore =
    (profile.preferences.riskTolerance === "conservative" && riskSafetyScore >= 68) ||
    (profile.preferences.riskTolerance === "bold" && oppScore >= 70) ||
    profile.preferences.riskTolerance === "moderate"
      ? 24
      : 14;

  const userKeywords = [
    ...profile.careerInterests,
    ...profile.interests,
    ...profile.personalAmbitions,
  ]
    .join(" ")
    .toLowerCase();
  const skillTokens = inputs.requiredSkills.map((s) => s.toLowerCase());
  const interestHits = skillTokens.filter((token) =>
    token.split(/\s+/).some((word) => word.length > 3 && userKeywords.includes(word))
  ).length;
  const interestScore = Math.min(26, 14 + interestHits * 5);

  const alignmentScore = clamp(
    relocationScore + learningMatchScore + riskMatchScore + interestScore
  );

  const personalAlignment: ScoreDimensionDetail = {
    key: "personalAlignment",
    label: "Personal Alignment",
    score: alignmentScore,
    summaryMetric: `${alignmentScore}% Life Twin match`,
    formula:
      "Score = RelocationFit(0-25) + LearningStyleFit(15-25) + RiskPreferenceFit(14-24) + InterestOverlap(14-26)",
    explanation: `Measures how naturally this scenario aligns with your stated ${profile.preferences.learningStyle} learning style, ${profile.preferences.relocationOpenness} relocation openness, ${profile.preferences.riskTolerance} risk tolerance, and personal interests.`,
    factors: [
      {
        name: "Relocation Compatibility",
        value: inputs.requiresRelocation ? "Requires move" : "Location-flexible",
        impact: `+${relocationScore}/25 pts`,
      },
      {
        name: "Learning Style Match",
        value: `${inputs.learningModeMatch} vs ${profile.preferences.learningStyle}`,
        impact: `+${learningMatchScore}/25 pts`,
      },
      {
        name: "Risk & Interest Harmony",
        value: `${interestHits} direct interest signals`,
        impact: `+${riskMatchScore + interestScore}/50 pts`,
      },
    ],
  };

  // Weighted Composite Score using Life Twin Priority Weights
  const weights = normalizeWeights(profile.preferences.priorityWeights);
  const overallFitScore = clamp(
    (expenseScore * weights.financial +
      timeScore * weights.timeBalance +
      skillScore * weights.skillGrowth +
      oppScore * weights.opportunity +
      riskSafetyScore * weights.lowRisk) /
      100 *
      0.8 +
      alignmentScore * 0.2
  );

  return {
    overallFitScore,
    dimensions: {
      estimatedExpenses,
      timeInvestment,
      requiredSkills,
      risks,
      potentialOpportunities,
      personalAlignment,
    },
    weightsApplied: weights,
    methodologySummary: `Overall Fit (${overallFitScore}/100) combines your personalized Life Twin priority weights (80% weight: Financial ${weights.financial}%, Time ${weights.timeBalance}%, Skills ${weights.skillGrowth}%, Opportunity ${weights.opportunity}%, Risk Safety ${weights.lowRisk}%) with Personal Alignment (20% weight). Every dimension is derived strictly from explicit scenario parameters and your current profile.`,
  };
}

/**
 * Computes Reality vs. Original Simulation variance for a real-world Life Experiment.
 */
export function calculateExperimentVariance(
  experiment: LifeExperiment
): ExperimentVarianceReport {
  const logs = experiment.logs ?? [];
  const daysLogged = logs.length;
  const expectedWeeklyHours = Math.max(
    0.5,
    experiment.simulatedExpectation.expectedWeeklyHours || 5
  );

  if (daysLogged === 0) {
    return {
      daysLogged: 0,
      completionRatePercent: 0,
      actualWeeklyHours: 0,
      expectedWeeklyHours,
      hoursVariancePercent: -100,
      actualTotalMetric: 0,
      targetMetricValue: experiment.targetMetricValue,
      metricProgressPercent: 0,
      actualFinancialDelta: 0,
      expectedBudgetImpact: experiment.simulatedExpectation.expectedBudgetImpact,
      averageEnergy: 0,
      alignmentStatus: "insufficient_data",
      insightSummary:
        "Log your first daily check-in to begin comparing real-world execution against the original simulated trajectory.",
    };
  }

  const completedLogs = logs.filter((l) => l.completed).length;
  const completionRatePercent = Math.round((completedLogs / daysLogged) * 100);
  const totalMinutes = logs.reduce((sum, l) => sum + l.minutesSpent, 0);
  const avgDailyHours = totalMinutes / 60 / daysLogged;
  const actualWeeklyHours = Number((avgDailyHours * 7).toFixed(1));
  const hoursVariancePercent = Math.round(
    ((actualWeeklyHours - expectedWeeklyHours) / expectedWeeklyHours) * 100
  );
  const actualTotalMetric = Number(
    logs.reduce((sum, l) => sum + l.metricDelta, 0).toFixed(2)
  );
  const metricProgressPercent = clamp(
    (actualTotalMetric / Math.max(1, experiment.targetMetricValue)) * 100
  );
  const actualFinancialDelta = Number(
    logs.reduce((sum, l) => sum + l.spendOrSaved, 0).toFixed(2)
  );
  const averageEnergy = Number(
    (logs.reduce((sum, l) => sum + l.energyRating, 0) / daysLogged).toFixed(1)
  );

  let alignmentStatus: ExperimentVarianceReport["alignmentStatus"] = "on_track";
  if (completionRatePercent >= 80 && hoursVariancePercent >= 5) {
    alignmentStatus = "ahead";
  } else if (completionRatePercent < 60 || hoursVariancePercent < -25) {
    alignmentStatus = "behind";
  }

  const insightSummary =
    alignmentStatus === "ahead"
      ? `Real-world momentum is outpacing the original simulation (${actualWeeklyHours} hrs/wk actual vs ${expectedWeeklyHours} hrs/wk simulated, ${completionRatePercent}% completion, ${averageEnergy}/5 energy).`
      : alignmentStatus === "on_track"
        ? `Actual pace (${actualWeeklyHours} hrs/wk) closely mirrors your simulated estimate (${expectedWeeklyHours} hrs/wk) with ${completionRatePercent}% consistency.`
        : `Real-world time investment (${actualWeeklyHours} hrs/wk) is trailing the simulated assumption (${expectedWeeklyHours} hrs/wk). Consider revisiting the simulator with lower weekly hours to test a more sustainable cadence.`;

  return {
    daysLogged,
    completionRatePercent,
    actualWeeklyHours,
    expectedWeeklyHours,
    hoursVariancePercent,
    actualTotalMetric,
    targetMetricValue: experiment.targetMetricValue,
    metricProgressPercent,
    actualFinancialDelta,
    expectedBudgetImpact: experiment.simulatedExpectation.expectedBudgetImpact,
    averageEnergy,
    alignmentStatus,
    insightSummary,
  };
}
