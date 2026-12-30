import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  AiConversation,
  AiMessage,
  CalendarEventItem,
  DecisionJournalEntry,
  ExperimentLog,
  LifeExperiment,
  LifeProfile,
  OpportunityBookmark,
  PrivacySettings,
  ProgressMilestone,
  SavingsEntry,
  Scenario,
  SensitiveFinancialData,
  Simulation,
  TwinMemoryItem,
} from "@/types/lifeloop";
import {
  decryptSensitivePayload,
  encryptSensitivePayload,
} from "@/lib/security/crypto";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import {
  createDefaultLifeProfile,
  createDefaultPrivacySettings,
  DEFAULT_FINANCIAL_DATA,
} from "./defaults";
import {
  mutateLocalDb,
  readLocalDb,
  type StoredLocalProfile,
} from "./local-store";

function decryptFinancialSafely(
  encrypted: string | null | undefined
): SensitiveFinancialData {
  if (!encrypted) return { ...DEFAULT_FINANCIAL_DATA };
  try {
    return {
      ...DEFAULT_FINANCIAL_DATA,
      ...decryptSensitivePayload<Partial<SensitiveFinancialData>>(encrypted),
    };
  } catch {
    return { ...DEFAULT_FINANCIAL_DATA };
  }
}

function hydrateLocalProfile(stored: StoredLocalProfile): LifeProfile {
  const { encryptedFinancialPayload, ...rest } = stored;
  return {
    ...rest,
    financial: decryptFinancialSafely(encryptedFinancialPayload),
  };
}

function serializeLocalProfile(profile: LifeProfile): StoredLocalProfile {
  const { financial, ...rest } = profile;
  return {
    ...rest,
    encryptedFinancialPayload: encryptSensitivePayload(financial),
  };
}

/* -------------------------------------------------------------------------- */
/*  Supabase Row Mappers                                                      */
/* -------------------------------------------------------------------------- */
function mapProfileRow(row: Record<string, unknown>): LifeProfile {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    displayName: String(row.display_name ?? ""),
    currentSituation: String(row.current_situation ?? ""),
    location: String(row.location ?? ""),
    ageRange: String(row.age_range ?? ""),
    educationHistory: (row.education_history as LifeProfile["educationHistory"]) ?? [],
    careerSummary: String(row.career_summary ?? ""),
    careerInterests: (row.career_interests as string[]) ?? [],
    skills: (row.skills as LifeProfile["skills"]) ?? [],
    interests: (row.interests as string[]) ?? [],
    personalAmbitions: (row.personal_ambitions as string[]) ?? [],
    personalGoals: (row.personal_goals as LifeProfile["personalGoals"]) ?? [],
    availableTime:
      (row.available_time as LifeProfile["availableTime"]) ??
      createDefaultLifeProfile(String(row.user_id), "").availableTime,
    habits: (row.habits as LifeProfile["habits"]) ?? [],
    preferences:
      (row.preferences as LifeProfile["preferences"]) ??
      createDefaultLifeProfile(String(row.user_id), "").preferences,
    financial: decryptFinancialSafely(
      row.encrypted_financial_payload as string | null
    ),
    financialGoalSummary: String(row.financial_goal_summary ?? ""),
    avatarStoragePath: (row.avatar_storage_path as string | null) ?? null,
    onboardingCompleted: Boolean(row.onboarding_completed),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapScenarioRow(row: Record<string, unknown>): Scenario {
  return {
    id: String(row.id),
    simulationId: String(row.simulation_id),
    userId: String(row.user_id),
    label: String(row.label),
    name: String(row.name),
    tagline: String(row.tagline ?? ""),
    summary: String(row.summary),
    shortTermOutcomes: (row.short_term_outcomes as string[]) ?? [],
    mediumTermPossibilities: (row.medium_term_possibilities as string[]) ?? [],
    longTermPossibilities: (row.long_term_possibilities as string[]) ?? [],
    estimatedCosts: row.estimated_costs as Scenario["estimatedCosts"],
    timeRequirements: row.time_requirements as Scenario["timeRequirements"],
    requiredSkills: (row.required_skills as string[]) ?? [],
    potentialBenefits: (row.potential_benefits as string[]) ?? [],
    possibleRisks: (row.possible_risks as Scenario["possibleRisks"]) ?? [],
    importantAssumptions: (row.important_assumptions as string[]) ?? [],
    uncertainties: (row.uncertainties as string[]) ?? [],
    timeline: (row.timeline as Scenario["timeline"]) ?? [],
    scoringInputs: row.scoring_inputs as Scenario["scoringInputs"],
    scores: row.scores as Scenario["scores"],
    createdAt: String(row.created_at),
  };
}

/* -------------------------------------------------------------------------- */
/*  LIFE PROFILE (MY LIFE TWIN)                                               */
/* -------------------------------------------------------------------------- */
export async function getOrCreateLifeProfile(
  userId: string,
  displayName = "Explorer"
): Promise<LifeProfile> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("life_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw new Error(`Failed to fetch profile: ${error.message}`);
    if (data) return mapProfileRow(data);

    const fresh = createDefaultLifeProfile(userId, displayName);
    const { data: inserted, error: insertError } = await supabase
      .from("life_profiles")
      .insert({
        id: fresh.id,
        user_id: userId,
        display_name: fresh.displayName,
        current_situation: fresh.currentSituation,
        location: fresh.location,
        age_range: fresh.ageRange,
        education_history: fresh.educationHistory,
        career_summary: fresh.careerSummary,
        career_interests: fresh.careerInterests,
        skills: fresh.skills,
        interests: fresh.interests,
        personal_ambitions: fresh.personalAmbitions,
        personal_goals: fresh.personalGoals,
        available_time: fresh.availableTime,
        habits: fresh.habits,
        preferences: fresh.preferences,
        encrypted_financial_payload: encryptSensitivePayload(fresh.financial),
        financial_goal_summary: fresh.financialGoalSummary,
        onboarding_completed: false,
      })
      .select("*")
      .single();

    if (insertError)
      throw new Error(`Failed to initialize profile: ${insertError.message}`);
    return mapProfileRow(inserted);
  }

  // Local development persistence
  const db = readLocalDb();
  const existing = db.profiles.find((p) => p.userId === userId);
  if (existing) return hydrateLocalProfile(existing);

  const fresh = createDefaultLifeProfile(userId, displayName);
  mutateLocalDb((store) => {
    store.profiles.push(serializeLocalProfile(fresh));
  });
  return fresh;
}

export async function updateLifeProfile(
  userId: string,
  patch: Partial<Omit<LifeProfile, "id" | "userId" | "createdAt" | "updatedAt">>
): Promise<LifeProfile> {
  const current = await getOrCreateLifeProfile(userId);
  const merged: LifeProfile = {
    ...current,
    ...patch,
    availableTime: patch.availableTime ?? current.availableTime,
    preferences: patch.preferences ?? current.preferences,
    financial: patch.financial
      ? { ...current.financial, ...patch.financial }
      : current.financial,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("life_profiles")
      .update({
        display_name: merged.displayName,
        current_situation: merged.currentSituation,
        location: merged.location,
        age_range: merged.ageRange,
        education_history: merged.educationHistory,
        career_summary: merged.careerSummary,
        career_interests: merged.careerInterests,
        skills: merged.skills,
        interests: merged.interests,
        personal_ambitions: merged.personalAmbitions,
        personal_goals: merged.personalGoals,
        available_time: merged.availableTime,
        habits: merged.habits,
        preferences: merged.preferences,
        encrypted_financial_payload: encryptSensitivePayload(merged.financial),
        financial_goal_summary: merged.financialGoalSummary,
        avatar_storage_path: merged.avatarStoragePath,
        onboarding_completed: merged.onboardingCompleted,
      })
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) throw new Error(`Failed to update profile: ${error.message}`);
    return mapProfileRow(data);
  }

  mutateLocalDb((store) => {
    const idx = store.profiles.findIndex((p) => p.userId === userId);
    const serialized = serializeLocalProfile(merged);
    if (idx >= 0) store.profiles[idx] = serialized;
    else store.profiles.push(serialized);
  });
  return merged;
}

/* -------------------------------------------------------------------------- */
/*  SIMULATIONS & SCENARIOS                                                   */
/* -------------------------------------------------------------------------- */
export async function listSimulations(userId: string): Promise<Simulation[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data: simRows, error } = await supabase
      .from("simulations")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(`Failed to list simulations: ${error.message}`);
    if (!simRows || simRows.length === 0) return [];

    const simIds = simRows.map((s) => s.id);
    const { data: scenRows, error: scenErr } = await supabase
      .from("scenarios")
      .select("*")
      .eq("user_id", userId)
      .in("simulation_id", simIds)
      .order("label", { ascending: true });

    if (scenErr)
      throw new Error(`Failed to list scenarios: ${scenErr.message}`);

    const scenariosBySim = new Map<string, Scenario[]>();
    for (const row of scenRows ?? []) {
      const mapped = mapScenarioRow(row);
      const list = scenariosBySim.get(mapped.simulationId) ?? [];
      list.push(mapped);
      scenariosBySim.set(mapped.simulationId, list);
    }

    return simRows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      question: String(row.question),
      category: String(row.category),
      variables: row.variables as Simulation["variables"],
      profileSnapshot: row.profile_snapshot as Simulation["profileSnapshot"],
      aiMode: row.ai_mode as Simulation["aiMode"],
      aiModel: String(row.ai_model),
      disclaimer: String(row.disclaimer),
      scenarios: scenariosBySim.get(String(row.id)) ?? [],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }

  const db = readLocalDb();
  return db.simulations
    .filter((s) => s.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveSimulation(simulation: Simulation): Promise<Simulation> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");

    const { error: simError } = await supabase.from("simulations").insert({
      id: simulation.id,
      user_id: simulation.userId,
      title: simulation.title,
      question: simulation.question,
      category: simulation.category,
      variables: simulation.variables,
      profile_snapshot: simulation.profileSnapshot,
      ai_mode: simulation.aiMode,
      ai_model: simulation.aiModel,
      disclaimer: simulation.disclaimer,
    });
    if (simError)
      throw new Error(`Failed to save simulation: ${simError.message}`);

    const scenarioPayload = simulation.scenarios.map((sc) => ({
      id: sc.id,
      simulation_id: simulation.id,
      user_id: simulation.userId,
      label: sc.label,
      name: sc.name,
      tagline: sc.tagline,
      summary: sc.summary,
      short_term_outcomes: sc.shortTermOutcomes,
      medium_term_possibilities: sc.mediumTermPossibilities,
      long_term_possibilities: sc.longTermPossibilities,
      estimated_costs: sc.estimatedCosts,
      time_requirements: sc.timeRequirements,
      required_skills: sc.requiredSkills,
      potential_benefits: sc.potentialBenefits,
      possible_risks: sc.possibleRisks,
      important_assumptions: sc.importantAssumptions,
      uncertainties: sc.uncertainties,
      timeline: sc.timeline,
      scoring_inputs: sc.scoringInputs,
      scores: sc.scores,
    }));

    const { error: scenError } = await supabase
      .from("scenarios")
      .insert(scenarioPayload);
    if (scenError)
      throw new Error(`Failed to save scenarios: ${scenError.message}`);
    return simulation;
  }

  mutateLocalDb((store) => {
    store.simulations.unshift(simulation);
  });
  return simulation;
}

export async function deleteSimulation(
  userId: string,
  simulationId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("simulations")
      .delete()
      .eq("id", simulationId)
      .eq("user_id", userId);
    if (error) throw new Error(`Failed to delete simulation: ${error.message}`);
    return true;
  }

  return mutateLocalDb((store) => {
    const before = store.simulations.length;
    store.simulations = store.simulations.filter(
      (s) => !(s.id === simulationId && s.userId === userId)
    );
    return store.simulations.length < before;
  });
}

/* -------------------------------------------------------------------------- */
/*  LIFE EXPERIMENTS & LOGS                                                   */
/* -------------------------------------------------------------------------- */
export async function listExperiments(userId: string): Promise<LifeExperiment[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");

    const { data: exps, error } = await supabase
      .from("experiments")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(`Failed to list experiments: ${error.message}`);
    if (!exps || exps.length === 0) return [];

    const expIds = exps.map((e) => e.id);
    const { data: logs, error: logsErr } = await supabase
      .from("experiment_logs")
      .select("*")
      .eq("user_id", userId)
      .in("experiment_id", expIds)
      .order("log_date", { ascending: false });

    if (logsErr)
      throw new Error(`Failed to list experiment logs: ${logsErr.message}`);

    const logsByExp = new Map<string, ExperimentLog[]>();
    for (const row of logs ?? []) {
      const mapped: ExperimentLog = {
        id: String(row.id),
        experimentId: String(row.experiment_id),
        userId: String(row.user_id),
        logDate: String(row.log_date),
        completed: Boolean(row.completed),
        minutesSpent: Number(row.minutes_spent),
        metricDelta: Number(row.metric_delta),
        spendOrSaved: Number(row.spend_or_saved),
        energyRating: Number(row.energy_rating),
        reflection: String(row.reflection ?? ""),
        createdAt: String(row.created_at),
      };
      const list = logsByExp.get(mapped.experimentId) ?? [];
      list.push(mapped);
      logsByExp.set(mapped.experimentId, list);
    }

    return exps.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      linkedScenarioId: (row.linked_scenario_id as string | null) ?? null,
      title: String(row.title),
      category: String(row.category),
      description: String(row.description ?? ""),
      durationDays: Number(row.duration_days),
      targetDailyMinutes: Number(row.target_daily_minutes),
      targetMetricLabel: String(row.target_metric_label),
      targetMetricValue: Number(row.target_metric_value),
      targetMetricUnit: String(row.target_metric_unit),
      simulatedExpectation:
        row.simulated_expectation as LifeExperiment["simulatedExpectation"],
      status: row.status as LifeExperiment["status"],
      startDate: String(row.start_date),
      logs: logsByExp.get(String(row.id)) ?? [],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }

  const db = readLocalDb();
  return db.experiments
    .filter((e) => e.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createExperiment(
  experiment: LifeExperiment
): Promise<LifeExperiment> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("experiments").insert({
      id: experiment.id,
      user_id: experiment.userId,
      linked_scenario_id: experiment.linkedScenarioId,
      title: experiment.title,
      category: experiment.category,
      description: experiment.description,
      duration_days: experiment.durationDays,
      target_daily_minutes: experiment.targetDailyMinutes,
      target_metric_label: experiment.targetMetricLabel,
      target_metric_value: experiment.targetMetricValue,
      target_metric_unit: experiment.targetMetricUnit,
      simulated_expectation: experiment.simulatedExpectation,
      status: experiment.status,
      start_date: experiment.startDate,
    });
    if (error) throw new Error(`Failed to create experiment: ${error.message}`);
    return experiment;
  }

  mutateLocalDb((store) => {
    store.experiments.unshift(experiment);
  });
  return experiment;
}

export async function addExperimentLog(
  userId: string,
  experimentId: string,
  log: ExperimentLog
): Promise<ExperimentLog | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    // Verify ownership
    const { data: exp } = await supabase
      .from("experiments")
      .select("id")
      .eq("id", experimentId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!exp) return null;

    const { error } = await supabase.from("experiment_logs").insert({
      id: log.id,
      experiment_id: experimentId,
      user_id: userId,
      log_date: log.logDate,
      completed: log.completed,
      minutes_spent: log.minutesSpent,
      metric_delta: log.metricDelta,
      spend_or_saved: log.spendOrSaved,
      energy_rating: log.energyRating,
      reflection: log.reflection,
    });
    if (error) throw new Error(`Failed to add experiment log: ${error.message}`);
    return log;
  }

  return mutateLocalDb((store) => {
    const exp = store.experiments.find(
      (e) => e.id === experimentId && e.userId === userId
    );
    if (!exp) return null;
    exp.logs.unshift(log);
    exp.updatedAt = new Date().toISOString();
    return log;
  });
}

export async function updateExperimentStatus(
  userId: string,
  experimentId: string,
  status: LifeExperiment["status"]
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("experiments")
      .update({ status })
      .eq("id", experimentId)
      .eq("user_id", userId);
    if (error)
      throw new Error(`Failed to update experiment status: ${error.message}`);
    return true;
  }

  return mutateLocalDb((store) => {
    const exp = store.experiments.find(
      (e) => e.id === experimentId && e.userId === userId
    );
    if (!exp) return false;
    exp.status = status;
    exp.updatedAt = new Date().toISOString();
    return true;
  });
}

/* -------------------------------------------------------------------------- */
/*  AI CONVERSATIONS & MESSAGES                                               */
/* -------------------------------------------------------------------------- */
export async function listConversations(userId: string): Promise<AiConversation[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data: convs, error } = await supabase
      .from("ai_conversations")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error)
      throw new Error(`Failed to list conversations: ${error.message}`);
    if (!convs || convs.length === 0) return [];

    const convIds = convs.map((c) => c.id);
    const { data: msgs, error: msgErr } = await supabase
      .from("ai_messages")
      .select("*")
      .eq("user_id", userId)
      .in("conversation_id", convIds)
      .order("created_at", { ascending: true });

    if (msgErr) throw new Error(`Failed to list messages: ${msgErr.message}`);

    const msgsByConv = new Map<string, AiMessage[]>();
    for (const row of msgs ?? []) {
      const m: AiMessage = {
        id: String(row.id),
        conversationId: String(row.conversation_id),
        userId: String(row.user_id),
        role: row.role as AiMessage["role"],
        content: String(row.content),
        structuredMeta: (row.structured_meta as AiMessage["structuredMeta"]) ?? {},
        aiMode: row.ai_mode as AiMessage["aiMode"],
        createdAt: String(row.created_at),
      };
      const list = msgsByConv.get(m.conversationId) ?? [];
      list.push(m);
      msgsByConv.set(m.conversationId, list);
    }

    return convs.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      linkedSimulationId: (row.linked_simulation_id as string | null) ?? null,
      lastInteractionId: (row.last_interaction_id as string | null) ?? null,
      messages: msgsByConv.get(String(row.id)) ?? [],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }

  const db = readLocalDb();
  return db.conversations
    .filter((c) => c.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function upsertConversationTurn(params: {
  userId: string;
  conversationId?: string | null;
  titleIfNew: string;
  linkedSimulationId?: string | null;
  userMessage: AiMessage;
  assistantMessage: AiMessage;
  lastInteractionId?: string | null;
}): Promise<AiConversation> {
  const now = new Date().toISOString();
  const convId = params.conversationId || crypto.randomUUID();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");

    const { data: existing } = await supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", convId)
      .eq("user_id", params.userId)
      .maybeSingle();

    if (!existing) {
      const { error } = await supabase.from("ai_conversations").insert({
        id: convId,
        user_id: params.userId,
        title: params.titleIfNew,
        linked_simulation_id: params.linkedSimulationId ?? null,
        last_interaction_id: params.lastInteractionId ?? null,
      });
      if (error)
        throw new Error(`Failed to create conversation: ${error.message}`);
    } else {
      await supabase
        .from("ai_conversations")
        .update({
          last_interaction_id: params.lastInteractionId ?? null,
          updated_at: now,
        })
        .eq("id", convId)
        .eq("user_id", params.userId);
    }

    const { error: msgError } = await supabase.from("ai_messages").insert([
      {
        id: params.userMessage.id,
        conversation_id: convId,
        user_id: params.userId,
        role: "user",
        content: params.userMessage.content,
        structured_meta: params.userMessage.structuredMeta,
        ai_mode: params.userMessage.aiMode,
      },
      {
        id: params.assistantMessage.id,
        conversation_id: convId,
        user_id: params.userId,
        role: "assistant",
        content: params.assistantMessage.content,
        structured_meta: params.assistantMessage.structuredMeta,
        ai_mode: params.assistantMessage.aiMode,
      },
    ]);
    if (msgError)
      throw new Error(`Failed to save conversation turn: ${msgError.message}`);

    const all = await listConversations(params.userId);
    const updated = all.find((c) => c.id === convId);
    if (!updated) throw new Error("Conversation not found after save.");
    return updated;
  }

  return mutateLocalDb((store) => {
    let conv = store.conversations.find(
      (c) => c.id === convId && c.userId === params.userId
    );
    if (!conv) {
      conv = {
        id: convId,
        userId: params.userId,
        title: params.titleIfNew,
        linkedSimulationId: params.linkedSimulationId ?? null,
        lastInteractionId: params.lastInteractionId ?? null,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      store.conversations.unshift(conv);
    }
    conv.lastInteractionId = params.lastInteractionId ?? conv.lastInteractionId;
    conv.messages.push(
      { ...params.userMessage, conversationId: conv.id },
      { ...params.assistantMessage, conversationId: conv.id }
    );
    conv.updatedAt = now;
    return conv;
  });
}

/* -------------------------------------------------------------------------- */
/*  PROGRESS MILESTONES & SAVINGS LEDGER                                      */
/* -------------------------------------------------------------------------- */
export async function listMilestones(userId: string): Promise<ProgressMilestone[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("progress_milestones")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Failed to list milestones: ${error.message}`);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      title: String(r.title),
      category: r.category as ProgressMilestone["category"],
      status: r.status as ProgressMilestone["status"],
      progressPercent: Number(r.progress_percent),
      targetDate: (r.target_date as string | null) ?? null,
      completedAt: (r.completed_at as string | null) ?? null,
      notes: String(r.notes ?? ""),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  return readLocalDb()
    .milestones.filter((m) => m.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createMilestone(
  milestone: ProgressMilestone
): Promise<ProgressMilestone> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("progress_milestones").insert({
      id: milestone.id,
      user_id: milestone.userId,
      title: milestone.title,
      category: milestone.category,
      status: milestone.status,
      progress_percent: milestone.progressPercent,
      target_date: milestone.targetDate,
      completed_at: milestone.completedAt,
      notes: milestone.notes,
    });
    if (error) throw new Error(`Failed to create milestone: ${error.message}`);
    return milestone;
  }

  mutateLocalDb((store) => {
    store.milestones.unshift(milestone);
  });
  return milestone;
}

export async function updateMilestone(
  userId: string,
  milestoneId: string,
  patch: Partial<Pick<ProgressMilestone, "title" | "status" | "progressPercent" | "notes">>
): Promise<ProgressMilestone | null> {
  const now = new Date().toISOString();
  const completedAt =
    patch.status === "completed" || patch.progressPercent === 100 ? now : undefined;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const updatePayload: Record<string, unknown> = {};
    if (patch.title !== undefined) updatePayload.title = patch.title;
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.progressPercent !== undefined)
      updatePayload.progress_percent = patch.progressPercent;
    if (patch.notes !== undefined) updatePayload.notes = patch.notes;
    if (completedAt) updatePayload.completed_at = completedAt;

    const { data, error } = await supabase
      .from("progress_milestones")
      .update(updatePayload)
      .eq("id", milestoneId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();

    if (error) throw new Error(`Failed to update milestone: ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      userId: String(data.user_id),
      title: String(data.title),
      category: data.category as ProgressMilestone["category"],
      status: data.status as ProgressMilestone["status"],
      progressPercent: Number(data.progress_percent),
      targetDate: (data.target_date as string | null) ?? null,
      completedAt: (data.completed_at as string | null) ?? null,
      notes: String(data.notes ?? ""),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  return mutateLocalDb((store) => {
    const m = store.milestones.find(
      (item) => item.id === milestoneId && item.userId === userId
    );
    if (!m) return null;
    if (patch.title !== undefined) m.title = patch.title;
    if (patch.status !== undefined) m.status = patch.status;
    if (patch.progressPercent !== undefined)
      m.progressPercent = patch.progressPercent;
    if (patch.notes !== undefined) m.notes = patch.notes;
    if (completedAt) m.completedAt = completedAt;
    m.updatedAt = now;
    return m;
  });
}

export async function listSavingsEntries(userId: string): Promise<SavingsEntry[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("savings_entries")
      .select("*")
      .eq("user_id", userId)
      .order("entry_date", { ascending: false });
    if (error) throw new Error(`Failed to list savings: ${error.message}`);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      amount: Number(r.amount),
      currency: String(r.currency),
      label: String(r.label),
      entryDate: String(r.entry_date),
      createdAt: String(r.created_at),
    }));
  }

  return readLocalDb()
    .savingsEntries.filter((s) => s.userId === userId)
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
}

export async function createSavingsEntry(
  entry: SavingsEntry
): Promise<SavingsEntry> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("savings_entries").insert({
      id: entry.id,
      user_id: entry.userId,
      amount: entry.amount,
      currency: entry.currency,
      label: entry.label,
      entry_date: entry.entryDate,
    });
    if (error) throw new Error(`Failed to record savings: ${error.message}`);
    return entry;
  }

  mutateLocalDb((store) => {
    store.savingsEntries.unshift(entry);
  });
  return entry;
}

/* -------------------------------------------------------------------------- */
/*  PRIVACY SETTINGS, DATA EXPORT, STORAGE & FULL ACCOUNT ERASURE             */
/* -------------------------------------------------------------------------- */
export async function getOrCreatePrivacySettings(
  userId: string
): Promise<PrivacySettings> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("privacy_settings")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error)
      throw new Error(`Failed to load privacy settings: ${error.message}`);
    if (data) {
      return {
        userId: String(data.user_id),
        shareProfileWithAi: Boolean(data.share_profile_with_ai),
        shareFinancialBandsWithAi: Boolean(data.share_financial_bands_with_ai),
        allowScenarioHistoryContext: Boolean(data.allow_scenario_history_context),
        allowAnonymizedExport: Boolean(data.allow_anonymized_export),
        encryptSensitiveFields: Boolean(data.encrypt_sensitive_fields),
        publicProfileEnabled: false,
        lastExportAt: (data.last_export_at as string | null) ?? null,
        updatedAt: String(data.updated_at),
      };
    }

    const fresh = createDefaultPrivacySettings(userId);
    await supabase.from("privacy_settings").insert({
      user_id: userId,
      share_profile_with_ai: fresh.shareProfileWithAi,
      share_financial_bands_with_ai: fresh.shareFinancialBandsWithAi,
      allow_scenario_history_context: fresh.allowScenarioHistoryContext,
      allow_anonymized_export: fresh.allowAnonymizedExport,
      encrypt_sensitive_fields: fresh.encryptSensitiveFields,
      public_profile_enabled: false,
    });
    return fresh;
  }

  const db = readLocalDb();
  const existing = db.privacySettings.find((p) => p.userId === userId);
  if (existing) return existing;
  const fresh = createDefaultPrivacySettings(userId);
  mutateLocalDb((store) => {
    store.privacySettings.push(fresh);
  });
  return fresh;
}

export async function updatePrivacySettings(
  userId: string,
  patch: Partial<
    Omit<PrivacySettings, "userId" | "publicProfileEnabled" | "updatedAt">
  >
): Promise<PrivacySettings> {
  const current = await getOrCreatePrivacySettings(userId);
  const updated: PrivacySettings = {
    ...current,
    ...patch,
    publicProfileEnabled: false, // Enforced invariant: never public
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("privacy_settings")
      .update({
        share_profile_with_ai: updated.shareProfileWithAi,
        share_financial_bands_with_ai: updated.shareFinancialBandsWithAi,
        allow_scenario_history_context: updated.allowScenarioHistoryContext,
        allow_anonymized_export: updated.allowAnonymizedExport,
        encrypt_sensitive_fields: updated.encryptSensitiveFields,
        last_export_at: updated.lastExportAt,
      })
      .eq("user_id", userId);
    if (error)
      throw new Error(`Failed to update privacy settings: ${error.message}`);
    return updated;
  }

  mutateLocalDb((store) => {
    const idx = store.privacySettings.findIndex((p) => p.userId === userId);
    if (idx >= 0) store.privacySettings[idx] = updated;
    else store.privacySettings.push(updated);
  });
  return updated;
}

export async function exportAllUserData(userId: string) {
  const [
    profile,
    simulations,
    experiments,
    conversations,
    milestones,
    savings,
    privacy,
    twinMemories,
    journalEntries,
    opportunityBookmarks,
    calendarEvents,
  ] = await Promise.all([
    getOrCreateLifeProfile(userId),
    listSimulations(userId),
    listExperiments(userId),
    listConversations(userId),
    listMilestones(userId),
    listSavingsEntries(userId),
    getOrCreatePrivacySettings(userId),
    listTwinMemories(userId),
    listJournalEntries(userId),
    listOpportunityBookmarks(userId),
    listCalendarEvents(userId),
  ]);

  await updatePrivacySettings(userId, { lastExportAt: new Date().toISOString() });

  return {
    exportedAt: new Date().toISOString(),
    application: "LIFELOOP — AI Personal Life Simulator",
    privacyNotice:
      "This export contains your private Life Twin, simulations, experiments, memories, decision journal, calendar events, and conversations. Store securely.",
    profile,
    simulations,
    experiments,
    conversations,
    milestones,
    savingsEntries: savings,
    twinMemories,
    journalEntries,
    opportunityBookmarks,
    calendarEvents,
    privacySettings: privacy,
  };
}

export async function uploadPrivateUserFile(params: {
  userId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<{ storagePath: string; mode: "supabase" | "local-dev" }> {
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const objectPath = `${params.userId}/${Date.now()}-${safeName}`;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.storage
      .from("lifeloop-private")
      .upload(objectPath, params.bytes, {
        contentType: params.mimeType,
        upsert: true,
      });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    return { storagePath: objectPath, mode: "supabase" };
  }

  // Local dev private storage folder (gitignored under /data)
  const localDir = path.join(process.cwd(), "data", "private-uploads", params.userId);
  fs.mkdirSync(localDir, { recursive: true });
  const localFile = path.join(localDir, `${Date.now()}-${safeName}`);
  fs.writeFileSync(localFile, params.bytes);
  return { storagePath: objectPath, mode: "local-dev" };
}

export async function purgeAllUserData(userId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");

    // Delete all user-scoped records (RLS guarantees scope to auth.uid())
    await supabase.from("twin_memories").delete().eq("user_id", userId);
    await supabase.from("decision_journal_entries").delete().eq("user_id", userId);
    await supabase.from("opportunity_bookmarks").delete().eq("user_id", userId);
    await supabase.from("calendar_events").delete().eq("user_id", userId);
    await supabase.from("experiment_logs").delete().eq("user_id", userId);
    await supabase.from("experiments").delete().eq("user_id", userId);
    await supabase.from("ai_messages").delete().eq("user_id", userId);
    await supabase.from("ai_conversations").delete().eq("user_id", userId);
    await supabase.from("scenarios").delete().eq("user_id", userId);
    await supabase.from("simulations").delete().eq("user_id", userId);
    await supabase.from("progress_milestones").delete().eq("user_id", userId);
    await supabase.from("savings_entries").delete().eq("user_id", userId);
    await supabase.from("privacy_settings").delete().eq("user_id", userId);
    await supabase.from("life_profiles").delete().eq("user_id", userId);

    // Best-effort purge of private storage objects
    const { data: files } = await supabase.storage
      .from("lifeloop-private")
      .list(userId);
    if (files && files.length > 0) {
      await supabase.storage
        .from("lifeloop-private")
        .remove(files.map((f) => `${userId}/${f.name}`));
    }

    // Delete Supabase Auth account if service role key is configured on server
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin.auth.admin.deleteUser(userId);
    }
    return;
  }

  // Local development full purge
  mutateLocalDb((store) => {
    store.users = store.users.filter((u) => u.id !== userId);
    store.profiles = store.profiles.filter((p) => p.userId !== userId);
    store.simulations = store.simulations.filter((s) => s.userId !== userId);
    store.experiments = store.experiments.filter((e) => e.userId !== userId);
    store.conversations = store.conversations.filter((c) => c.userId !== userId);
    store.milestones = store.milestones.filter((m) => m.userId !== userId);
    store.savingsEntries = store.savingsEntries.filter((s) => s.userId !== userId);
    store.privacySettings = store.privacySettings.filter(
      (p) => p.userId !== userId
    );
    store.twinMemories = store.twinMemories.filter((m) => m.userId !== userId);
    store.journalEntries = store.journalEntries.filter((j) => j.userId !== userId);
    store.opportunityBookmarks = store.opportunityBookmarks.filter(
      (b) => b.userId !== userId
    );
    store.calendarEvents = store.calendarEvents.filter((c) => c.userId !== userId);
  });

  const uploadDir = path.join(process.cwd(), "data", "private-uploads", userId);
  if (fs.existsSync(uploadDir)) {
    fs.rmSync(uploadDir, { recursive: true, force: true });
  }
}

/* -------------------------------------------------------------------------- */
/*  AI DIGITAL TWIN MEMORY (User-Controlled)                                  */
/* -------------------------------------------------------------------------- */
export async function listTwinMemories(userId: string): Promise<TwinMemoryItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("twin_memories")
      .select("*")
      .eq("user_id", userId)
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false });
    if (error) throw new Error(`Failed to list twin memories: ${error.message}`);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      category: r.category as TwinMemoryItem["category"],
      title: String(r.title),
      content: String(r.content),
      sourceType: String(r.source_type ?? "manual"),
      sourceId: (r.source_id as string | null) ?? null,
      importance: Number(r.importance ?? 3),
      pinned: Boolean(r.pinned),
      includeInAi: Boolean(r.include_in_ai),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  return readLocalDb()
    .twinMemories.filter((m) => m.userId === userId)
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export async function createTwinMemory(
  memory: TwinMemoryItem
): Promise<TwinMemoryItem> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("twin_memories").insert({
      id: memory.id,
      user_id: memory.userId,
      category: memory.category,
      title: memory.title,
      content: memory.content,
      source_type: memory.sourceType,
      source_id: memory.sourceId,
      importance: memory.importance,
      pinned: memory.pinned,
      include_in_ai: memory.includeInAi,
    });
    if (error) throw new Error(`Failed to create memory: ${error.message}`);
    return memory;
  }

  mutateLocalDb((store) => {
    store.twinMemories.unshift(memory);
  });
  return memory;
}

export async function updateTwinMemory(
  userId: string,
  memoryId: string,
  patch: Partial<
    Pick<
      TwinMemoryItem,
      "title" | "content" | "category" | "importance" | "pinned" | "includeInAi"
    >
  >
): Promise<TwinMemoryItem | null> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const payload: Record<string, unknown> = {};
    if (patch.title !== undefined) payload.title = patch.title;
    if (patch.content !== undefined) payload.content = patch.content;
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.importance !== undefined) payload.importance = patch.importance;
    if (patch.pinned !== undefined) payload.pinned = patch.pinned;
    if (patch.includeInAi !== undefined) payload.include_in_ai = patch.includeInAi;

    const { data, error } = await supabase
      .from("twin_memories")
      .update(payload)
      .eq("id", memoryId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(`Failed to update memory: ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      userId: String(data.user_id),
      category: data.category as TwinMemoryItem["category"],
      title: String(data.title),
      content: String(data.content),
      sourceType: String(data.source_type ?? "manual"),
      sourceId: (data.source_id as string | null) ?? null,
      importance: Number(data.importance ?? 3),
      pinned: Boolean(data.pinned),
      includeInAi: Boolean(data.include_in_ai),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  return mutateLocalDb((store) => {
    const item = store.twinMemories.find(
      (m) => m.id === memoryId && m.userId === userId
    );
    if (!item) return null;
    Object.assign(item, patch, { updatedAt: now });
    return item;
  });
}

export async function deleteTwinMemory(
  userId: string,
  memoryId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("twin_memories")
      .delete()
      .eq("id", memoryId)
      .eq("user_id", userId);
    if (error) throw new Error(`Failed to delete memory: ${error.message}`);
    return true;
  }

  return mutateLocalDb((store) => {
    const before = store.twinMemories.length;
    store.twinMemories = store.twinMemories.filter(
      (m) => !(m.id === memoryId && m.userId === userId)
    );
    return store.twinMemories.length < before;
  });
}

/* -------------------------------------------------------------------------- */
/*  DECISION JOURNAL                                                          */
/* -------------------------------------------------------------------------- */
export async function listJournalEntries(
  userId: string
): Promise<DecisionJournalEntry[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("decision_journal_entries")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Failed to list journal entries: ${error.message}`);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      linkedSimulationId: (r.linked_simulation_id as string | null) ?? null,
      linkedScenarioId: (r.linked_scenario_id as string | null) ?? null,
      title: String(r.title),
      decisionMade: String(r.decision_made),
      rationale: String(r.rationale),
      expectedOutcome: String(r.expected_outcome ?? ""),
      assumptions: (r.assumptions as string[]) ?? [],
      confidenceLevel: Number(r.confidence_level ?? 65),
      reviewDate: (r.review_date as string | null) ?? null,
      status: r.status as DecisionJournalEntry["status"],
      actualOutcome: String(r.actual_outcome ?? ""),
      lessonsLearned: String(r.lessons_learned ?? ""),
      outcomeRating: r.outcome_rating != null ? Number(r.outcome_rating) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  return readLocalDb()
    .journalEntries.filter((e) => e.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createJournalEntry(
  entry: DecisionJournalEntry
): Promise<DecisionJournalEntry> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("decision_journal_entries").insert({
      id: entry.id,
      user_id: entry.userId,
      linked_simulation_id: entry.linkedSimulationId,
      linked_scenario_id: entry.linkedScenarioId,
      title: entry.title,
      decision_made: entry.decisionMade,
      rationale: entry.rationale,
      expected_outcome: entry.expectedOutcome,
      assumptions: entry.assumptions,
      confidence_level: entry.confidenceLevel,
      review_date: entry.reviewDate,
      status: entry.status,
      actual_outcome: entry.actualOutcome,
      lessons_learned: entry.lessonsLearned,
      outcome_rating: entry.outcomeRating,
    });
    if (error) throw new Error(`Failed to create journal entry: ${error.message}`);
    return entry;
  }

  mutateLocalDb((store) => {
    store.journalEntries.unshift(entry);
  });
  return entry;
}

export async function updateJournalEntry(
  userId: string,
  entryId: string,
  patch: Partial<
    Pick<
      DecisionJournalEntry,
      "status" | "actualOutcome" | "lessonsLearned" | "outcomeRating"
    >
  >
): Promise<DecisionJournalEntry | null> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const payload: Record<string, unknown> = {};
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.actualOutcome !== undefined) payload.actual_outcome = patch.actualOutcome;
    if (patch.lessonsLearned !== undefined) payload.lessons_learned = patch.lessonsLearned;
    if (patch.outcomeRating !== undefined) payload.outcome_rating = patch.outcomeRating;

    const { data, error } = await supabase
      .from("decision_journal_entries")
      .update(payload)
      .eq("id", entryId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(`Failed to update journal entry: ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      userId: String(data.user_id),
      linkedSimulationId: (data.linked_simulation_id as string | null) ?? null,
      linkedScenarioId: (data.linked_scenario_id as string | null) ?? null,
      title: String(data.title),
      decisionMade: String(data.decision_made),
      rationale: String(data.rationale),
      expectedOutcome: String(data.expected_outcome ?? ""),
      assumptions: (data.assumptions as string[]) ?? [],
      confidenceLevel: Number(data.confidence_level ?? 65),
      reviewDate: (data.review_date as string | null) ?? null,
      status: data.status as DecisionJournalEntry["status"],
      actualOutcome: String(data.actual_outcome ?? ""),
      lessonsLearned: String(data.lessons_learned ?? ""),
      outcomeRating: data.outcome_rating != null ? Number(data.outcome_rating) : null,
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  return mutateLocalDb((store) => {
    const entry = store.journalEntries.find(
      (e) => e.id === entryId && e.userId === userId
    );
    if (!entry) return null;
    Object.assign(entry, patch, { updatedAt: now });
    return entry;
  });
}

export async function deleteJournalEntry(
  userId: string,
  entryId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("decision_journal_entries")
      .delete()
      .eq("id", entryId)
      .eq("user_id", userId);
    if (error) throw new Error(`Failed to delete journal entry: ${error.message}`);
    return true;
  }

  return mutateLocalDb((store) => {
    const before = store.journalEntries.length;
    store.journalEntries = store.journalEntries.filter(
      (e) => !(e.id === entryId && e.userId === userId)
    );
    return store.journalEntries.length < before;
  });
}

/* -------------------------------------------------------------------------- */
/*  OPPORTUNITY RADAR BOOKMARKS                                               */
/* -------------------------------------------------------------------------- */
export async function listOpportunityBookmarks(
  userId: string
): Promise<OpportunityBookmark[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("opportunity_bookmarks")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error)
      throw new Error(`Failed to list opportunity bookmarks: ${error.message}`);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      externalId: String(r.external_id),
      title: String(r.title),
      provider: String(r.provider),
      category: String(r.category),
      url: String(r.url ?? ""),
      summary: String(r.summary ?? ""),
      estimatedCost: String(r.estimated_cost ?? ""),
      timeCommitment: String(r.time_commitment ?? ""),
      matchedSkills: (r.matched_skills as string[]) ?? [],
      relevanceScore: Number(r.relevance_score ?? 70),
      status: r.status as OpportunityBookmark["status"],
      sourceFeedUrl: (r.source_feed_url as string | null) ?? null,
      createdAt: String(r.created_at),
    }));
  }

  return readLocalDb()
    .opportunityBookmarks.filter((b) => b.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveOpportunityBookmark(
  bookmark: OpportunityBookmark
): Promise<OpportunityBookmark> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("opportunity_bookmarks").insert({
      id: bookmark.id,
      user_id: bookmark.userId,
      external_id: bookmark.externalId,
      title: bookmark.title,
      provider: bookmark.provider,
      category: bookmark.category,
      url: bookmark.url,
      summary: bookmark.summary,
      estimated_cost: bookmark.estimatedCost,
      time_commitment: bookmark.timeCommitment,
      matched_skills: bookmark.matchedSkills,
      relevance_score: bookmark.relevanceScore,
      status: bookmark.status,
      source_feed_url: bookmark.sourceFeedUrl,
    });
    if (error)
      throw new Error(`Failed to save opportunity bookmark: ${error.message}`);
    return bookmark;
  }

  mutateLocalDb((store) => {
    const idx = store.opportunityBookmarks.findIndex(
      (b) => b.userId === bookmark.userId && b.externalId === bookmark.externalId
    );
    if (idx >= 0) store.opportunityBookmarks[idx] = bookmark;
    else store.opportunityBookmarks.unshift(bookmark);
  });
  return bookmark;
}

export async function deleteOpportunityBookmark(
  userId: string,
  bookmarkId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("opportunity_bookmarks")
      .delete()
      .eq("id", bookmarkId)
      .eq("user_id", userId);
    if (error) throw new Error(`Failed to remove bookmark: ${error.message}`);
    return true;
  }

  return mutateLocalDb((store) => {
    const before = store.opportunityBookmarks.length;
    store.opportunityBookmarks = store.opportunityBookmarks.filter(
      (b) => !(b.id === bookmarkId && b.userId === userId)
    );
    return store.opportunityBookmarks.length < before;
  });
}

/* -------------------------------------------------------------------------- */
/*  CALENDAR INTEGRATION EVENTS                                               */
/* -------------------------------------------------------------------------- */
export async function listCalendarEvents(
  userId: string
): Promise<CalendarEventItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .order("start_iso", { ascending: true });
    if (error) throw new Error(`Failed to list calendar events: ${error.message}`);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      sourceType: r.source_type as CalendarEventItem["sourceType"],
      sourceId: (r.source_id as string | null) ?? null,
      title: String(r.title),
      description: String(r.description ?? ""),
      startIso: String(r.start_iso),
      durationMinutes: Number(r.duration_minutes ?? 45),
      recurrenceRule: String(r.recurrence_rule ?? ""),
      createdAt: String(r.created_at),
    }));
  }

  return readLocalDb()
    .calendarEvents.filter((c) => c.userId === userId)
    .sort((a, b) => a.startIso.localeCompare(b.startIso));
}

export async function createCalendarEvent(
  event: CalendarEventItem
): Promise<CalendarEventItem> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase.from("calendar_events").insert({
      id: event.id,
      user_id: event.userId,
      source_type: event.sourceType,
      source_id: event.sourceId,
      title: event.title,
      description: event.description,
      start_iso: event.startIso,
      duration_minutes: event.durationMinutes,
      recurrence_rule: event.recurrenceRule,
    });
    if (error) throw new Error(`Failed to create calendar event: ${error.message}`);
    return event;
  }

  mutateLocalDb((store) => {
    store.calendarEvents.push(event);
  });
  return event;
}

export async function deleteCalendarEvent(
  userId: string,
  eventId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase client unavailable.");
    const { error } = await supabase
      .from("calendar_events")
      .delete()
      .eq("id", eventId)
      .eq("user_id", userId);
    if (error) throw new Error(`Failed to delete calendar event: ${error.message}`);
    return true;
  }

  return mutateLocalDb((store) => {
    const before = store.calendarEvents.length;
    store.calendarEvents = store.calendarEvents.filter(
      (c) => !(c.id === eventId && c.userId === userId)
    );
    return store.calendarEvents.length < before;
  });
}
