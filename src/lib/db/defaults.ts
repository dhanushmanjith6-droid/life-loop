import type {
  LifeProfile,
  PrivacySettings,
  SensitiveFinancialData,
  SimulationVariables,
} from "@/types/lifeloop";

export const SIMULATION_DISCLAIMER =
  "LIFELOOP scenarios illustrate possible trajectories grounded in your stated inputs, constraints, and assumptions. They are exploratory decision aids—not guaranteed predictions of the future.";

export const DEFAULT_FINANCIAL_DATA: SensitiveFinancialData = {
  currency: "USD",
  monthlyIncome: 0,
  monthlyExpenses: 0,
  currentSavings: 0,
  monthlySavingsTarget: 300,
  debtTotal: 0,
  financialNotes: "",
};

export const DEFAULT_SIMULATION_VARIABLES: SimulationVariables = {
  horizonMonths: 12,
  weeklyHours: 14,
  budgetAmount: 1200,
  riskAppetite: "moderate",
  safetyNetMonths: 3,
  intensity: "balanced",
};

export function createDefaultLifeProfile(
  userId: string,
  displayName: string
): LifeProfile {
  const now = new Date().toISOString();
  return {
    id: globalThis.crypto.randomUUID(),
    userId,
    displayName: displayName || "Explorer",
    currentSituation: "",
    location: "",
    ageRange: "22-29",
    educationHistory: [],
    careerSummary: "",
    careerInterests: [],
    skills: [],
    interests: [],
    personalAmbitions: [],
    personalGoals: [],
    availableTime: {
      weekdayHours: 2.5,
      weekendHours: 6,
      preferredWindow: "evening",
    },
    habits: [
      {
        id: "habit-focus",
        name: "Deep focus block (45 min)",
        frequency: "daily",
        minutesPerSession: 45,
        streakDays: 0,
        completedToday: false,
      },
      {
        id: "habit-reflection",
        name: "Weekly decision review",
        frequency: "weekly",
        minutesPerSession: 20,
        streakDays: 0,
        completedToday: false,
      },
    ],
    preferences: {
      riskTolerance: "moderate",
      learningStyle: "hands-on",
      relocationOpenness: "open",
      priorityWeights: {
        financial: 25,
        timeBalance: 20,
        skillGrowth: 20,
        opportunity: 20,
        lowRisk: 15,
      },
    },
    financial: { ...DEFAULT_FINANCIAL_DATA },
    financialGoalSummary: "",
    avatarStoragePath: null,
    onboardingCompleted: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultPrivacySettings(userId: string): PrivacySettings {
  return {
    userId,
    shareProfileWithAi: true,
    shareFinancialBandsWithAi: true,
    allowScenarioHistoryContext: true,
    allowAnonymizedExport: false,
    encryptSensitiveFields: true,
    publicProfileEnabled: false,
    lastExportAt: null,
    updatedAt: new Date().toISOString(),
  };
}

export interface WhatIfPreset {
  id: string;
  title: string;
  category:
    | "career"
    | "skills"
    | "relocation"
    | "business"
    | "finance"
    | "education"
    | "freelancing";
  question: string;
  suggestedVariables: Partial<SimulationVariables>;
}

export const WHAT_IF_PRESETS: WhatIfPreset[] = [
  {
    id: "gov-vs-coding",
    title: "Programming vs. Government Exams",
    category: "career",
    question:
      "What happens if I learn programming for 6 months instead of preparing for government exams?",
    suggestedVariables: {
      horizonMonths: 12,
      weeklyHours: 25,
      budgetAmount: 600,
      riskAppetite: "moderate",
      intensity: "intensive",
    },
  },
  {
    id: "move-city",
    title: "Move to Another City",
    category: "relocation",
    question:
      "What if I move to a major tech and business hub city next quarter for stronger career opportunities?",
    suggestedVariables: {
      horizonMonths: 24,
      weeklyHours: 10,
      budgetAmount: 4500,
      riskAppetite: "moderate",
      safetyNetMonths: 4,
    },
  },
  {
    id: "start-business",
    title: "Start a Micro-Business",
    category: "business",
    question:
      "What if I launch a bootstrapped digital product or service business while protecting my financial runway?",
    suggestedVariables: {
      horizonMonths: 18,
      weeklyHours: 18,
      budgetAmount: 3000,
      riskAppetite: "bold",
      safetyNetMonths: 6,
    },
  },
  {
    id: "career-switch",
    title: "Change Career Track",
    category: "career",
    question:
      "What if I transition from my current role into AI product engineering or data analytics over the next 9 months?",
    suggestedVariables: {
      horizonMonths: 18,
      weeklyHours: 15,
      budgetAmount: 1500,
      riskAppetite: "moderate",
    },
  },
  {
    id: "learn-skill",
    title: "Master a High-Leverage Skill",
    category: "skills",
    question:
      "What if I dedicate 10 hours a week for 6 months to mastering full-stack engineering and applied AI?",
    suggestedVariables: {
      horizonMonths: 12,
      weeklyHours: 10,
      budgetAmount: 400,
      riskAppetite: "conservative",
    },
  },
  {
    id: "monthly-savings",
    title: "Automated Monthly Savings Plan",
    category: "finance",
    question:
      "What if I cut discretionary spending and invest a fixed percentage of my income every month for 5 years?",
    suggestedVariables: {
      horizonMonths: 60,
      weeklyHours: 3,
      budgetAmount: 500,
      riskAppetite: "conservative",
    },
  },
  {
    id: "study-abroad",
    title: "Study Abroad (Graduate Degree)",
    category: "education",
    question:
      "What if I apply for a master's program abroad next year versus upskilling locally while working?",
    suggestedVariables: {
      horizonMonths: 36,
      weeklyHours: 14,
      budgetAmount: 18000,
      riskAppetite: "moderate",
      safetyNetMonths: 6,
    },
  },
  {
    id: "start-freelancing",
    title: "Start Freelancing Part-Time",
    category: "freelancing",
    question:
      "What if I build a part-time freelancing practice on evenings and weekends before deciding to go independent?",
    suggestedVariables: {
      horizonMonths: 12,
      weeklyHours: 12,
      budgetAmount: 350,
      riskAppetite: "moderate",
    },
  },
];

export interface ExperimentTemplate {
  id: string;
  title: string;
  category: string;
  description: string;
  durationDays: number;
  targetDailyMinutes: number;
  targetMetricLabel: string;
  targetMetricValue: number;
  targetMetricUnit: string;
  expectedWeeklyHours: number;
  expectedBudgetImpact: number;
  expectedSkillGain: number;
}

export const EXPERIMENT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: "coding-30",
    title: "30-Day Coding Challenge",
    category: "skills",
    description:
      "Ship real code every day for 30 days to test whether daily software engineering energizes you and fits your schedule.",
    durationDays: 30,
    targetDailyMinutes: 60,
    targetMetricLabel: "Focused coding sessions",
    targetMetricValue: 30,
    targetMetricUnit: "sessions",
    expectedWeeklyHours: 7,
    expectedBudgetImpact: 0,
    expectedSkillGain: 18,
  },
  {
    id: "reading-21",
    title: "21-Day Reading Challenge",
    category: "learning",
    description:
      "Read 25 pages daily from career, finance, or technical books and capture 3 key takeaways each evening.",
    durationDays: 21,
    targetDailyMinutes: 35,
    targetMetricLabel: "Pages read",
    targetMetricValue: 525,
    targetMetricUnit: "pages",
    expectedWeeklyHours: 4,
    expectedBudgetImpact: -30,
    expectedSkillGain: 12,
  },
  {
    id: "savings-30",
    title: "Monthly Savings Challenge",
    category: "finance",
    description:
      "Track every discretionary purchase and transfer avoided expenses into a dedicated runway account for 30 days.",
    durationDays: 30,
    targetDailyMinutes: 15,
    targetMetricLabel: "Amount saved",
    targetMetricValue: 400,
    targetMetricUnit: "USD",
    expectedWeeklyHours: 1.75,
    expectedBudgetImpact: 400,
    expectedSkillGain: 10,
  },
  {
    id: "fitness-30",
    title: "Daily Fitness Routine",
    category: "health",
    description:
      "Commit to 40 minutes of structured movement daily to test how higher physical energy improves decision stamina.",
    durationDays: 30,
    targetDailyMinutes: 40,
    targetMetricLabel: "Workouts completed",
    targetMetricValue: 26,
    targetMetricUnit: "workouts",
    expectedWeeklyHours: 4.5,
    expectedBudgetImpact: -25,
    expectedSkillGain: 14,
  },
  {
    id: "communication-21",
    title: "Communication Improvement Challenge",
    category: "communication",
    description:
      "Practice structured storytelling, mock interviews, or concise 3-minute recorded explanations daily for 21 days.",
    durationDays: 21,
    targetDailyMinutes: 25,
    targetMetricLabel: "Practice reps",
    targetMetricValue: 21,
    targetMetricUnit: "reps",
    expectedWeeklyHours: 3,
    expectedBudgetImpact: 0,
    expectedSkillGain: 16,
  },
];
