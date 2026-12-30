export type StorageMode = "supabase" | "local-dev";
export type AiMode = "live" | "development";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  storageMode: StorageMode;
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field: string;
  status: "completed" | "in_progress" | "planned";
  year: string;
}

export interface SkillItem {
  id: string;
  name: string;
  level: "beginner" | "intermediate" | "advanced" | "expert";
  proficiency: number; // 0-100
  category: string;
}

export interface HabitItem {
  id: string;
  name: string;
  frequency: "daily" | "weekdays" | "weekly";
  minutesPerSession: number;
  streakDays: number;
  completedToday: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  horizon: "short" | "medium" | "long";
  completed: boolean;
  progress: number; // 0-100
}

export interface PriorityWeights {
  financial: number;
  timeBalance: number;
  skillGrowth: number;
  opportunity: number;
  lowRisk: number;
}

export interface AvailableTime {
  weekdayHours: number;
  weekendHours: number;
  preferredWindow: "morning" | "afternoon" | "evening" | "flexible";
}

export interface UserPreferences {
  riskTolerance: "conservative" | "moderate" | "bold";
  learningStyle: "structured" | "hands-on" | "mentored" | "self-paced";
  relocationOpenness: "stay" | "hybrid" | "open";
  priorityWeights: PriorityWeights;
}

/** Sensitive financial fields encrypted server-side using AES-256-GCM */
export interface SensitiveFinancialData {
  currency: string;
  monthlyIncome: number;
  monthlyExpenses: number;
  currentSavings: number;
  monthlySavingsTarget: number;
  debtTotal: number;
  financialNotes: string;
}

export interface LifeProfile {
  id: string;
  userId: string;
  displayName: string;
  currentSituation: string;
  location: string;
  ageRange: string;
  educationHistory: EducationItem[];
  careerSummary: string;
  careerInterests: string[];
  skills: SkillItem[];
  interests: string[];
  personalAmbitions: string[];
  personalGoals: GoalItem[];
  availableTime: AvailableTime;
  habits: HabitItem[];
  preferences: UserPreferences;
  financial: SensitiveFinancialData;
  financialGoalSummary: string;
  avatarStoragePath: string | null;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SimulationVariables {
  horizonMonths: number;
  weeklyHours: number;
  budgetAmount: number;
  riskAppetite: "conservative" | "moderate" | "bold";
  safetyNetMonths: number;
  intensity: "steady" | "balanced" | "intensive";
}

export interface CostBreakdownItem {
  item: string;
  estimatedRange: string;
  notes: string;
}

export interface EstimatedCosts {
  currency: string;
  upfrontMin: number;
  upfrontMax: number;
  monthlyMin: number;
  monthlyMax: number;
  totalEstimated: number;
  breakdown: CostBreakdownItem[];
}

export interface TimeRequirements {
  weeklyHours: number;
  rampUpWeeks: number;
  totalHoursSixMonths: number;
  flexibility: "low" | "medium" | "high";
}

export interface RiskItem {
  title: string;
  severity: "low" | "medium" | "high";
  likelihood: "low" | "medium" | "high";
  mitigation: string;
}

export type TimelineHorizonKey = "current" | "30d" | "90d" | "6m" | "1y" | "5y";

export interface TimelineMilestone {
  horizon: TimelineHorizonKey;
  label: string;
  headline: string;
  actions: string[];
  milestone: string;
  estimatedCumulativeCost: number;
  skillReadinessIndex: number; // 0-100 illustrative index
  uncertaintyNote: string;
}

export interface ScenarioScoringInputs {
  estimatedTotalCost: number;
  weeklyHoursRequired: number;
  requiredSkills: string[];
  riskItems: RiskItem[];
  opportunityBreadth: number; // 1-10
  incomeUpsideFactor: number; // 1-10
  careerTransferability: number; // 1-10
  flexibility: "low" | "medium" | "high";
  requiresRelocation: boolean;
  learningModeMatch: "structured" | "hands-on" | "mentored" | "self-paced";
}

export type ScoreDimensionKey =
  | "estimatedExpenses"
  | "timeInvestment"
  | "requiredSkills"
  | "risks"
  | "potentialOpportunities"
  | "personalAlignment";

export interface ScoreDimensionDetail {
  key: ScoreDimensionKey;
  label: string;
  score: number; // 0-100 normalized
  summaryMetric: string;
  formula: string;
  explanation: string;
  factors: Array<{ name: string; value: string; impact: string }>;
}

export interface ScenarioScoreBreakdown {
  overallFitScore: number; // 0-100 weighted composite
  dimensions: Record<ScoreDimensionKey, ScoreDimensionDetail>;
  weightsApplied: PriorityWeights;
  methodologySummary: string;
}

export interface Scenario {
  id: string;
  simulationId: string;
  userId: string;
  label: string;
  name: string;
  tagline: string;
  summary: string;
  shortTermOutcomes: string[];
  mediumTermPossibilities: string[];
  longTermPossibilities: string[];
  estimatedCosts: EstimatedCosts;
  timeRequirements: TimeRequirements;
  requiredSkills: string[];
  potentialBenefits: string[];
  possibleRisks: RiskItem[];
  importantAssumptions: string[];
  uncertainties: string[];
  timeline: TimelineMilestone[];
  scoringInputs: ScenarioScoringInputs;
  scores: ScenarioScoreBreakdown;
  createdAt: string;
}

export interface Simulation {
  id: string;
  userId: string;
  title: string;
  question: string;
  category: string;
  variables: SimulationVariables;
  profileSnapshot: {
    careerSummary: string;
    availableWeeklyHours: number;
    currency: string;
    riskTolerance: string;
    skillCount: number;
  };
  aiMode: AiMode;
  aiModel: string;
  disclaimer: string;
  scenarios: Scenario[];
  createdAt: string;
  updatedAt: string;
}

export interface SimulatedExpectation {
  expectedWeeklyHours: number;
  expectedBudgetImpact: number;
  expectedSkillGain: number;
  expectedConfidence: number;
  notes: string;
}

export interface LifeExperiment {
  id: string;
  userId: string;
  linkedScenarioId: string | null;
  linkedScenarioName?: string | null;
  title: string;
  category: string;
  description: string;
  durationDays: number;
  targetDailyMinutes: number;
  targetMetricLabel: string;
  targetMetricValue: number;
  targetMetricUnit: string;
  simulatedExpectation: SimulatedExpectation;
  status: "active" | "completed" | "paused" | "abandoned";
  startDate: string;
  logs: ExperimentLog[];
  createdAt: string;
  updatedAt: string;
}

export interface ExperimentLog {
  id: string;
  experimentId: string;
  userId: string;
  logDate: string;
  completed: boolean;
  minutesSpent: number;
  metricDelta: number;
  spendOrSaved: number;
  energyRating: number; // 1-5
  reflection: string;
  createdAt: string;
}

export interface ExperimentVarianceReport {
  daysLogged: number;
  completionRatePercent: number;
  actualWeeklyHours: number;
  expectedWeeklyHours: number;
  hoursVariancePercent: number;
  actualTotalMetric: number;
  targetMetricValue: number;
  metricProgressPercent: number;
  actualFinancialDelta: number;
  expectedBudgetImpact: number;
  averageEnergy: number;
  alignmentStatus: "ahead" | "on_track" | "behind" | "insufficient_data";
  insightSummary: string;
}

export interface AssistantMessageMeta {
  followUpQuestions?: string[];
  tradeoffs?: Array<{ option: string; upside: string; downside: string }>;
  risks?: string[];
  nextSteps?: string[];
  suggestedSimulationPrompt?: string;
  epistemicNote?: string;
}

export interface AiMessage {
  id: string;
  conversationId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
  structuredMeta: AssistantMessageMeta;
  aiMode: AiMode;
  createdAt: string;
}

export interface AiConversation {
  id: string;
  userId: string;
  title: string;
  linkedSimulationId: string | null;
  lastInteractionId: string | null;
  messages: AiMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ProgressMilestone {
  id: string;
  userId: string;
  title: string;
  category: "goal" | "skill" | "learning" | "financial" | "milestone";
  status: "planned" | "in_progress" | "completed";
  progressPercent: number;
  targetDate: string | null;
  completedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsEntry {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  label: string;
  entryDate: string;
  createdAt: string;
}

export interface PrivacySettings {
  userId: string;
  shareProfileWithAi: boolean;
  shareFinancialBandsWithAi: boolean;
  allowScenarioHistoryContext: boolean;
  allowAnonymizedExport: boolean;
  encryptSensitiveFields: boolean;
  publicProfileEnabled: false; // Strictly locked to false — zero public exposure
  lastExportAt: string | null;
  updatedAt: string;
}

export interface DashboardSnapshot {
  profile: LifeProfile;
  stats: {
    goalsCompleted: number;
    totalGoals: number;
    activeHabits: number;
    habitCompletionRate: number;
    skillsCount: number;
    averageSkillProficiency: number;
    totalMoneySaved: number;
    savingsTarget: number;
    learningProgressAvg: number;
    activeExperimentsCount: number;
    simulationsRun: number;
    completedMilestones: number;
  };
  milestones: ProgressMilestone[];
  savingsEntries: SavingsEntry[];
  recentSimulations: Simulation[];
  activeExperiments: LifeExperiment[];
  runtimeStatus: {
    storageMode: StorageMode;
    aiMode: AiMode;
    aiModel: string;
    encryptionActive: boolean;
  };
}

/* ========================================================================== */
/*  LIFELOOP v2 — Intelligence, Memory, Journal, Radar & Calendar Types       */
/* ========================================================================== */

export type TwinMemoryCategory =
  | "decision"
  | "goal"
  | "experiment"
  | "lesson"
  | "constraint"
  | "voice_note";

export interface TwinMemoryItem {
  id: string;
  userId: string;
  category: TwinMemoryCategory;
  title: string;
  content: string;
  sourceType: string;
  sourceId: string | null;
  importance: number; // 1-5
  pinned: boolean;
  includeInAi: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionJournalEntry {
  id: string;
  userId: string;
  linkedSimulationId: string | null;
  linkedScenarioId: string | null;
  title: string;
  decisionMade: string;
  rationale: string;
  expectedOutcome: string;
  assumptions: string[];
  confidenceLevel: number; // 1-100
  reviewDate: string | null;
  status: "open" | "reviewed" | "pivoted";
  actualOutcome: string;
  lessonsLearned: string;
  outcomeRating: number | null; // 1-5
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityItem {
  id: string;
  externalId: string;
  title: string;
  provider: string;
  category: "learning" | "career" | "goal" | "grant" | "freelance" | "community";
  url: string;
  summary: string;
  estimatedCost: string;
  timeCommitment: string;
  matchedSkills: string[];
  relevanceScore: number; // 0-100
  matchReason: string;
  sourceType: "curated" | "connected_feed";
  sourceFeedUrl?: string | null;
  bookmarkStatus?: "saved" | "applied" | "dismissed" | null;
  bookmarkId?: string | null;
}

export interface OpportunityBookmark {
  id: string;
  userId: string;
  externalId: string;
  title: string;
  provider: string;
  category: string;
  url: string;
  summary: string;
  estimatedCost: string;
  timeCommitment: string;
  matchedSkills: string[];
  relevanceScore: number;
  status: "saved" | "applied" | "dismissed";
  sourceFeedUrl: string | null;
  createdAt: string;
}

export interface CalendarEventItem {
  id: string;
  userId: string;
  sourceType: "experiment" | "milestone" | "journal_review" | "timeline" | "custom";
  sourceId: string | null;
  title: string;
  description: string;
  startIso: string;
  durationMinutes: number;
  recurrenceRule: string;
  createdAt: string;
}

export interface MonteCarloAssumptions {
  iterations: number; // 500-5000
  costVolatilityPct: number; // 5-60
  hoursVolatilityPct: number; // 5-50
  opportunityVolatilityPct: number; // 5-50
  externalShockProbabilityPct: number; // 0-50
  targetFitThreshold: number; // 40-90
  seed?: number;
}

export interface MonteCarloScenarioResult {
  scenarioId: string;
  label: string;
  name: string;
  iterations: number;
  scorePercentiles: {
    p10: number;
    p25: number;
    p50: number;
    p75: number;
    p90: number;
    mean: number;
  };
  costPercentiles: {
    p10: number;
    p50: number;
    p90: number;
    currency: string;
  };
  weeklyHoursP50: number;
  weeklyHoursP90: number;
  probabilityAboveThresholdPct: number;
  probabilityWithinBudgetPct: number;
  downsideTailRiskPct: number; // % trials below 45 score
  histogram: Array<{ bucket: string; count: number; pct: number }>;
  assumptionNotes: string[];
}

export interface SensitivityPoint {
  value: number;
  label: string;
  winnerScenarioId: string;
  winnerLabel: string;
  scoresByScenario: Record<string, number>;
}

export interface SensitivitySweepResult {
  variableKey:
    | "budgetAmount"
    | "weeklyHours"
    | "safetyNetMonths"
    | "financialWeight"
    | "opportunityWeight"
    | "lowRiskWeight";
  variableLabel: string;
  unit: string;
  currentValue: number;
  points: SensitivityPoint[];
  tippingPoints: Array<{
    thresholdLabel: string;
    fromScenario: string;
    toScenario: string;
    explanation: string;
  }>;
  maxScoreSwing: number;
}

export interface SensitivityAnalysisReport {
  baselineWinnerId: string;
  baselineWinnerLabel: string;
  sweeps: SensitivitySweepResult[];
  tornadoSummary: Array<{
    variable: string;
    maxSwing: number;
    flipsWinner: boolean;
  }>;
  headlineInsight: string;
}

export interface StressTestConfig {
  incomeDropPct: number; // 0-70
  lostWeeklyHoursPct: number; // 0-60
  unexpectedExpense: number; // 0-50000
  delayMonths: number; // 0-12
  burnoutShock: boolean;
}

export interface StressTestScenarioOutcome {
  scenarioId: string;
  label: string;
  name: string;
  baselineFit: number;
  stressedFit: number;
  fitDelta: number;
  baselineCost: number;
  stressedCost: number;
  runwayMonthsAfterShock: number;
  resilienceTier: "antifragile" | "resilient" | "strained" | "fragile";
  breakingPoints: string[];
  contingencyPlaybook: string[];
}

export interface AdaptivePlanRecommendation {
  id: string;
  signalType:
    | "experiment_trailing"
    | "experiment_ahead"
    | "habit_overload"
    | "runway_buffer"
    | "journal_review_due"
    | "skill_momentum";
  severity: "info" | "adjust" | "urgent";
  title: string;
  evidenceSummary: string;
  suggestedChange: string;
  expectedImpact: string;
  applyAction: {
    type:
      | "update_available_time"
      | "update_savings_target"
      | "create_milestone"
      | "record_memory";
    label: string;
    payload: Record<string, unknown>;
  };
}

