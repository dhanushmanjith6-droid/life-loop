import { z } from "zod";

export const registerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 characters).")
    .max(80, "Name must be 80 characters or fewer."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

export const educationItemSchema = z.object({
  id: z.string().min(1),
  institution: z.string().trim().min(1).max(120),
  degree: z.string().trim().min(1).max(120),
  field: z.string().trim().max(120).default(""),
  status: z.enum(["completed", "in_progress", "planned"]),
  year: z.string().trim().max(20).default(""),
});

export const skillItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  level: z.enum(["beginner", "intermediate", "advanced", "expert"]),
  proficiency: z.number().min(0).max(100),
  category: z.string().trim().max(60).default("General"),
});

export const habitItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  frequency: z.enum(["daily", "weekdays", "weekly"]),
  minutesPerSession: z.number().min(5).max(480),
  streakDays: z.number().min(0).max(3650).default(0),
  completedToday: z.boolean().default(false),
});

export const goalItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(140),
  horizon: z.enum(["short", "medium", "long"]),
  completed: z.boolean().default(false),
  progress: z.number().min(0).max(100).default(0),
});

export const priorityWeightsSchema = z.object({
  financial: z.number().min(0).max(100),
  timeBalance: z.number().min(0).max(100),
  skillGrowth: z.number().min(0).max(100),
  opportunity: z.number().min(0).max(100),
  lowRisk: z.number().min(0).max(100),
});

export const financialDataSchema = z.object({
  currency: z.string().trim().min(3).max(6).default("USD"),
  monthlyIncome: z.number().min(0).max(10_000_000).default(0),
  monthlyExpenses: z.number().min(0).max(10_000_000).default(0),
  currentSavings: z.number().min(0).max(100_000_000).default(0),
  monthlySavingsTarget: z.number().min(0).max(10_000_000).default(0),
  debtTotal: z.number().min(0).max(100_000_000).default(0),
  financialNotes: z.string().max(1000).default(""),
});

export const lifeProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  currentSituation: z.string().trim().max(1200).optional(),
  location: z.string().trim().max(120).optional(),
  ageRange: z.string().trim().max(40).optional(),
  educationHistory: z.array(educationItemSchema).max(20).optional(),
  careerSummary: z.string().trim().max(600).optional(),
  careerInterests: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  skills: z.array(skillItemSchema).max(40).optional(),
  interests: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  personalAmbitions: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  personalGoals: z.array(goalItemSchema).max(30).optional(),
  availableTime: z
    .object({
      weekdayHours: z.number().min(0).max(16),
      weekendHours: z.number().min(0).max(16),
      preferredWindow: z.enum(["morning", "afternoon", "evening", "flexible"]),
    })
    .optional(),
  habits: z.array(habitItemSchema).max(30).optional(),
  preferences: z
    .object({
      riskTolerance: z.enum(["conservative", "moderate", "bold"]),
      learningStyle: z.enum(["structured", "hands-on", "mentored", "self-paced"]),
      relocationOpenness: z.enum(["stay", "hybrid", "open"]),
      priorityWeights: priorityWeightsSchema,
    })
    .optional(),
  financial: financialDataSchema.optional(),
  financialGoalSummary: z.string().trim().max(600).optional(),
  onboardingCompleted: z.boolean().optional(),
});

export const simulationVariablesSchema = z.object({
  horizonMonths: z.number().min(3).max(60).default(12),
  weeklyHours: z.number().min(2).max(60).default(12),
  budgetAmount: z.number().min(0).max(500_000).default(1000),
  riskAppetite: z.enum(["conservative", "moderate", "bold"]).default("moderate"),
  safetyNetMonths: z.number().min(0).max(36).default(3),
  intensity: z.enum(["steady", "balanced", "intensive"]).default("balanced"),
});

export const createSimulationSchema = z.object({
  question: z
    .string()
    .trim()
    .min(10, "Describe your decision or What-If question in at least 10 characters.")
    .max(800, "Please keep your question under 800 characters."),
  category: z
    .enum([
      "career",
      "skills",
      "relocation",
      "business",
      "finance",
      "education",
      "freelancing",
      "custom",
    ])
    .default("custom"),
  variables: simulationVariablesSchema.default({}),
  forceDevMode: z.boolean().optional(),
});

export const createExperimentSchema = z.object({
  linkedScenarioId: z.string().nullable().optional(),
  title: z.string().trim().min(3).max(120),
  category: z.string().trim().min(2).max(60).default("custom"),
  description: z.string().trim().max(600).default(""),
  durationDays: z.number().int().min(3).max(365),
  targetDailyMinutes: z.number().int().min(0).max(480).default(45),
  targetMetricLabel: z.string().trim().min(1).max(80).default("Sessions"),
  targetMetricValue: z.number().min(1).max(1_000_000).default(30),
  targetMetricUnit: z.string().trim().min(1).max(40).default("sessions"),
  simulatedExpectation: z
    .object({
      expectedWeeklyHours: z.number().min(0).max(80).default(5),
      expectedBudgetImpact: z.number().min(-1_000_000).max(1_000_000).default(0),
      expectedSkillGain: z.number().min(0).max(100).default(15),
      expectedConfidence: z.number().min(0).max(100).default(70),
      notes: z.string().max(400).default(""),
    })
    .optional(),
});

export const createExperimentLogSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completed: z.boolean().default(true),
  minutesSpent: z.number().int().min(0).max(1440).default(30),
  metricDelta: z.number().min(-1_000_000).max(1_000_000).default(1),
  spendOrSaved: z.number().min(-1_000_000).max(1_000_000).default(0),
  energyRating: z.number().int().min(1).max(5).default(4),
  reflection: z.string().trim().max(800).default(""),
});

export const assistantMessageSchema = z.object({
  conversationId: z.string().nullable().optional(),
  linkedSimulationId: z.string().nullable().optional(),
  message: z
    .string()
    .trim()
    .min(2, "Please write a message or question.")
    .max(2000, "Message is too long (max 2000 characters)."),
  forceDevMode: z.boolean().optional(),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(140),
  category: z.enum(["goal", "skill", "learning", "financial", "milestone"]),
  status: z.enum(["planned", "in_progress", "completed"]).default("in_progress"),
  progressPercent: z.number().int().min(0).max(100).default(0),
  targetDate: z.string().nullable().optional(),
  notes: z.string().trim().max(500).default(""),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  status: z.enum(["planned", "in_progress", "completed"]).optional(),
  progressPercent: z.number().int().min(0).max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const createSavingsEntrySchema = z.object({
  amount: z.number().min(-1_000_000).max(10_000_000).refine((v) => v !== 0, {
    message: "Amount cannot be zero.",
  }),
  currency: z.string().trim().min(3).max(6).default("USD"),
  label: z.string().trim().min(2).max(120),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const privacySettingsUpdateSchema = z.object({
  shareProfileWithAi: z.boolean().optional(),
  shareFinancialBandsWithAi: z.boolean().optional(),
  allowScenarioHistoryContext: z.boolean().optional(),
  allowAnonymizedExport: z.boolean().optional(),
  encryptSensitiveFields: z.boolean().optional(),
});

export const deleteAccountSchema = z.object({
  confirmationPhrase: z.literal("DELETE MY LIFELOOP DATA", {
    errorMap: () => ({
      message: 'Please type "DELETE MY LIFELOOP DATA" exactly to confirm.',
    }),
  }),
});

/* -------------------------------------------------------------------------- */
/*  v2 Intelligence, Memory, Journal, Radar & Calendar Schemas                */
/* -------------------------------------------------------------------------- */

export const createMemorySchema = z.object({
  category: z
    .enum(["decision", "goal", "experiment", "lesson", "constraint", "voice_note"])
    .default("lesson"),
  title: z.string().trim().min(2).max(140),
  content: z.string().trim().min(4).max(1500),
  sourceType: z.string().trim().max(40).default("manual"),
  sourceId: z.string().nullable().optional(),
  importance: z.number().int().min(1).max(5).default(3),
  pinned: z.boolean().default(false),
  includeInAi: z.boolean().default(true),
});

export const updateMemorySchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  content: z.string().trim().min(4).max(1500).optional(),
  category: z
    .enum(["decision", "goal", "experiment", "lesson", "constraint", "voice_note"])
    .optional(),
  importance: z.number().int().min(1).max(5).optional(),
  pinned: z.boolean().optional(),
  includeInAi: z.boolean().optional(),
});

export const createJournalEntrySchema = z.object({
  linkedSimulationId: z.string().nullable().optional(),
  linkedScenarioId: z.string().nullable().optional(),
  title: z.string().trim().min(3).max(150),
  decisionMade: z.string().trim().min(3).max(600),
  rationale: z.string().trim().min(3).max(1500),
  expectedOutcome: z.string().trim().max(1000).default(""),
  assumptions: z.array(z.string().trim().min(1).max(240)).max(10).default([]),
  confidenceLevel: z.number().int().min(1).max(100).default(65),
  reviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  saveToMemory: z.boolean().optional().default(true),
});

export const updateJournalEntrySchema = z.object({
  status: z.enum(["open", "reviewed", "pivoted"]).optional(),
  actualOutcome: z.string().trim().max(1500).optional(),
  lessonsLearned: z.string().trim().max(1500).optional(),
  outcomeRating: z.number().int().min(1).max(5).nullable().optional(),
  saveLessonToMemory: z.boolean().optional(),
});

export const intelligenceAnalyzeSchema = z.object({
  simulationId: z.string().min(1),
  monteCarlo: z
    .object({
      iterations: z.number().int().min(500).max(5000).default(2500),
      costVolatilityPct: z.number().min(5).max(60).default(22),
      hoursVolatilityPct: z.number().min(5).max(50).default(18),
      opportunityVolatilityPct: z.number().min(5).max(50).default(20),
      externalShockProbabilityPct: z.number().min(0).max(50).default(15),
      targetFitThreshold: z.number().min(40).max(90).default(70),
      seed: z.number().int().optional(),
    })
    .optional(),
  stressTest: z
    .object({
      incomeDropPct: z.number().min(0).max(70).default(30),
      lostWeeklyHoursPct: z.number().min(0).max(60).default(30),
      unexpectedExpense: z.number().min(0).max(50000).default(2000),
      delayMonths: z.number().int().min(0).max(12).default(4),
      burnoutShock: z.boolean().default(false),
    })
    .optional(),
});

export const createOpportunityBookmarkSchema = z.object({
  externalId: z.string().min(1).max(120),
  title: z.string().trim().min(2).max(160),
  provider: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(40).default("learning"),
  url: z.string().trim().max(400).default(""),
  summary: z.string().trim().max(800).default(""),
  estimatedCost: z.string().trim().max(80).default("Free"),
  timeCommitment: z.string().trim().max(80).default("Flexible"),
  matchedSkills: z.array(z.string().trim().max(80)).max(10).default([]),
  relevanceScore: z.number().int().min(0).max(100).default(75),
  status: z.enum(["saved", "applied", "dismissed"]).default("saved"),
  sourceFeedUrl: z.string().nullable().optional(),
  addAsMilestone: z.boolean().optional(),
});

export const createCalendarEventSchema = z.object({
  sourceType: z
    .enum(["experiment", "milestone", "journal_review", "timeline", "custom"])
    .default("custom"),
  sourceId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1000).default(""),
  startIso: z.string().min(10),
  durationMinutes: z.number().int().min(5).max(720).default(45),
  recurrenceRule: z.string().trim().max(120).default(""),
});

