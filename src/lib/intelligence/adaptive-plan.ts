import type {
  AdaptivePlanRecommendation,
  DecisionJournalEntry,
  LifeExperiment,
  LifeProfile,
  ProgressMilestone,
  SavingsEntry,
} from "@/types/lifeloop";
import {
  calculateExperimentVariance,
  getWeeklyAvailableHours,
} from "@/lib/scoring/calculator";

/**
 * Inspects real-world user telemetry (experiments, habits, savings, milestones,
 * and decision journal reviews) to propose concrete Adaptive Life Plan updates.
 */
export function generateAdaptiveLifePlan(params: {
  profile: LifeProfile;
  experiments: LifeExperiment[];
  milestones: ProgressMilestone[];
  savingsEntries: SavingsEntry[];
  journalEntries: DecisionJournalEntry[];
}): {
  overallReadinessScore: number;
  planStatus: "accelerating" | "aligned" | "needs_recalibration";
  recommendations: AdaptivePlanRecommendation[];
} {
  const recommendations: AdaptivePlanRecommendation[] = [];
  const { profile, experiments, milestones, savingsEntries, journalEntries } =
    params;

  const weeklyAvailable = getWeeklyAvailableHours(profile);
  const currency = profile.financial.currency || "USD";

  // 1. Analyze active Life Experiments for trailing or accelerating execution
  const activeExperiments = experiments.filter((e) => e.status === "active");
  for (const exp of activeExperiments) {
    const variance = calculateExperimentVariance(exp);
    if (variance.alignmentStatus === "behind") {
      const sustainableWeekly = Math.max(
        3,
        Math.round(Math.max(variance.actualWeeklyHours, 3) * 1.15)
      );
      const suggestedWeekday = Number(
        Math.max(0.5, (sustainableWeekly * 0.65) / 5).toFixed(1)
      );
      const suggestedWeekend = Number(
        Math.max(1, (sustainableWeekly * 0.35) / 2).toFixed(1)
      );
      recommendations.push({
        id: `adapt-trail-${exp.id}`,
        signalType: "experiment_trailing",
        severity: "urgent",
        title: `Recalibrate Weekly Pace for "${exp.title}"`,
        evidenceSummary: `Logged pace (${variance.actualWeeklyHours} hrs/wk, ${variance.completionRatePercent}% consistency) trails the simulated ${variance.expectedWeeklyHours} hrs/wk assumption.`,
        suggestedChange: `Shift your Life Twin weekly capacity to ~${sustainableWeekly} hrs/wk (${suggestedWeekday}h weekdays, ${suggestedWeekend}h weekends) and rerun affected simulations with realistic hours.`,
        expectedImpact:
          "Eliminates silent schedule optimism and boosts 30-day sustainability.",
        applyAction: {
          type: "update_available_time",
          label: `Apply ${sustainableWeekly} hrs/wk to Life Twin`,
          payload: {
            weekdayHours: suggestedWeekday,
            weekendHours: suggestedWeekend,
            preferredWindow: profile.availableTime.preferredWindow,
          },
        },
      });
    } else if (variance.alignmentStatus === "ahead") {
      recommendations.push({
        id: `adapt-ahead-${exp.id}`,
        signalType: "experiment_ahead",
        severity: "info",
        title: `Accelerate Next Milestone After "${exp.title}" Momentum`,
        evidenceSummary: `You are outpacing simulated hours (${variance.actualWeeklyHours} vs ${variance.expectedWeeklyHours} hrs/wk) with ${variance.averageEnergy}/5 average energy.`,
        suggestedChange: `Promote a stretch milestone to capture compounding momentum while energy is high.`,
        expectedImpact:
          "Shortens time-to-competence and validates scaling a hybrid scenario earlier.",
        applyAction: {
          type: "create_milestone",
          label: "Add Accelerated Stretch Milestone",
          payload: {
            title: `Scale-Up Milestone: ${exp.title} Portfolio / Proof of Work`,
            category: "milestone",
            status: "in_progress",
            progressPercent: 25,
            notes: `Auto-proposed after outperforming simulated weekly pace (${variance.actualWeeklyHours} hrs/wk).`,
          },
        },
      });
    }
  }

  // 2. Analyze Habit Completion & Overload
  const habitsCount = profile.habits.length;
  const completedToday = profile.habits.filter((h) => h.completedToday).length;
  const habitPct =
    habitsCount > 0 ? Math.round((completedToday / habitsCount) * 100) : 100;
  if (habitsCount >= 4 && habitPct < 50) {
    recommendations.push({
      id: "adapt-habit-load",
      signalType: "habit_overload",
      severity: "adjust",
      title: "Simplify Daily Routine to Protect Core Focus Block",
      evidenceSummary: `Only ${completedToday}/${habitsCount} habits (${habitPct}%) completed today across ${weeklyAvailable} hrs/wk available capacity.`,
      suggestedChange:
        "Pin 2 keystone daily habits for the next 14 days and store this capacity constraint in AI Digital Twin Memory so simulations avoid over-packed schedules.",
      expectedImpact: "Improves daily execution reliability and reduces burnout risk.",
      applyAction: {
        type: "record_memory",
        label: "Save Constraint to Twin Memory",
        payload: {
          category: "constraint",
          title: "Protect 2-Keystone Habit Cap During Busy Weeks",
          content: `Observed ${habitPct}% completion with ${habitsCount} concurrent habits. Future plans should prioritize at most 2 daily keystone blocks.`,
          importance: 4,
          pinned: true,
          includeInAi: true,
        },
      },
    });
  }

  // 3. Financial Runway Check
  const ledgerNet = savingsEntries.reduce((sum, e) => sum + e.amount, 0);
  const liquidTotal = Math.max(0, profile.financial.currentSavings + ledgerNet);
  const monthlyBurn = Math.max(500, profile.financial.monthlyExpenses || 1200);
  const runwayMonths = Number((liquidTotal / monthlyBurn).toFixed(1));
  if (runwayMonths < 3 && profile.financial.monthlyIncome > 0) {
    const suggestedTarget = Math.max(
      200,
      Math.round(profile.financial.monthlyIncome * 0.2)
    );
    recommendations.push({
      id: "adapt-runway",
      signalType: "runway_buffer",
      severity: "urgent",
      title: "Strengthen Financial Safety Net Before High-Risk Moves",
      evidenceSummary: `Current liquid savings (${currency} ${Math.round(liquidTotal).toLocaleString()}) cover ~${runwayMonths} months of expenses (below the 3-month resilience floor).`,
      suggestedChange: `Set a focused ${currency} ${suggestedTarget.toLocaleString()}/month runway target for the next 90 days before committing to high-variance scenarios.`,
      expectedImpact:
        "Raises Stress-Test resilience and unlocks higher-upside options safely.",
      applyAction: {
        type: "update_savings_target",
        label: `Set ${currency} ${suggestedTarget}/mo Savings Target`,
        payload: {
          monthlySavingsTarget: suggestedTarget,
        },
      },
    });
  }

  // 4. Due Decision Journal Reviews
  const todayStr = new Date().toISOString().slice(0, 10);
  const dueJournals = journalEntries.filter(
    (j) => j.status === "open" && j.reviewDate && j.reviewDate <= todayStr
  );
  if (dueJournals.length > 0) {
    recommendations.push({
      id: `adapt-journal-${dueJournals[0].id}`,
      signalType: "journal_review_due",
      severity: "adjust",
      title: `Decision Checkpoint Due: "${dueJournals[0].title}"`,
      evidenceSummary: `${dueJournals.length} logged decision(s) reached their scheduled review date (${dueJournals[0].reviewDate}).`,
      suggestedChange:
        "Record real-world outcomes and lessons learned in your Decision Journal so your Digital Twin calibrates future simulations.",
      expectedImpact: "Closes the feedback loop between assumptions and real life.",
      applyAction: {
        type: "create_milestone",
        label: "Create Review Checkpoint Milestone",
        payload: {
          title: `Complete Retrospective: ${dueJournals[0].title}`,
          category: "goal",
          status: "in_progress",
          progressPercent: 50,
          notes: "Scheduled decision journal review due.",
        },
      },
    });
  }

  // 5. Fallback proactive optimization if everything is clean
  if (recommendations.length === 0) {
    const completedMilestones = milestones.filter(
      (m) => m.status === "completed"
    ).length;
    recommendations.push({
      id: "adapt-steady-momentum",
      signalType: "skill_momentum",
      severity: "info",
      title: "Execution Aligned — Ready for a 30-Day Stress-Tested Milestone",
      evidenceSummary: `You have ${activeExperiments.length} active experiment(s), ${completedMilestones} completed milestone(s), and ${weeklyAvailable} hrs/wk capacity configured.`,
      suggestedChange:
        "Add a measurable 30-day milestone tied to your top What-If scenario and test it against real-world setbacks in the Simulation Lab.",
      expectedImpact: "Converts planning clarity into verifiable 30-day progress.",
      applyAction: {
        type: "create_milestone",
        label: "Add 30-Day Execution Checkpoint",
        payload: {
          title: "30-Day Reality Check & Portfolio Output",
          category: "learning",
          status: "in_progress",
          progressPercent: 10,
          notes: "Adaptive Life Plan checkpoint.",
        },
      },
    });
  }

  const urgentCount = recommendations.filter((r) => r.severity === "urgent").length;
  const aheadCount = recommendations.filter(
    (r) => r.signalType === "experiment_ahead"
  ).length;

  const planStatus =
    urgentCount > 0
      ? "needs_recalibration"
      : aheadCount > 0
        ? "accelerating"
        : "aligned";

  const overallReadinessScore = Math.max(
    35,
    Math.min(
      98,
      78 - urgentCount * 14 + aheadCount * 8 + Math.min(10, milestones.filter((m) => m.status === "completed").length * 2)
    )
  );

  return {
    overallReadinessScore,
    planStatus,
    recommendations,
  };
}
