import crypto from "node:crypto";
import { z } from "zod";
import type {
  AiMode,
  LifeProfile,
  PrivacySettings,
  Scenario,
  Simulation,
  SimulationVariables,
  TimelineHorizonKey,
  TimelineMilestone,
  TwinMemoryItem,
} from "@/types/lifeloop";
import { SIMULATION_DISCLAIMER } from "@/lib/db/defaults";
import {
  calculateScenarioScores,
  getWeeklyAvailableHours,
} from "@/lib/scoring/calculator";
import {
  getActiveAiModel,
  getRuntimeAiMode,
} from "@/lib/supabase/config";
import { callGeminiStructured } from "./gemini-client";

const aiRiskSchema = z.object({
  title: z.string().min(2),
  severity: z.enum(["low", "medium", "high"]),
  likelihood: z.enum(["low", "medium", "high"]),
  mitigation: z.string().min(2),
});

const aiTimelineMilestoneSchema = z.object({
  horizon: z.enum(["current", "30d", "90d", "6m", "1y", "5y"]),
  label: z.string().min(2),
  headline: z.string().min(2),
  actions: z.array(z.string()).min(1).max(5),
  milestone: z.string().min(2),
  estimatedCumulativeCost: z.number().min(0),
  skillReadinessIndex: z.number().min(0).max(100),
  uncertaintyNote: z.string().min(2),
});

const aiScenarioSchema = z.object({
  label: z.string().min(2),
  name: z.string().min(2),
  tagline: z.string().min(2),
  summary: z.string().min(10),
  shortTermOutcomes: z.array(z.string()).min(2).max(5),
  mediumTermPossibilities: z.array(z.string()).min(2).max(5),
  longTermPossibilities: z.array(z.string()).min(2).max(5),
  estimatedCosts: z.object({
    currency: z.string().default("USD"),
    upfrontMin: z.number().min(0),
    upfrontMax: z.number().min(0),
    monthlyMin: z.number().min(0),
    monthlyMax: z.number().min(0),
    totalEstimated: z.number().min(0),
    breakdown: z
      .array(
        z.object({
          item: z.string(),
          estimatedRange: z.string(),
          notes: z.string(),
        })
      )
      .min(1)
      .max(6),
  }),
  timeRequirements: z.object({
    weeklyHours: z.number().min(1).max(80),
    rampUpWeeks: z.number().min(1).max(52),
    totalHoursSixMonths: z.number().min(10),
    flexibility: z.enum(["low", "medium", "high"]),
  }),
  requiredSkills: z.array(z.string()).min(2).max(8),
  potentialBenefits: z.array(z.string()).min(2).max(6),
  possibleRisks: z.array(aiRiskSchema).min(2).max(5),
  importantAssumptions: z.array(z.string()).min(2).max(5),
  uncertainties: z.array(z.string()).min(2).max(5),
  timeline: z.array(aiTimelineMilestoneSchema).length(6),
  scoringInputs: z.object({
    opportunityBreadth: z.number().min(1).max(10),
    incomeUpsideFactor: z.number().min(1).max(10),
    careerTransferability: z.number().min(1).max(10),
    requiresRelocation: z.boolean(),
    learningModeMatch: z.enum([
      "structured",
      "hands-on",
      "mentored",
      "self-paced",
    ]),
  }),
});

const aiSimulationPayloadSchema = z.object({
  title: z.string().min(4),
  scenarios: z.array(aiScenarioSchema).min(3).max(4),
});

type RawAiSimulationPayload = z.infer<typeof aiSimulationPayloadSchema>;

const GEMINI_SIMULATION_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  required: ["title", "scenarios"],
  properties: {
    title: { type: "string" },
    scenarios: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        required: [
          "label",
          "name",
          "tagline",
          "summary",
          "shortTermOutcomes",
          "mediumTermPossibilities",
          "longTermPossibilities",
          "estimatedCosts",
          "timeRequirements",
          "requiredSkills",
          "potentialBenefits",
          "possibleRisks",
          "importantAssumptions",
          "uncertainties",
          "timeline",
          "scoringInputs",
        ],
        properties: {
          label: { type: "string" },
          name: { type: "string" },
          tagline: { type: "string" },
          summary: { type: "string" },
          shortTermOutcomes: { type: "array", items: { type: "string" } },
          mediumTermPossibilities: { type: "array", items: { type: "string" } },
          longTermPossibilities: { type: "array", items: { type: "string" } },
          estimatedCosts: {
            type: "object",
            required: [
              "currency",
              "upfrontMin",
              "upfrontMax",
              "monthlyMin",
              "monthlyMax",
              "totalEstimated",
              "breakdown",
            ],
            properties: {
              currency: { type: "string" },
              upfrontMin: { type: "number" },
              upfrontMax: { type: "number" },
              monthlyMin: { type: "number" },
              monthlyMax: { type: "number" },
              totalEstimated: { type: "number" },
              breakdown: {
                type: "array",
                items: {
                  type: "object",
                  required: ["item", "estimatedRange", "notes"],
                  properties: {
                    item: { type: "string" },
                    estimatedRange: { type: "string" },
                    notes: { type: "string" },
                  },
                },
              },
            },
          },
          timeRequirements: {
            type: "object",
            required: [
              "weeklyHours",
              "rampUpWeeks",
              "totalHoursSixMonths",
              "flexibility",
            ],
            properties: {
              weeklyHours: { type: "number" },
              rampUpWeeks: { type: "number" },
              totalHoursSixMonths: { type: "number" },
              flexibility: { type: "string", enum: ["low", "medium", "high"] },
            },
          },
          requiredSkills: { type: "array", items: { type: "string" } },
          potentialBenefits: { type: "array", items: { type: "string" } },
          possibleRisks: {
            type: "array",
            items: {
              type: "object",
              required: ["title", "severity", "likelihood", "mitigation"],
              properties: {
                title: { type: "string" },
                severity: { type: "string", enum: ["low", "medium", "high"] },
                likelihood: { type: "string", enum: ["low", "medium", "high"] },
                mitigation: { type: "string" },
              },
            },
          },
          importantAssumptions: { type: "array", items: { type: "string" } },
          uncertainties: { type: "array", items: { type: "string" } },
          timeline: {
            type: "array",
            minItems: 6,
            maxItems: 6,
            items: {
              type: "object",
              required: [
                "horizon",
                "label",
                "headline",
                "actions",
                "milestone",
                "estimatedCumulativeCost",
                "skillReadinessIndex",
                "uncertaintyNote",
              ],
              properties: {
                horizon: {
                  type: "string",
                  enum: ["current", "30d", "90d", "6m", "1y", "5y"],
                },
                label: { type: "string" },
                headline: { type: "string" },
                actions: { type: "array", items: { type: "string" } },
                milestone: { type: "string" },
                estimatedCumulativeCost: { type: "number" },
                skillReadinessIndex: { type: "number" },
                uncertaintyNote: { type: "string" },
              },
            },
          },
          scoringInputs: {
            type: "object",
            required: [
              "opportunityBreadth",
              "incomeUpsideFactor",
              "careerTransferability",
              "requiresRelocation",
              "learningModeMatch",
            ],
            properties: {
              opportunityBreadth: { type: "number" },
              incomeUpsideFactor: { type: "number" },
              careerTransferability: { type: "number" },
              requiresRelocation: { type: "boolean" },
              learningModeMatch: {
                type: "string",
                enum: ["structured", "hands-on", "mentored", "self-paced"],
              },
            },
          },
        },
      },
    },
  },
};

function buildProfileContextForAi(
  profile: LifeProfile,
  privacy: PrivacySettings,
  memories: TwinMemoryItem[] = []
): string {
  if (!privacy.shareProfileWithAi) {
    return "User chose not to share detailed personal profile context. Use only the stated What-If question and simulation variables.";
  }

  const lines = [
    `Current Situation: ${profile.currentSituation || "Not specified"}`,
    `Location: ${profile.location || "Not specified"}`,
    `Career Summary: ${profile.careerSummary || "Not specified"}`,
    `Career Interests: ${profile.careerInterests.join(", ") || "Open"}`,
    `Existing Skills: ${profile.skills.map((s) => `${s.name} (${s.level}, ${s.proficiency}/100)`).join(", ") || "None listed"}`,
    `Available Time: ${profile.availableTime.weekdayHours}h/weekday, ${profile.availableTime.weekendHours}h/weekend (${getWeeklyAvailableHours(profile)}h/week total)`,
    `Preferences: Risk=${profile.preferences.riskTolerance}, Learning=${profile.preferences.learningStyle}, Relocation=${profile.preferences.relocationOpenness}`,
    `Personal Ambitions: ${profile.personalAmbitions.join("; ") || "Growth & stability"}`,
  ];

  if (privacy.shareFinancialBandsWithAi) {
    const fin = profile.financial;
    lines.push(
      `Financial Context (${fin.currency}): Savings=${fin.currentSavings}, Monthly Income=${fin.monthlyIncome}, Monthly Expenses=${fin.monthlyExpenses}, Monthly Savings Target=${fin.monthlySavingsTarget}, Goal=${profile.financialGoalSummary || "Build stability"}`
    );
  } else {
    lines.push("Financial details withheld by user privacy settings.");
  }

  const activeMemories = memories.filter((m) => m.includeInAi).slice(0, 8);
  if (activeMemories.length > 0) {
    lines.push(
      `AI Digital Twin Memories (User-Approved):\n${activeMemories
        .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
        .join("\n")}`
    );
  }

  return lines.join("\n");
}

function buildTimeline(
  baseCost: number,
  baseSkillStart: number,
  skillGrowthSpan: number,
  spec: Array<{
    horizon: TimelineHorizonKey;
    label: string;
    headline: string;
    actions: string[];
    milestone: string;
    costFraction: number;
    uncertaintyNote: string;
  }>
): TimelineMilestone[] {
  return spec.map((step, index) => ({
    horizon: step.horizon,
    label: step.label,
    headline: step.headline,
    actions: step.actions,
    milestone: step.milestone,
    estimatedCumulativeCost: Math.round(baseCost * step.costFraction),
    skillReadinessIndex: Math.min(
      96,
      Math.round(baseSkillStart + (skillGrowthSpan * index) / 5)
    ),
    uncertaintyNote: step.uncertaintyNote,
  }));
}

/**
 * Rich, Life-Twin-aware deterministic Development Mode simulation generator.
 * Activated transparently when AI credentials are unavailable or Dev Mode is requested.
 */
export function buildDevelopmentSimulationPayload(
  question: string,
  category: string,
  profile: LifeProfile,
  variables: SimulationVariables
): RawAiSimulationPayload {
  const lower = question.toLowerCase();
  const currency = profile.financial.currency || "USD";
  const intensityFactor =
    variables.intensity === "intensive"
      ? 1.25
      : variables.intensity === "steady"
        ? 0.8
        : 1.0;
  const hrs = Math.max(4, Math.round(variables.weeklyHours * intensityFactor));
  const budget = Math.max(200, variables.budgetAmount);
  const horizon = variables.horizonMonths;
  const baseSkill =
    profile.skills.length > 0
      ? Math.round(
          profile.skills.reduce((s, k) => s + k.proficiency, 0) /
            profile.skills.length
        )
      : 35;

  // Tailored flagship archetype: Government Exams vs Programming
  const isGovVsCode =
    (lower.includes("government") || lower.includes("exam")) &&
    (lower.includes("program") || lower.includes("coding") || lower.includes("software"));

  if (isGovVsCode) {
    const costA = Math.round(budget * 0.85 + 320);
    const costB = Math.round(budget * 0.65 + 240);
    const costC = Math.round(budget * 1.05 + 390);
    return {
      title: "Government Exams vs. 6-Month Programming Track",
      scenarios: [
        {
          label: "Scenario A",
          name: "Continue Government Exam Preparation",
          tagline: "Deep syllabus mastery targeting high-stability public sector roles",
          summary: `Focuses ${hrs} hrs/week exclusively on structured exam preparation, timed mock tests, and past-paper analysis over ${horizon} months. Maximizes exam competitiveness while deferring private-sector technical portfolio building.`,
          shortTermOutcomes: [
            "Complete foundational syllabus mapping and weekly timed mock test cadence.",
            "Establish benchmark percentile scores across quantitative, reasoning, and general awareness sections.",
            "Identify weak scoring topics early before official exam registration windows.",
          ],
          mediumTermPossibilities: [
            "Potential qualification for tier-1/preliminary exam stages if mock scores stay in the top competitive band.",
            "High structured discipline, though marketable private-sector skills remain mostly unchanged if cutoffs are missed.",
          ],
          longTermPossibilities: [
            "Possible appointment to a stable public-sector role with structured progression and pension/benefits.",
            "Alternative possibility: needing a second or third exam cycle, which carries opportunity cost in career years.",
          ],
          estimatedCosts: {
            currency,
            upfrontMin: Math.round(costA * 0.35),
            upfrontMax: Math.round(costA * 0.55),
            monthlyMin: Math.round((costA * 0.4) / Math.max(6, horizon)),
            monthlyMax: Math.round((costA * 0.7) / Math.max(6, horizon)),
            totalEstimated: costA,
            breakdown: [
              {
                item: "Test series & standard study materials",
                estimatedRange: `${currency} ${Math.round(costA * 0.45)}-${Math.round(costA * 0.6)}`,
                notes: "Mock exams, previous papers, and revision notes",
              },
              {
                item: "Coaching or peer study groups",
                estimatedRange: `${currency} ${Math.round(costA * 0.25)}-${Math.round(costA * 0.4)}`,
                notes: "Optional guided classes or mentorship",
              },
              {
                item: "Exam registration & travel fees",
                estimatedRange: `${currency} ${Math.round(costA * 0.1)}-${Math.round(costA * 0.2)}`,
                notes: "Application fees and test center logistics",
              },
            ],
          },
          timeRequirements: {
            weeklyHours: hrs,
            rampUpWeeks: 3,
            totalHoursSixMonths: hrs * 26,
            flexibility: "low",
          },
          requiredSkills: [
            "Quantitative Aptitude",
            "Analytical Reasoning",
            "Structured Revision",
            "Timed Exam Strategy",
            "General Awareness",
          ],
          potentialBenefits: [
            "Clear, well-defined syllabus and objective evaluation milestones.",
            "Long-term job security and predictable career structure if selected.",
            "Low capital requirement compared to degrees or starting a business.",
          ],
          possibleRisks: [
            {
              title: "Binary selection outcome & intense competition",
              severity: "high",
              likelihood: "high",
              mitigation:
                "Set an explicit cutoff checkpoint at 6 months based on mock-test percentiles.",
            },
            {
              title: "Narrow skill transferability outside exam cycles",
              severity: "medium",
              likelihood: "medium",
              mitigation:
                "Maintain a light digital-literacy or data-analysis side routine.",
            },
            {
              title: "Notification delays or schedule shifts",
              severity: "medium",
              likelihood: "medium",
              mitigation:
                "Keep a financial buffer covering at least your stated safety net months.",
            },
          ],
          importantAssumptions: [
            "Official exam cycles occur on schedule without multi-quarter freezes.",
            `You sustain ${hrs} focused study hours per week consistently.`,
            "Living expenses remain covered during the preparation window.",
          ],
          uncertainties: [
            "Vacancy counts and final cutoff thresholds vary widely each year.",
            "Personal exam-day performance variance under high pressure.",
          ],
          timeline: buildTimeline(costA, baseSkill, 32, [
            {
              horizon: "current",
              label: "Current Baseline",
              headline: "Audit syllabus & mock percentile",
              actions: [
                "Take 2 full diagnostic papers under strict timing",
                "Map high-weightage syllabus chapters",
              ],
              milestone: "Diagnostic score baseline documented",
              costFraction: 0.15,
              uncertaintyNote: "Starting gap determines how realistic a single-cycle pass is.",
            },
            {
              horizon: "30d",
              label: "30-Day Plan",
              headline: "Core concepts & daily drill habit",
              actions: [
                "Complete 35% of foundational syllabus",
                "Run 4 sectional mocks with error log",
              ],
              milestone: "Consistent daily study streak established",
              costFraction: 0.35,
              uncertaintyNote: "Early retention rate may require revising pace.",
            },
            {
              horizon: "90d",
              label: "90-Day Progress",
              headline: "Full-length mock sprint & gap closure",
              actions: [
                "Finish primary syllabus pass",
                "Log 12 full-length mock tests",
              ],
              milestone: "Mock scores trending toward target cutoff band",
              costFraction: 0.6,
              uncertaintyNote: "Score plateaus often require strategy shifts, not just more hours.",
            },
            {
              horizon: "6m",
              label: "6-Month Milestone",
              headline: "Exam readiness checkpoint",
              actions: [
                "Sit primary exam or run final revision cycle",
                "Evaluate percentile vs fallback criteria",
              ],
              milestone: "Objective go/no-go review completed",
              costFraction: 0.85,
              uncertaintyNote: "Result release timelines can stretch several months.",
            },
            {
              horizon: "1y",
              label: "1-Year Possibilities",
              headline: "Selection pipeline or reassessment",
              actions: [
                "Advance to mains/interview rounds if shortlisted",
                "Activate backup career plan if below cutoff",
              ],
              milestone: "Clear visibility into public-sector trajectory",
              costFraction: 1.0,
              uncertaintyNote: "Selection odds remain sensitive to seat volume.",
            },
            {
              horizon: "5y",
              label: "5-Year Scenarios",
              headline: "Established public cadre or delayed pivot",
              actions: [
                "Grow within public service or transition with institutional experience",
              ],
              milestone: "High stability path if selected early",
              costFraction: 1.15,
              uncertaintyNote: "Compounding effect depends heavily on clearing within 1–2 cycles.",
            },
          ]),
          scoringInputs: {
            opportunityBreadth: 5,
            incomeUpsideFactor: 6,
            careerTransferability: 4,
            requiresRelocation: false,
            learningModeMatch: "structured",
          },
        },
        {
          label: "Scenario B",
          name: "Focused 6-Month Programming Sprint",
          tagline: "Build production projects, marketable engineering skills, and a portfolio",
          summary: `Reallocates ${hrs} hrs/week to hands-on software engineering (TypeScript/Python, web apps, databases, Git, problem solving) for 6 months, targeting junior developer roles, internships, or freelance engagements.`,
          shortTermOutcomes: [
            "Ship 2–3 small functional web or automation tools hosted publicly on GitHub.",
            "Gain fluency in core programming logic, debugging, APIs, and modern tooling.",
            "Receive direct technical feedback from code reviews and developer communities.",
          ],
          mediumTermPossibilities: [
            "Possibility of qualifying for internships, junior engineering interviews, or paid freelance micro-projects around months 5–9.",
            "Portable digital skill set applicable across tech, startups, remote work, and product creation.",
          ],
          longTermPossibilities: [
            "Potential steep compensation and remote-work growth trajectory over 2–5 years with continuous shipping.",
            "Ability to pivot into AI engineering, product building, or independent consulting.",
          ],
          estimatedCosts: {
            currency,
            upfrontMin: Math.round(costB * 0.2),
            upfrontMax: Math.round(costB * 0.4),
            monthlyMin: Math.round((costB * 0.35) / Math.max(6, horizon)),
            monthlyMax: Math.round((costB * 0.65) / Math.max(6, horizon)),
            totalEstimated: costB,
            breakdown: [
              {
                item: "Curated courses, books & cloud/hosting tiers",
                estimatedRange: `${currency} ${Math.round(costB * 0.4)}-${Math.round(costB * 0.55)}`,
                notes: "Most modern tools have free tiers; invest mainly in structured curriculum",
              },
              {
                item: "AI coding tools & domain/portfolio hosting",
                estimatedRange: `${currency} ${Math.round(costB * 0.2)}-${Math.round(costB * 0.35)}`,
                notes: "Deployment, testing, and custom domain",
              },
              {
                item: "Community/mentorship or mock interviews",
                estimatedRange: `${currency} ${Math.round(costB * 0.15)}-${Math.round(costB * 0.25)}`,
                notes: "Optional peer or senior code reviews",
              },
            ],
          },
          timeRequirements: {
            weeklyHours: hrs,
            rampUpWeeks: 4,
            totalHoursSixMonths: hrs * 26,
            flexibility: "high",
          },
          requiredSkills: [
            "Programming Fundamentals",
            "TypeScript or Python",
            "Web & API Development",
            "SQL & Databases",
            "Git & Debugging",
            "Technical Communication",
          ],
          potentialBenefits: [
            "Compounding, non-binary skill asset—every project retains value even if first interviews don't convert.",
            "Access to global remote roles, freelancing, and startup building.",
            "Fast feedback loops through live deployed software.",
          ],
          possibleRisks: [
            {
              title: "Competitive entry-level hiring market",
              severity: "high",
              likelihood: "medium",
              mitigation:
                "Differentiate with deployed real-world projects, automated tests, and direct outreach rather than mass-applying.",
            },
            {
              title: "Tutorial trap without independent building",
              severity: "medium",
              likelihood: "high",
              mitigation:
                "Spend >= 65% of weekly hours building original code instead of watching videos.",
            },
            {
              title: "Income gap during months 1–6",
              severity: "medium",
              likelihood: "medium",
              mitigation:
                "Protect safety runway and start small paid micro-gigs by month 4.",
            },
          ],
          importantAssumptions: [
            "You have reliable laptop/internet access and dedicate hands-on coding time daily.",
            "You publish visible portfolio work and network with hiring teams.",
            "You stay resilient through early debugging frustration.",
          ],
          uncertainties: [
            "Local vs. remote hiring demand over the next 6–12 months.",
            "Time required from first application to first paid role varies significantly (often 2–6 months).",
          ],
          timeline: buildTimeline(costB, baseSkill, 48, [
            {
              horizon: "current",
              label: "Current Baseline",
              headline: "Pick one stack & setup environment",
              actions: [
                "Choose JavaScript/TypeScript or Python track",
                "Set up GitHub, IDE, and 30-day build log",
              ],
              milestone: "First repository committed",
              costFraction: 0.1,
              uncertaintyNote: "Avoiding stack-hopping is critical in month 1.",
            },
            {
              horizon: "30d",
              label: "30-Day Plan",
              headline: "Core syntax & first live app",
              actions: [
                "Build 2 small CLI/web utilities without tutorials",
                "Practice problem-solving 30 min/day",
              ],
              milestone: "First deployed mini-application live",
              costFraction: 0.25,
              uncertaintyNote: "Initial pace varies based on prior analytical comfort.",
            },
            {
              horizon: "90d",
              label: "90-Day Progress",
              headline: "Full-stack app with database & auth",
              actions: [
                "Build a real full-stack project solving a concrete problem",
                "Write unit tests and technical README",
              ],
              milestone: "Portfolio flagship project v1 deployed",
              costFraction: 0.5,
              uncertaintyNote: "Feedback from real users accelerates learning sharply.",
            },
            {
              horizon: "6m",
              label: "6-Month Milestone",
              headline: "Interview-ready portfolio & outreach",
              actions: [
                "Complete 3 polished projects & 15 mock/real technical interviews",
                "Apply to internships, junior roles, and freelance gigs",
              ],
              milestone: "Active interview pipeline & demonstrable engineering skills",
              costFraction: 0.8,
              uncertaintyNote: "Conversion speed depends on market conditions and outreach quality.",
            },
            {
              horizon: "1y",
              label: "1-Year Possibilities",
              headline: "First paid engineering role or freelance stream",
              actions: [
                "Deliver production features in a team or client setting",
                "Specialize in backend, frontend, or AI workflows",
              ],
              milestone: "Self-sustaining technical career foothold",
              costFraction: 1.0,
              uncertaintyNote: "Compensation varies significantly by geography and niche.",
            },
            {
              horizon: "5y",
              label: "5-Year Scenarios",
              headline: "Mid-to-senior engineer or technical founder",
              actions: [
                "Lead systems architecture, consulting, or SaaS products",
              ],
              milestone: "High optionality and global mobility",
              costFraction: 1.25,
              uncertaintyNote: "AI tooling shifts exact day-to-day workflows; continuous adaptation is required.",
            },
          ]),
          scoringInputs: {
            opportunityBreadth: 9,
            incomeUpsideFactor: 9,
            careerTransferability: 9,
            requiresRelocation: false,
            learningModeMatch: "hands-on",
          },
        },
        {
          label: "Scenario C",
          name: "Hybrid Dual-Track Strategy",
          tagline: "Protect exam continuity while building practical coding skills on a staged split",
          summary: `Splits ${Math.round(hrs * 1.1)} hrs/week into 60% targeted exam preparation and 40% practical programming for 90–180 days, using an explicit 90-day evidence review to double down on the stronger performer.`,
          shortTermOutcomes: [
            "Keep exam eligibility active while validating whether you genuinely enjoy writing code daily.",
            "Lower regret and psychological pressure by avoiding an irreversible all-or-nothing jump.",
            "Generate concrete data from both mock-exam trends and real coding output.",
          ],
          mediumTermPossibilities: [
            "Ability to pivot cleanly into either track at month 4–6 with real empirical evidence.",
            "Possibility of slower peak velocity in both tracks if time boundaries aren't fiercely protected.",
          ],
          longTermPossibilities: [
            "Stronger resilience: if public exams clear, programming gives an automation edge; if not, you already have months of technical foundation.",
            "Reduced downside of waking up a year later with zero fallback skills.",
          ],
          estimatedCosts: {
            currency,
            upfrontMin: Math.round(costC * 0.3),
            upfrontMax: Math.round(costC * 0.5),
            monthlyMin: Math.round((costC * 0.4) / Math.max(6, horizon)),
            monthlyMax: Math.round((costC * 0.65) / Math.max(6, horizon)),
            totalEstimated: costC,
            breakdown: [
              {
                item: "Core exam mock test pack",
                estimatedRange: `${currency} ${Math.round(costC * 0.45)}-${Math.round(costC * 0.55)}`,
                notes: "Lean self-study resources without expensive full-time coaching",
              },
              {
                item: "Programming tools & project hosting",
                estimatedRange: `${currency} ${Math.round(costC * 0.3)}-${Math.round(costC * 0.4)}`,
                notes: "Focused curriculum + free/low-cost cloud tiers",
              },
              {
                item: "Buffer for registrations & books",
                estimatedRange: `${currency} ${Math.round(costC * 0.15)}-${Math.round(costC * 0.2)}`,
                notes: "Contingency reserve",
              },
            ],
          },
          timeRequirements: {
            weeklyHours: Math.round(hrs * 1.1),
            rampUpWeeks: 3,
            totalHoursSixMonths: Math.round(hrs * 1.1) * 26,
            flexibility: "medium",
          },
          requiredSkills: [
            "Time Blocking & Focus",
            "Quantitative Aptitude",
            "Programming Fundamentals",
            "Git & Small Projects",
            "Self-Assessment Discipline",
          ],
          potentialBenefits: [
            "Preserves optionality while gathering firsthand proof of interest and aptitude.",
            "Buffers against the binary risk of competitive exams.",
            "Ideal match for running a 30-day coding experiment before committing fully.",
          ],
          possibleRisks: [
            {
              title: "Context-switching fatigue & split focus",
              severity: "high",
              likelihood: "medium",
              mitigation:
                "Separate tracks by time-of-day (e.g., exam study mornings, coding evenings) instead of interleaving.",
            },
            {
              title: "Mediocre results in both tracks if review is delayed",
              severity: "medium",
              likelihood: "medium",
              mitigation:
                "Pre-commit to a strict Day-90 decision threshold to focus 80%+ on the winning track.",
            },
          ],
          importantAssumptions: [
            "You enforce strict daily schedules without extending into burnout.",
            "You actually honor the Day-90 pivot checkpoint based on data.",
          ],
          uncertainties: [
            "Whether 60% exam hours are sufficient to beat top-percentile cutoffs.",
            "Energy sustainability across two mentally demanding disciplines.",
          ],
          timeline: buildTimeline(costC, baseSkill, 40, [
            {
              horizon: "current",
              label: "Current Baseline",
              headline: "Design 60/40 split & Day-90 rules",
              actions: [
                "Define measurable Day-90 thresholds for both tracks",
                "Block dedicated morning & evening focus windows",
              ],
              milestone: "Dual-track schedule and decision criteria locked",
              costFraction: 0.15,
              uncertaintyNote: "Schedule realism should be tested within week 1.",
            },
            {
              horizon: "30d",
              label: "30-Day Plan",
              headline: "Validate energy & daily execution",
              actions: [
                "Run 30-day coding challenge alongside core exam revision",
                "Track daily energy & completion logs",
              ],
              milestone: "Real data on enjoyment and fatigue across both tracks",
              costFraction: 0.35,
              uncertaintyNote: "High fatigue here signals need to narrow scope early.",
            },
            {
              horizon: "90d",
              label: "90-Day Progress",
              headline: "Evidence-based primary track selection",
              actions: [
                "Compare mock percentile trajectory vs shipped code quality",
                "Shift to 80/20 focus on the stronger path",
              ],
              milestone: "Data-backed specialization decision completed",
              costFraction: 0.6,
              uncertaintyNote: "Emotional attachment can bias the checkpoint if metrics aren't reviewed honestly.",
            },
            {
              horizon: "6m",
              label: "6-Month Milestone",
              headline: "Primary track execution + backup asset",
              actions: [
                "Execute primary milestone (exam attempt or portfolio outreach)",
                "Keep secondary asset maintained lightly",
              ],
              milestone: "Tangible deliverable + resilient fallback",
              costFraction: 0.85,
              uncertaintyNote: "External market or exam schedules may shift timelines.",
            },
            {
              horizon: "1y",
              label: "1-Year Possibilities",
              headline: "Stable entry into winning track",
              actions: [
                "Consolidate role or deepen specialization",
              ],
              milestone: "Clear career momentum without binary regret",
              costFraction: 1.0,
              uncertaintyNote: "Peak outcomes trail pure single-track early, then converge.",
            },
            {
              horizon: "5y",
              label: "5-Year Scenarios",
              headline: "Adaptable cross-disciplinary career",
              actions: [
                "Leverage analytical rigor + technical literacy for leadership roles",
              ],
              milestone: "Durable long-term adaptability",
              costFraction: 1.15,
              uncertaintyNote: "Long-range trajectories depend on sustained post-year-1 focus.",
            },
          ]),
          scoringInputs: {
            opportunityBreadth: 8,
            incomeUpsideFactor: 7,
            careerTransferability: 8,
            requiresRelocation: false,
            learningModeMatch: "self-paced",
          },
        },
      ],
    };
  }

  // General adaptive multi-scenario generator for ANY decision (relocation, business, finance, study abroad, freelancing, career, skills, custom)
  const requiresRelocB =
    category === "relocation" ||
    category === "education" ||
    lower.includes("move") ||
    lower.includes("abroad") ||
    lower.includes("city");

  const topicTitle =
    question.length > 64 ? `${question.slice(0, 61).trim()}...` : question;

  const costConservative = Math.round(budget * 0.45);
  const costBold = Math.round(budget * 1.25 + (requiresRelocB ? 1800 : 400));
  const costHybrid = Math.round(budget * 0.8 + (requiresRelocB ? 600 : 150));

  const domainSkills: Record<string, string[]> = {
    relocation: ["Financial Planning", "Local Networking", "Job Search Strategy", "Adaptability"],
    business: ["Customer Discovery", "Offer Design", "Financial Unit Economics", "Distribution & Sales", "Product Execution"],
    career: ["Domain Portfolio", "Technical Upskilling", "Interview Storytelling", "Strategic Networking"],
    skills: ["Deliberate Practice", "Applied Projects", "System Design", "Peer Feedback"],
    finance: ["Cashflow Automation", "Expense Auditing", "Asset Allocation Literacy", "Behavioral Consistency"],
    education: ["Admissions Strategy", "Academic Writing", "Funding & Scholarships", "Cross-Cultural Adaptation"],
    freelancing: ["Client Acquisition", "Scoping & Pricing", "Service Delivery", "Portfolio Positioning"],
    custom: ["Structured Planning", "Applied Execution", "Risk Management", "Communication"],
  };
  const skillsForDomain = domainSkills[category] ?? domainSkills.custom;

  return {
    title: topicTitle,
    scenarios: [
      {
        label: "Scenario A",
        name: "Optimize Current Baseline (Low-Disruption Path)",
        tagline: "Strengthen stability and savings before taking structural leaps",
        summary: `Maintains your existing foundation while systematically improving efficiency, savings, and credentials over ${horizon} months at ${Math.max(4, Math.round(hrs * 0.65))} hrs/week. Prioritizes downside protection and predictable cashflow.`,
        shortTermOutcomes: [
          "Minimal disruption to existing income, routines, and personal commitments.",
          "Immediate clarity on baseline spending, time leaks, and skill gaps.",
          `Builds additional liquidity toward a ${variables.safetyNetMonths + 2}-month safety buffer.`,
        ],
        mediumTermPossibilities: [
          "Steady incremental improvements in performance, savings rate, and readiness.",
          "Lower stress profile, though transformational upside may remain limited compared to bolder paths.",
        ],
        longTermPossibilities: [
          "Compounding financial stability and low regret over avoidable capital losses.",
          "Possibility of feeling under-challenged if core ambitions remain untested.",
        ],
        estimatedCosts: {
          currency,
          upfrontMin: Math.round(costConservative * 0.25),
          upfrontMax: Math.round(costConservative * 0.45),
          monthlyMin: Math.round((costConservative * 0.35) / Math.max(6, horizon)),
          monthlyMax: Math.round((costConservative * 0.65) / Math.max(6, horizon)),
          totalEstimated: costConservative,
          breakdown: [
            {
              item: "Targeted books, tools & micro-courses",
              estimatedRange: `${currency} ${Math.round(costConservative * 0.5)}-${Math.round(costConservative * 0.7)}`,
              notes: "Low-overhead incremental skill and system upgrades",
            },
            {
              item: "Contingency & review buffer",
              estimatedRange: `${currency} ${Math.round(costConservative * 0.2)}-${Math.round(costConservative * 0.35)}`,
              notes: "Flexible reserve",
            },
          ],
        },
        timeRequirements: {
          weeklyHours: Math.max(4, Math.round(hrs * 0.65)),
          rampUpWeeks: 2,
          totalHoursSixMonths: Math.max(4, Math.round(hrs * 0.65)) * 26,
          flexibility: "high",
        },
        requiredSkills: skillsForDomain.slice(0, 3),
        potentialBenefits: [
          "Preserves financial runway and existing personal momentum.",
          "Low execution friction—fits cleanly inside current weekday/weekend windows.",
          "Creates a stronger launchpad for future optionality.",
        ],
        possibleRisks: [
          {
            title: "Opportunity cost & status-quo inertia",
            severity: "medium",
            likelihood: "high",
            mitigation:
              "Schedule quarterly milestone audits to ensure optimization doesn't become avoidance.",
          },
          {
            title: "Slower exposure to higher-growth environments",
            severity: "low",
            likelihood: "medium",
            mitigation:
              "Expand external network through virtual communities and mentorship.",
          },
        ],
        importantAssumptions: [
          "Your current environment remains stable over the modeled horizon.",
          "Saved capital and freed energy are intentionally reinvested.",
        ],
        uncertainties: [
          "External industry shifts could erode status-quo security unexpectedly.",
          "Personal motivation may dip without an ambitious stretch goal.",
        ],
        timeline: buildTimeline(costConservative, baseSkill, 26, [
          {
            horizon: "current",
            label: "Current Baseline",
            headline: "Audit constraints & cashflow",
            actions: ["Document baseline hours, expenses, and core priorities"],
            milestone: "Baseline scorecard established",
            costFraction: 0.1,
            uncertaintyNote: "Hidden time commitments often surface during week 1.",
          },
          {
            horizon: "30d",
            label: "30-Day Plan",
            headline: "Systematize routines & buffer",
            actions: ["Automate savings and carve out protected weekly learning blocks"],
            milestone: "Predictable weekly cadence active",
            costFraction: 0.25,
            uncertaintyNote: "Habit consistency matters more than intensity.",
          },
          {
            horizon: "90d",
            label: "90-Day Progress",
            headline: "Measurable baseline upgrade",
            actions: ["Complete first skill or financial milestone", "Review satisfaction score"],
            milestone: "Higher stability and clearer leverage",
            costFraction: 0.5,
            uncertaintyNote: "Re-evaluate if ambition outgrows current role.",
          },
          {
            horizon: "6m",
            label: "6-Month Milestone",
            headline: "Reinforced position & optionality",
            actions: ["Assess promotion, internal mobility, or stronger savings reserve"],
            milestone: "Improved safety margin",
            costFraction: 0.75,
            uncertaintyNote: "Market shifts may alter internal growth paths.",
          },
          {
            horizon: "1y",
            label: "1-Year Possibilities",
            headline: "Compound stability",
            actions: ["Decide whether to remain on steady path or fund a bigger leap"],
            milestone: "Stronger balance sheet and clearer self-knowledge",
            costFraction: 1.0,
            uncertaintyNote: "Opportunity cost compounds quietly if misaligned with goals.",
          },
          {
            horizon: "5y",
            label: "5-Year Scenarios",
            headline: "Predictable linear compounding",
            actions: ["Maintain disciplined growth with selective low-risk upgrades"],
            milestone: "High predictability, moderate peak upside",
            costFraction: 1.2,
            uncertaintyNote: "Long-horizon stability assumes sustained industry health.",
          },
        ]),
        scoringInputs: {
          opportunityBreadth: 5,
          incomeUpsideFactor: 5,
          careerTransferability: 6,
          requiresRelocation: false,
          learningModeMatch: "structured",
        },
      },
      {
        label: "Scenario B",
        name: "Full Commitment Pivot (High-Upside Path)",
        tagline: "Commit directly to the new path for maximum speed and learning velocity",
        summary: `Channels ${Math.round(hrs * 1.15)} hrs/week and ${currency} ${costBold.toLocaleString()} estimated capital directly toward executing "${topicTitle}" over ${horizon} months. Trades short-term comfort and higher upfront variance for steeper capability and upside potential.`,
        shortTermOutcomes: [
          "Rapid immersion creates immediate real-world market feedback within 30–60 days.",
          "Noticeable upfront cost and energy demand during transition weeks.",
          "Clear psychological commitment removes ambiguity and half-measures.",
        ],
        mediumTermPossibilities: [
          "Possibility of meaningful traction, higher-tier opportunities, or step-change skill acceleration by months 6–12.",
          "Early setbacks or slower-than-expected traction could compress your financial runway.",
        ],
        longTermPossibilities: [
          "Highest ceiling for financial growth, autonomy, and network expansion if execution compounds.",
          "Even if the exact initial plan evolves, intensive execution typically produces high-value transferable experience.",
        ],
        estimatedCosts: {
          currency,
          upfrontMin: Math.round(costBold * 0.4),
          upfrontMax: Math.round(costBold * 0.6),
          monthlyMin: Math.round((costBold * 0.3) / Math.max(6, horizon)),
          monthlyMax: Math.round((costBold * 0.55) / Math.max(6, horizon)),
          totalEstimated: costBold,
          breakdown: [
            {
              item: "Core launch / transition / relocation / tuition costs",
              estimatedRange: `${currency} ${Math.round(costBold * 0.55)}-${Math.round(costBold * 0.7)}`,
              notes: "Primary commitment expenditure",
            },
            {
              item: "Tools, credentials, advisors & infrastructure",
              estimatedRange: `${currency} ${Math.round(costBold * 0.2)}-${Math.round(costBold * 0.3)}`,
              notes: "Operating and setup expenses",
            },
            {
              item: "Emergency variance reserve (15%)",
              estimatedRange: `${currency} ${Math.round(costBold * 0.15)}`,
              notes: "Buffer for unexpected transition overruns",
            },
          ],
        },
        timeRequirements: {
          weeklyHours: Math.round(hrs * 1.15),
          rampUpWeeks: 5,
          totalHoursSixMonths: Math.round(hrs * 1.15) * 26,
          flexibility: "low",
        },
        requiredSkills: skillsForDomain,
        potentialBenefits: [
          "Fastest time-to-competence through immersive real-world execution.",
          "Access to asymmetric upside, stronger peers, and new career trajectories.",
          "Builds decisive self-efficacy and high-signal proof of work.",
        ],
        possibleRisks: [
          {
            title: "Runway compression if early traction lags",
            severity: "high",
            likelihood: "medium",
            mitigation: `Ring-fence at least ${Math.max(4, variables.safetyNetMonths)} months of living expenses before irreversible commitments.`,
          },
          {
            title: "Execution fatigue during steep ramp-up",
            severity: "medium",
            likelihood: "high",
            mitigation: "Protect recovery routines and cut low-value obligations proactively.",
          },
          {
            title: "Underestimated hidden transition costs",
            severity: "medium",
            likelihood: "medium",
            mitigation: "Budget a mandatory 15–20% contingency margin.",
          },
        ],
        importantAssumptions: [
          `You can sustain ${Math.round(hrs * 1.15)} focused hours/week without compromising core health.`,
          "Target demand or institutional acceptance aligns within the modeled horizon.",
          "You adapt quickly based on real feedback rather than rigid assumptions.",
        ],
        uncertainties: [
          "Macroeconomic or market timing conditions at your launch window.",
          "Exact time until break-even or positive ROI is inherently unpredictable.",
        ],
        timeline: buildTimeline(costBold, baseSkill, 50, [
          {
            horizon: "current",
            label: "Current Baseline",
            headline: "Finalize transition budget & risk caps",
            actions: ["Verify runway liquidity", "Lock clear 90-day validation metrics"],
            milestone: "Commitment charter & safety floor signed off",
            costFraction: 0.2,
            uncertaintyNote: "Upfront costs often cluster earlier than expected.",
          },
          {
            horizon: "30d",
            label: "30-Day Plan",
            headline: "High-velocity launch sprint",
            actions: ["Execute first major concrete step", "Collect external market/mentor feedback"],
            milestone: "First tangible proof-of-execution shipped",
            costFraction: 0.45,
            uncertaintyNote: "Early friction is normal; measure learning rate, not perfection.",
          },
          {
            horizon: "90d",
            label: "90-Day Progress",
            headline: "Early traction & course correction",
            actions: ["Iterate based on real data", "Prune underperforming tactics"],
            milestone: "Clear signal on product/career/path viability",
            costFraction: 0.7,
            uncertaintyNote: "Expect at least one major strategy refinement here.",
          },
          {
            horizon: "6m",
            label: "6-Month Milestone",
            headline: "Compounding capability & external validation",
            actions: ["Convert early momentum into sustained opportunities or revenue"],
            milestone: "Credible market/domain foothold",
            costFraction: 0.9,
            uncertaintyNote: "Break-even timing varies considerably across individuals.",
          },
          {
            horizon: "1y",
            label: "1-Year Possibilities",
            headline: "Established new trajectory",
            actions: ["Scale what works and rebuild financial buffer"],
            milestone: "Measurable step-change relative to prior baseline",
            costFraction: 1.0,
            uncertaintyNote: "Outcomes span a wide distribution from modest gain to breakout.",
          },
          {
            horizon: "5y",
            label: "5-Year Scenarios",
            headline: "High-leverage autonomy & compounding upside",
            actions: ["Expand leadership, equity, or geographic freedom"],
            milestone: "Transformed career and life optionality",
            costFraction: 1.3,
            uncertaintyNote: "5-year projections carry substantial macro and personal uncertainty.",
          },
        ]),
        scoringInputs: {
          opportunityBreadth: 9,
          incomeUpsideFactor: 9,
          careerTransferability: 8,
          requiresRelocation: requiresRelocB,
          learningModeMatch: "hands-on",
        },
      },
      {
        label: "Scenario C",
        name: "Staged Hybrid Pilot (De-Risked Experiment)",
        tagline: "Validate core assumptions part-time before scaling full commitment",
        summary: `Combines your current anchor with a structured ${Math.max(6, Math.round(hrs * 0.9))} hr/week staged pilot over the first 90–180 days. Uses low-cost real-world milestones to earn conviction before increasing capital or risk exposure.`,
        shortTermOutcomes: [
          "Immediate progress without sacrificing current financial security.",
          "Exposes real operational bottlenecks via a 30-to-90-day pilot.",
          "Keeps switching costs reversible while gathering firsthand evidence.",
        ],
        mediumTermPossibilities: [
          "Smooth transition into full scale if pilot metrics pass your preset bar.",
          "Graceful pivot with minimal financial damage if reality differs from expectations.",
        ],
        longTermPossibilities: [
          "Strong risk-adjusted return—captures most upside of Scenario B while avoiding catastrophic downside.",
          "Slightly slower initial velocity that often catches up via better-informed execution.",
        ],
        estimatedCosts: {
          currency,
          upfrontMin: Math.round(costHybrid * 0.25),
          upfrontMax: Math.round(costHybrid * 0.4),
          monthlyMin: Math.round((costHybrid * 0.35) / Math.max(6, horizon)),
          monthlyMax: Math.round((costHybrid * 0.6) / Math.max(6, horizon)),
          totalEstimated: costHybrid,
          breakdown: [
            {
              item: "90-day pilot tools, validation & learning sprint",
              estimatedRange: `${currency} ${Math.round(costHybrid * 0.45)}-${Math.round(costHybrid * 0.6)}`,
              notes: "Capped upfront test budget",
            },
            {
              item: "Conditional scale-up tranche (unlocked only after proof)",
              estimatedRange: `${currency} ${Math.round(costHybrid * 0.35)}-${Math.round(costHybrid * 0.5)}`,
              notes: "Held back until Day-90 checkpoint passes",
            },
          ],
        },
        timeRequirements: {
          weeklyHours: Math.max(6, Math.round(hrs * 0.9)),
          rampUpWeeks: 3,
          totalHoursSixMonths: Math.max(6, Math.round(hrs * 0.9)) * 26,
          flexibility: "medium",
        },
        requiredSkills: [
          ...skillsForDomain.slice(0, 3),
          "Experiment Design",
          "Time Boundary Management",
        ],
        potentialBenefits: [
          "Converts abstract anxiety into concrete 30-day experimental evidence.",
          "Strong balance between financial safety and career/life upside.",
          "Directly links to LIFELOOP Life Experiments for ongoing tracking.",
        ],
        possibleRisks: [
          {
            title: "Perpetual pilot mode (indecision)",
            severity: "medium",
            likelihood: "medium",
            mitigation: "Set an explicit calendar date and numeric criteria for scaling or stopping.",
          },
          {
            title: "Evening/weekend energy squeeze",
            severity: "medium",
            likelihood: "medium",
            mitigation: "Protect 1 full rest day per week and keep pilot scope narrow.",
          },
        ],
        importantAssumptions: [
          "Your current schedule permits protected evening or weekend pilot blocks.",
          "A smaller-scale test validly reflects key challenges of the full decision.",
        ],
        uncertainties: [
          "Part-time pace may feel slower than peer benchmarks.",
          "Some opportunities (e.g., strict cohort deadlines) may require earlier full commitment.",
        ],
        timeline: buildTimeline(costHybrid, baseSkill, 42, [
          {
            horizon: "current",
            label: "Current Baseline",
            headline: "Define pilot scope & pass/fail signals",
            actions: ["Pick 1 measurable hypothesis to test in 30 days", "Cap pilot spend"],
            milestone: "Pilot blueprint ready",
            costFraction: 0.12,
            uncertaintyNote: "Keep the pilot narrow enough to finish.",
          },
          {
            horizon: "30d",
            label: "30-Day Plan",
            headline: "First real-world Life Experiment",
            actions: ["Execute daily micro-actions", "Log real hours, energy, and friction"],
            milestone: "30-day reality vs simulation report generated",
            costFraction: 0.3,
            uncertaintyNote: "Energy logs reveal whether pace is truly sustainable.",
          },
          {
            horizon: "90d",
            label: "90-Day Progress",
            headline: "Evidence checkpoint: scale, iterate, or pause",
            actions: ["Review quantitative pilot metrics", "Unlock stage-2 budget only if validated"],
            milestone: "High-confidence scaling decision",
            costFraction: 0.55,
            uncertaintyNote: "Avoid moving goalposts if data is weak.",
          },
          {
            horizon: "6m",
            label: "6-Month Milestone",
            headline: "Validated expansion phase",
            actions: ["Transition more time or capital into proven path"],
            milestone: "De-risked growth momentum",
            costFraction: 0.8,
            uncertaintyNote: "Transition friction peaks when shifting from part-time to primary.",
          },
          {
            horizon: "1y",
            label: "1-Year Possibilities",
            headline: "Sustainable integration or full transition",
            actions: ["Formalize new role, income stream, or location"],
            milestone: "Validated trajectory with preserved runway",
            costFraction: 1.0,
            uncertaintyNote: "Results depend on acting decisively after validation.",
          },
          {
            horizon: "5y",
            label: "5-Year Scenarios",
            headline: "Resilient, evidence-driven life design",
            actions: ["Repeat experimental loop for major future decisions"],
            milestone: "High risk-adjusted growth and personal alignment",
            costFraction: 1.2,
            uncertaintyNote: "Long-term fulfillment tracks both financial and lifestyle fit.",
          },
        ]),
        scoringInputs: {
          opportunityBreadth: 8,
          incomeUpsideFactor: 7,
          careerTransferability: 8,
          requiresRelocation: false,
          learningModeMatch: profile.preferences.learningStyle,
        },
      },
    ],
  };
}

export async function generateLifeSimulation(params: {
  userId: string;
  profile: LifeProfile;
  privacy: PrivacySettings;
  memories?: TwinMemoryItem[];
  question: string;
  category: string;
  variables: SimulationVariables;
  forceDevMode?: boolean;
}): Promise<Simulation> {
  const simulationId = crypto.randomUUID();
  const now = new Date().toISOString();
  const requestedMode = getRuntimeAiMode(params.forceDevMode);

  let aiMode: AiMode = requestedMode;
  let aiModel =
    requestedMode === "live" ? getActiveAiModel() : "lifeloop-dev-simulator-v1";
  let rawPayload: RawAiSimulationPayload | null = null;

  if (requestedMode === "live") {
    try {
      const profileContext = buildProfileContextForAi(
        params.profile,
        params.privacy,
        params.memories ?? []
      );
      const systemInstruction = [
        "You are LIFELOOP's structured life decision simulation engine.",
        "Generate exactly 3 distinct, realistic, well-contrasted future scenarios (Scenario A, Scenario B, Scenario C) tailored to the user's question, Life Twin profile, and simulation variables.",
        "CRITICAL EPISTEMIC RULE: Never claim certainty or present scenarios as guaranteed predictions. Use calibrated language like 'possible', 'potential', 'could', 'illustrative', and explicitly document assumptions and uncertainties.",
        "Include concrete estimated cost ranges in the user's currency, realistic weekly hours, specific skills, candid risks with mitigations, and a 6-point timeline with exact horizons: current, 30d, 90d, 6m, 1y, 5y.",
      ].join(" ");

      const inputPrompt = [
        `WHAT-IF QUESTION: ${params.question}`,
        `CATEGORY: ${params.category}`,
        `SIMULATION VARIABLES: Horizon=${params.variables.horizonMonths} months, WeeklyHours=${params.variables.weeklyHours}, Budget=${params.profile.financial.currency} ${params.variables.budgetAmount}, RiskAppetite=${params.variables.riskAppetite}, SafetyNet=${params.variables.safetyNetMonths} months, Intensity=${params.variables.intensity}`,
        `USER LIFE TWIN PROFILE:\n${profileContext}`,
      ].join("\n\n");

      const result = await callGeminiStructured<RawAiSimulationPayload>({
        systemInstruction,
        input: inputPrompt,
        schema: GEMINI_SIMULATION_JSON_SCHEMA,
      });

      const validated = aiSimulationPayloadSchema.safeParse(result.data);
      if (validated.success) {
        rawPayload = validated.data;
        aiModel = result.model;
        aiMode = "live";
      } else {
        // Fallback transparently to development mode if schema mismatch occurs
        aiMode = "development";
        aiModel = "lifeloop-dev-simulator-v1 (schema-fallback)";
      }
    } catch {
      aiMode = "development";
      aiModel = "lifeloop-dev-simulator-v1 (fallback)";
    }
  }

  if (!rawPayload) {
    rawPayload = buildDevelopmentSimulationPayload(
      params.question,
      params.category,
      params.profile,
      params.variables
    );
  }

  const scenarios: Scenario[] = rawPayload.scenarios.map((raw) => {
    const scoringInputs = {
      estimatedTotalCost: raw.estimatedCosts.totalEstimated,
      weeklyHoursRequired: raw.timeRequirements.weeklyHours,
      requiredSkills: raw.requiredSkills,
      riskItems: raw.possibleRisks,
      opportunityBreadth: raw.scoringInputs.opportunityBreadth,
      incomeUpsideFactor: raw.scoringInputs.incomeUpsideFactor,
      careerTransferability: raw.scoringInputs.careerTransferability,
      flexibility: raw.timeRequirements.flexibility,
      requiresRelocation: raw.scoringInputs.requiresRelocation,
      learningModeMatch: raw.scoringInputs.learningModeMatch,
    };

    const scores = calculateScenarioScores(
      scoringInputs,
      params.profile,
      params.variables
    );

    return {
      id: crypto.randomUUID(),
      simulationId,
      userId: params.userId,
      label: raw.label,
      name: raw.name,
      tagline: raw.tagline,
      summary: raw.summary,
      shortTermOutcomes: raw.shortTermOutcomes,
      mediumTermPossibilities: raw.mediumTermPossibilities,
      longTermPossibilities: raw.longTermPossibilities,
      estimatedCosts: raw.estimatedCosts,
      timeRequirements: raw.timeRequirements,
      requiredSkills: raw.requiredSkills,
      potentialBenefits: raw.potentialBenefits,
      possibleRisks: raw.possibleRisks,
      importantAssumptions: raw.importantAssumptions,
      uncertainties: raw.uncertainties,
      timeline: raw.timeline,
      scoringInputs,
      scores,
      createdAt: now,
    };
  });

  return {
    id: simulationId,
    userId: params.userId,
    title: rawPayload.title,
    question: params.question,
    category: params.category,
    variables: params.variables,
    profileSnapshot: {
      careerSummary: params.profile.careerSummary || "Explorer",
      availableWeeklyHours: getWeeklyAvailableHours(params.profile),
      currency: params.profile.financial.currency || "USD",
      riskTolerance: params.profile.preferences.riskTolerance,
      skillCount: params.profile.skills.length,
    },
    aiMode,
    aiModel,
    disclaimer: SIMULATION_DISCLAIMER,
    scenarios,
    createdAt: now,
    updatedAt: now,
  };
}
