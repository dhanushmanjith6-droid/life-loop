import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateLifeSimulation } from "@/lib/ai/simulation-engine";
import {
  DEFAULT_SIMULATION_VARIABLES,
  createDefaultLifeProfile,
  createDefaultPrivacySettings,
} from "@/lib/db/defaults";
import {
  createJournalEntry,
  createTwinMemory,
  listJournalEntries,
  listTwinMemories,
  purgeAllUserData,
} from "@/lib/db/repository";
import { generateAdaptiveLifePlan } from "@/lib/intelligence/adaptive-plan";
import {
  buildGoogleCalendarUrl,
  buildIcsCalendarDocument,
} from "@/lib/intelligence/calendar-ics";
import { runMonteCarloSimulation } from "@/lib/intelligence/monte-carlo";
import { scoreOpportunitiesForProfile } from "@/lib/intelligence/opportunity-radar";
import { runDecisionSensitivityAnalysis } from "@/lib/intelligence/sensitivity";
import { runWhatIfStressTest } from "@/lib/intelligence/stress-test";
import type { CalendarEventItem, LifeExperiment } from "@/types/lifeloop";

const tempDbPath = path.join(
  os.tmpdir(),
  `lifeloop-v2-test-${process.pid}-${Date.now()}.json`
);

describe("LIFELOOP v2 Advanced Intelligence Engines", () => {
  beforeAll(() => {
    process.env.LIFELOOP_DEV_DB_PATH = tempDbPath;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  afterAll(() => {
    if (fs.existsSync(tempDbPath)) fs.unlinkSync(tempDbPath);
    delete process.env.LIFELOOP_DEV_DB_PATH;
  });

  it("runs reproducible 2,000-trial Monte Carlo simulation with valid P10..P90 uncertainty bands", async () => {
    const profile = createDefaultLifeProfile("u-mc", "Nikhil");
    profile.financial.currentSavings = 6000;
    const sim = await generateLifeSimulation({
      userId: "u-mc",
      profile,
      privacy: createDefaultPrivacySettings("u-mc"),
      question:
        "What happens if I learn programming for 6 months instead of preparing for government exams?",
      category: "career",
      variables: { ...DEFAULT_SIMULATION_VARIABLES, weeklyHours: 22, budgetAmount: 800 },
      forceDevMode: true,
    });

    const mcA = runMonteCarloSimulation({
      scenarios: sim.scenarios,
      profile,
      variables: sim.variables,
      assumptions: { iterations: 2000, seed: 424242 },
    });
    const mcB = runMonteCarloSimulation({
      scenarios: sim.scenarios,
      profile,
      variables: sim.variables,
      assumptions: { iterations: 2000, seed: 424242 },
    });

    expect(mcA).toHaveLength(3);
    expect(mcA[0].scorePercentiles).toEqual(mcB[0].scorePercentiles);
    for (const r of mcA) {
      expect(r.scorePercentiles.p10).toBeLessThanOrEqual(r.scorePercentiles.p25);
      expect(r.scorePercentiles.p25).toBeLessThanOrEqual(r.scorePercentiles.p50);
      expect(r.scorePercentiles.p50).toBeLessThanOrEqual(r.scorePercentiles.p75);
      expect(r.scorePercentiles.p75).toBeLessThanOrEqual(r.scorePercentiles.p90);
      const totalCount = r.histogram.reduce((acc, b) => acc + b.count, 0);
      expect(totalCount).toBe(2000);
    }
  });

  it("runs Decision Sensitivity Analysis and What-If Stress Testing", async () => {
    const profile = createDefaultLifeProfile("u-sens", "Priya");
    profile.financial.monthlyIncome = 4000;
    profile.financial.monthlyExpenses = 2200;
    profile.financial.currentSavings = 5000;

    const sim = await generateLifeSimulation({
      userId: "u-sens",
      profile,
      privacy: createDefaultPrivacySettings("u-sens"),
      question: "What if I move to another city to launch a business?",
      category: "business",
      variables: { ...DEFAULT_SIMULATION_VARIABLES, budgetAmount: 4000, weeklyHours: 16 },
      forceDevMode: true,
    });

    const sensitivity = runDecisionSensitivityAnalysis({
      scenarios: sim.scenarios,
      profile,
      variables: sim.variables,
    });
    expect(sensitivity.sweeps.length).toBe(6);
    expect(sensitivity.tornadoSummary.length).toBe(6);
    expect(sensitivity.headlineInsight.length).toBeGreaterThan(20);

    const stress = runWhatIfStressTest({
      scenarios: sim.scenarios,
      profile,
      variables: sim.variables,
      config: {
        incomeDropPct: 45,
        lostWeeklyHoursPct: 40,
        unexpectedExpense: 3500,
        delayMonths: 6,
        burnoutShock: true,
      },
    });
    expect(stress).toHaveLength(3);
    for (const outcome of stress) {
      expect(outcome.stressedCost).toBeGreaterThan(outcome.baselineCost);
      expect(outcome.stressedFit).toBeLessThanOrEqual(outcome.baselineFit);
      expect(outcome.contingencyPlaybook.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("generates Adaptive Life Plans from trailing experiments and thin financial runway", () => {
    const profile = createDefaultLifeProfile("u-adapt", "Sam");
    profile.financial.monthlyIncome = 3000;
    profile.financial.monthlyExpenses = 2000;
    profile.financial.currentSavings = 1800; // < 1 month runway

    const trailingExp: LifeExperiment = {
      id: "e1",
      userId: "u-adapt",
      linkedScenarioId: null,
      title: "30-Day Coding Challenge",
      category: "skills",
      description: "",
      durationDays: 30,
      targetDailyMinutes: 90,
      targetMetricLabel: "Sessions",
      targetMetricValue: 30,
      targetMetricUnit: "sessions",
      simulatedExpectation: {
        expectedWeeklyHours: 12,
        expectedBudgetImpact: 0,
        expectedSkillGain: 20,
        expectedConfidence: 70,
        notes: "",
      },
      status: "active",
      startDate: "2026-12-01",
      logs: [
        {
          id: "l1",
          experimentId: "e1",
          userId: "u-adapt",
          logDate: "2026-12-02",
          completed: false,
          minutesSpent: 20,
          metricDelta: 0,
          spendOrSaved: 0,
          energyRating: 2,
          reflection: "Exhausted after work",
          createdAt: "2026-12-02T00:00:00Z",
        },
      ],
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    };

    const adaptive = generateAdaptiveLifePlan({
      profile,
      experiments: [trailingExp],
      milestones: [],
      savingsEntries: [],
      journalEntries: [],
    });

    expect(adaptive.planStatus).toBe("needs_recalibration");
    expect(
      adaptive.recommendations.some((r) => r.signalType === "experiment_trailing")
    ).toBe(true);
    expect(
      adaptive.recommendations.some((r) => r.signalType === "runway_buffer")
    ).toBe(true);
  });

  it("scores Opportunity Radar items by Life Twin skills and exports valid RFC 5545 ICS calendar", () => {
    const profile = createDefaultLifeProfile("u-opp", "Elena");
    profile.skills = [
      { id: "s1", name: "TypeScript", level: "intermediate", proficiency: 65, category: "Tech" },
      { id: "s2", name: "Python", level: "beginner", proficiency: 40, category: "Tech" },
    ];
    profile.careerInterests = ["AI Engineering", "Full-Stack Software"];

    const ranked = scoreOpportunitiesForProfile({
      profile,
      simulations: [],
      bookmarks: [],
    });
    expect(ranked.length).toBeGreaterThanOrEqual(5);
    expect(ranked[0].relevanceScore).toBeGreaterThanOrEqual(ranked[ranked.length - 1].relevanceScore);

    const sampleEvent: CalendarEventItem = {
      id: "evt-1",
      userId: "u-opp",
      sourceType: "experiment",
      sourceId: "exp-1",
      title: "30-Day Coding Block",
      description: "Build TypeScript module",
      startIso: "2026-12-31T19:00:00.000Z",
      durationMinutes: 60,
      recurrenceRule: "FREQ=DAILY;COUNT=30",
      createdAt: "2026-12-30T00:00:00.000Z",
    };
    const ics = buildIcsCalendarDocument([sampleEvent]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:30-Day Coding Block");
    expect(ics).toContain("RRULE:FREQ=DAILY;COUNT=30");
    expect(ics).toContain("END:VCALENDAR");

    const gcalUrl = buildGoogleCalendarUrl(sampleEvent);
    expect(gcalUrl).toContain("https://calendar.google.com/calendar/render");
  });

  it("persists AI Twin Memories and Decision Journal entries with user isolation and purge", async () => {
    const now = new Date().toISOString();
    await createTwinMemory({
      id: "mem-1",
      userId: "user-iso-1",
      category: "voice_note",
      title: "Protect weekends",
      content: "Never commit more than 4 hours on Sundays.",
      sourceType: "voice_assistant",
      sourceId: null,
      importance: 5,
      pinned: true,
      includeInAi: true,
      createdAt: now,
      updatedAt: now,
    });
    await createJournalEntry({
      id: "j-1",
      userId: "user-iso-1",
      linkedSimulationId: null,
      linkedScenarioId: null,
      title: "Hybrid Track Test",
      decisionMade: "Run 30-day coding challenge before quitting exam prep",
      rationale: "Reversible low-regret test",
      expectedOutcome: "Clarity on coding enjoyment",
      assumptions: ["1 hr/day available"],
      confidenceLevel: 75,
      reviewDate: "2027-01-30",
      status: "open",
      actualOutcome: "",
      lessonsLearned: "",
      outcomeRating: null,
      createdAt: now,
      updatedAt: now,
    });

    expect(await listTwinMemories("user-iso-1")).toHaveLength(1);
    expect(await listTwinMemories("user-iso-2")).toHaveLength(0);
    expect(await listJournalEntries("user-iso-1")).toHaveLength(1);
    expect(await listJournalEntries("user-iso-2")).toHaveLength(0);

    await purgeAllUserData("user-iso-1");
    expect(await listTwinMemories("user-iso-1")).toHaveLength(0);
    expect(await listJournalEntries("user-iso-1")).toHaveLength(0);
  });
});
