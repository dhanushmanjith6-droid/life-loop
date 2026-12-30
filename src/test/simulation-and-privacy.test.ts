import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateLifeSimulation } from "@/lib/ai/simulation-engine";
import {
  DEFAULT_SIMULATION_VARIABLES,
  createDefaultPrivacySettings,
} from "@/lib/db/defaults";
import {
  deleteSimulation,
  exportAllUserData,
  getOrCreateLifeProfile,
  listSimulations,
  purgeAllUserData,
  saveSimulation,
  updateLifeProfile,
} from "@/lib/db/repository";

const tempDbPath = path.join(
  os.tmpdir(),
  `lifeloop-test-${process.pid}-${Date.now()}.json`
);

describe("Simulation Engine, Encryption at Rest & Privacy Isolation", () => {
  beforeAll(() => {
    process.env.LIFELOOP_DEV_DB_PATH = tempDbPath;
    // Ensure tests run against deterministic local persistence
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  afterAll(() => {
    if (fs.existsSync(tempDbPath)) {
      fs.unlinkSync(tempDbPath);
    }
    delete process.env.LIFELOOP_DEV_DB_PATH;
  });

  it("generates 3 contrasting scenarios with 6-horizon timelines and non-predictive disclaimer", async () => {
    const profile = await getOrCreateLifeProfile("user-alpha", "Aarav");
    const privacy = createDefaultPrivacySettings("user-alpha");

    const sim = await generateLifeSimulation({
      userId: "user-alpha",
      profile,
      privacy,
      question:
        "What happens if I learn programming for 6 months instead of preparing for government exams?",
      category: "career",
      variables: {
        ...DEFAULT_SIMULATION_VARIABLES,
        weeklyHours: 24,
        budgetAmount: 800,
      },
      forceDevMode: true,
    });

    expect(sim.aiMode).toBe("development");
    expect(sim.disclaimer.toLowerCase()).toContain("not guaranteed predictions");
    expect(sim.scenarios).toHaveLength(3);
    expect(sim.scenarios.map((s) => s.label)).toEqual([
      "Scenario A",
      "Scenario B",
      "Scenario C",
    ]);

    for (const sc of sim.scenarios) {
      expect(sc.timeline.map((t) => t.horizon)).toEqual([
        "current",
        "30d",
        "90d",
        "6m",
        "1y",
        "5y",
      ]);
      expect(sc.possibleRisks.length).toBeGreaterThanOrEqual(2);
      expect(sc.importantAssumptions.length).toBeGreaterThanOrEqual(2);
      expect(sc.scores.overallFitScore).toBeGreaterThan(0);
    }
  });

  it("encrypts sensitive financial data on disk and isolates users strictly", async () => {
    await updateLifeProfile("user-alpha", {
      financial: {
        currency: "USD",
        monthlyIncome: 7777,
        monthlyExpenses: 2222,
        currentSavings: 54321,
        monthlySavingsTarget: 1500,
        debtTotal: 0,
        financialNotes: "Confidential bonus reserve 98765",
      },
    });

    // Verify raw file on disk never exposes plaintext sensitive financial numbers/notes
    const rawDisk = fs.readFileSync(tempDbPath, "utf8");
    expect(rawDisk).not.toContain("54321");
    expect(rawDisk).not.toContain("Confidential bonus reserve 98765");
    expect(rawDisk).toContain("llenc:v1:");

    // Save a simulation for user-alpha
    const profileA = await getOrCreateLifeProfile("user-alpha", "Aarav");
    const simA = await generateLifeSimulation({
      userId: "user-alpha",
      profile: profileA,
      privacy: createDefaultPrivacySettings("user-alpha"),
      question: "What if I move to another city next year for a product role?",
      category: "relocation",
      variables: DEFAULT_SIMULATION_VARIABLES,
      forceDevMode: true,
    });
    await saveSimulation(simA);

    // User B cannot see or delete User A's simulation
    const userBSims = await listSimulations("user-beta");
    expect(userBSims).toHaveLength(0);
    const deleteAttemptByB = await deleteSimulation("user-beta", simA.id);
    expect(deleteAttemptByB).toBe(false);

    // User A can export and permanently erase all data
    const exported = await exportAllUserData("user-alpha");
    expect(exported.profile.financial.currentSavings).toBe(54321);
    expect(exported.simulations).toHaveLength(1);
    expect(exported.privacySettings.publicProfileEnabled).toBe(false);

    await purgeAllUserData("user-alpha");
    const afterPurge = await listSimulations("user-alpha");
    expect(afterPurge).toHaveLength(0);
  });
});
