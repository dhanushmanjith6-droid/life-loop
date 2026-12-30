import { z } from "zod";
import type {
  AiConversation,
  AiMode,
  AssistantMessageMeta,
  LifeExperiment,
  LifeProfile,
  PrivacySettings,
  Simulation,
  TwinMemoryItem,
} from "@/types/lifeloop";
import { getWeeklyAvailableHours } from "@/lib/scoring/calculator";
import { getRuntimeAiMode } from "@/lib/supabase/config";
import { callGeminiStructured } from "./gemini-client";

const assistantReplySchema = z.object({
  content: z.string().min(10),
  followUpQuestions: z.array(z.string()).min(1).max(4),
  tradeoffs: z
    .array(
      z.object({
        option: z.string(),
        upside: z.string(),
        downside: z.string(),
      })
    )
    .max(4)
    .default([]),
  risks: z.array(z.string()).min(1).max(4),
  nextSteps: z.array(z.string()).min(1).max(4),
  suggestedSimulationPrompt: z.string().optional().default(""),
  epistemicNote: z
    .string()
    .default(
      "These perspectives highlight trade-offs and possibilities based on your stated context—not certain predictions."
    ),
});

type RawAssistantReply = z.infer<typeof assistantReplySchema>;

const GEMINI_ASSISTANT_SCHEMA: Record<string, unknown> = {
  type: "object",
  required: [
    "content",
    "followUpQuestions",
    "tradeoffs",
    "risks",
    "nextSteps",
    "suggestedSimulationPrompt",
    "epistemicNote",
  ],
  properties: {
    content: { type: "string" },
    followUpQuestions: { type: "array", items: { type: "string" } },
    tradeoffs: {
      type: "array",
      items: {
        type: "object",
        required: ["option", "upside", "downside"],
        properties: {
          option: { type: "string" },
          upside: { type: "string" },
          downside: { type: "string" },
        },
      },
    },
    risks: { type: "array", items: { type: "string" } },
    nextSteps: { type: "array", items: { type: "string" } },
    suggestedSimulationPrompt: { type: "string" },
    epistemicNote: { type: "string" },
  },
};

function buildDevelopmentAssistantReply(params: {
  userMessage: string;
  profile: LifeProfile;
  simulations: Simulation[];
  experiments: LifeExperiment[];
  memories: TwinMemoryItem[];
}): RawAssistantReply {
  const weeklyHrs = getWeeklyAvailableHours(params.profile);
  const currency = params.profile.financial.currency || "USD";
  const latestSim = params.simulations[0];
  const activeExpCount = params.experiments.filter(
    (e) => e.status === "active"
  ).length;
  const activeMemories = params.memories.filter((m) => m.includeInAi).slice(0, 3);
  const lower = params.userMessage.toLowerCase();

  const focusHint = lower.includes("move") || lower.includes("city")
    ? "relocation and local opportunity trade-offs"
    : lower.includes("business") || lower.includes("startup")
      ? "runway protection versus entrepreneurial upside"
      : lower.includes("exam") || lower.includes("study") || lower.includes("degree")
        ? "structured credential paths versus applied skill velocity"
        : lower.includes("save") || lower.includes("money") || lower.includes("invest")
          ? "cashflow discipline versus growth investments"
          : "time allocation, skill compounding, and downside resilience";

  const simReference = latestSim
    ? ` Looking at your latest simulation ("${latestSim.title}"), you already have ${latestSim.scenarios.length} modeled trajectories to stress-test.`
    : "";

  const memoryReference =
    activeMemories.length > 0
      ? ` I am also keeping your approved Digital Twin memories in view (${activeMemories.map((m) => `"${m.title}"`).join(", ")}).`
      : "";

  return {
    content: `Let's unpack your decision through the lens of ${focusHint}. Based on your Life Twin (${weeklyHrs} available hrs/week, ${params.profile.preferences.riskTolerance} risk tolerance, ${params.profile.skills.length} tracked skills${activeExpCount > 0 ? `, and ${activeExpCount} active life experiment(s)` : ""}), the smartest move is rarely an irreversible leap before running a small reality check.${simReference}${memoryReference} Rather than trying to predict a guaranteed winner, let's clarify what constraints are non-negotiable and which assumptions can be tested cheaply in the next 30 days.`,
    followUpQuestions: [
      `What is your hard floor for financial runway (in ${currency} or months of expenses) that you refuse to dip below?`,
      "Which part of this decision feels reversible within 90 days, and which part would be hard to undo?",
      `If both paths take 6 months longer than expected to pay off, which day-to-day routine would you still want to live inside?`,
    ],
    tradeoffs: [
      {
        option: "Committed Pivot",
        upside: "Faster learning velocity, stronger signal, and full focus on the new trajectory.",
        downside: "Higher short-term income/cost variance and steeper recovery if assumptions break.",
      },
      {
        option: "Staged Hybrid Pilot",
        upside: `Preserves baseline stability while testing viability within your ${weeklyHrs} hr/week budget.`,
        downside: "Slower peak speed and risk of context-switching fatigue without strict time-blocking.",
      },
    ],
    risks: [
      "Optimism bias on time: complex transitions frequently consume 20–35% more weekly hours than planned.",
      "Unstated opportunity costs when delaying a decision checkpoint beyond 90 days.",
      "Emotional sunk-cost trap if you don't define objective review metrics upfront.",
    ],
    nextSteps: [
      "Run or refine a What-If simulation comparing your baseline, bold pivot, and staged hybrid options.",
      "Write down 2 falsifiable 30-day criteria (e.g., hours sustained, output shipped, or cost stayed under budget).",
      "Launch a 21- or 30-day Life Experiment to measure real energy and execution before making an irreversible commitment.",
    ],
    suggestedSimulationPrompt:
      params.userMessage.length >= 20
        ? `What happens over 12 months if I pursue: "${params.userMessage.slice(0, 140)}" versus taking a staged hybrid approach?`
        : "What happens if I test a 90-day staged career pivot while protecting 6 months of savings?",
    epistemicNote:
      "Development Mode Decision Strategist — designed to clarify trade-offs, risks, and testable steps without claiming to predict the future.",
  };
}

export async function generateDecisionAssistantReply(params: {
  profile: LifeProfile;
  privacy: PrivacySettings;
  simulations: Simulation[];
  experiments: LifeExperiment[];
  memories?: TwinMemoryItem[];
  conversation: AiConversation | null;
  userMessage: string;
  forceDevMode?: boolean;
}): Promise<{
  content: string;
  structuredMeta: AssistantMessageMeta;
  aiMode: AiMode;
  interactionId: string | null;
}> {
  const requestedMode = getRuntimeAiMode(params.forceDevMode);
  let aiMode: AiMode = requestedMode;
  let interactionId: string | null = params.conversation?.lastInteractionId ?? null;
  let reply: RawAssistantReply | null = null;
  const enabledMemories = (params.memories ?? []).filter((m) => m.includeInAi).slice(0, 8);

  if (requestedMode === "live") {
    try {
      const profileSummary = params.privacy.shareProfileWithAi
        ? `Profile: ${params.profile.displayName} | Situation: ${params.profile.currentSituation || "N/A"} | Career: ${params.profile.careerSummary || "N/A"} | Weekly Available Hours: ${getWeeklyAvailableHours(params.profile)} | Risk Tolerance: ${params.profile.preferences.riskTolerance} | Skills: ${params.profile.skills.map((s) => s.name).join(", ") || "None"}`
        : "Profile context withheld by user privacy settings.";

      const financialSummary =
        params.privacy.shareProfileWithAi && params.privacy.shareFinancialBandsWithAi
          ? `Financials (${params.profile.financial.currency}): Savings=${params.profile.financial.currentSavings}, MonthlyIncome=${params.profile.financial.monthlyIncome}, MonthlyExpenses=${params.profile.financial.monthlyExpenses}, TargetSavings=${params.profile.financial.monthlySavingsTarget}`
          : "Financials withheld.";

      const memorySummary =
        params.privacy.shareProfileWithAi && enabledMemories.length > 0
          ? `Digital Twin Memories (User-Approved):\n${enabledMemories
              .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
              .join("\n")}`
          : "No custom Digital Twin memories shared.";

      const historySummary =
        params.privacy.allowScenarioHistoryContext && params.simulations.length > 0
          ? `Recent Simulations: ${params.simulations
              .slice(0, 3)
              .map(
                (s) =>
                  `"${s.title}" (${s.scenarios.map((sc) => `${sc.label}: ${sc.name} [fit ${sc.scores.overallFitScore}]`).join("; ")})`
              )
              .join(" | ")}`
          : "No prior simulations shared.";

      const recentHistoryText = (params.conversation?.messages ?? [])
        .slice(-6)
        .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
        .join("\n");

      const systemInstruction = [
        "You are LIFELOOP's AI Decision Assistant — a calm, analytical, empathetic decision strategist.",
        "Your job is to help the user reason through complex personal decisions by:",
        "1) Asking 2-3 sharp clarifying follow-up questions,",
        "2) Comparing concrete alternatives and trade-offs,",
        "3) Identifying hidden risks and blind spots,",
        "4) Suggesting practical, low-regret next steps (including micro-experiments).",
        "CRITICAL RULE: Never pretend to know or predict the future. Frame outcomes as possibilities and assumptions.",
      ].join(" ");

      const input = [
        profileSummary,
        financialSummary,
        memorySummary,
        historySummary,
        recentHistoryText ? `RECENT CONVERSATION:\n${recentHistoryText}` : "",
        `USER MESSAGE:\n${params.userMessage}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const result = await callGeminiStructured<RawAssistantReply>({
        systemInstruction,
        input,
        schema: GEMINI_ASSISTANT_SCHEMA,
        previousInteractionId: params.conversation?.lastInteractionId,
      });

      const parsed = assistantReplySchema.safeParse(result.data);
      if (parsed.success) {
        reply = parsed.data;
        interactionId = result.interactionId;
        aiMode = "live";
      } else {
        aiMode = "development";
      }
    } catch {
      aiMode = "development";
    }
  }

  if (!reply) {
    reply = buildDevelopmentAssistantReply({
      userMessage: params.userMessage,
      profile: params.profile,
      simulations: params.simulations,
      experiments: params.experiments,
      memories: enabledMemories,
    });
  }

  return {
    content: reply.content,
    structuredMeta: {
      followUpQuestions: reply.followUpQuestions,
      tradeoffs: reply.tradeoffs,
      risks: reply.risks,
      nextSteps: reply.nextSteps,
      suggestedSimulationPrompt: reply.suggestedSimulationPrompt || undefined,
      epistemicNote: reply.epistemicNote,
    },
    aiMode,
    interactionId,
  };
}
