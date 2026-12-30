"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import type {
  EducationItem,
  GoalItem,
  HabitItem,
  LifeProfile,
  SkillItem,
} from "@/types/lifeloop";

const STEPS = [
  { id: 0, label: "Situation & Career" },
  { id: 1, label: "Skills & Education" },
  { id: 2, label: "Time & Habits" },
  { id: 3, label: "Finances & Preferences" },
];

export function LifeTwinEditor({
  mode = "profile",
}: {
  mode?: "onboarding" | "profile";
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<LifeProfile | null>(null);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quick-add input state
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillCategory, setNewSkillCategory] = useState("Technical");
  const [newSkillProf, setNewSkillProf] = useState(55);
  const [newEduInstitution, setNewEduInstitution] = useState("");
  const [newEduDegree, setNewEduDegree] = useState("");
  const [newEduField, setNewEduField] = useState("");
  const [newHabitName, setNewHabitName] = useState("");
  const [newHabitMinutes, setNewHabitMinutes] = useState(30);
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalHorizon, setNewGoalHorizon] = useState<"short" | "medium" | "long">("medium");
  const [newInterest, setNewInterest] = useState("");
  const [newAmbition, setNewAmbition] = useState("");
  const [newCareerInterest, setNewCareerInterest] = useState("");

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (data.profile) setProfile(data.profile);
      })
      .catch(() => setError("Failed to load your Life Twin profile."))
      .finally(() => setLoading(false));
  }, []);

  async function saveProfile(markOnboardingComplete = false) {
    if (!profile) return;
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const payload = {
        displayName: profile.displayName,
        currentSituation: profile.currentSituation,
        location: profile.location,
        ageRange: profile.ageRange,
        educationHistory: profile.educationHistory,
        careerSummary: profile.careerSummary,
        careerInterests: profile.careerInterests,
        skills: profile.skills,
        interests: profile.interests,
        personalAmbitions: profile.personalAmbitions,
        personalGoals: profile.personalGoals,
        availableTime: profile.availableTime,
        habits: profile.habits,
        preferences: profile.preferences,
        financial: profile.financial,
        financialGoalSummary: profile.financialGoalSummary,
        onboardingCompleted:
          markOnboardingComplete || profile.onboardingCompleted,
      };
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save profile changes.");
      } else {
        setProfile(data.profile);
        setStatusMessage("My Life Twin saved and financial data encrypted.");
        if (mode === "onboarding" && markOnboardingComplete) {
          router.push("/dashboard");
        }
      }
    } catch {
      setError("Network error saving your Life Twin.");
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (mode === "onboarding" && step < STEPS.length - 1) {
      setStep((s) => s + 1);
      return;
    }
    void saveProfile(mode === "onboarding");
  }

  if (loading || !profile) {
    return (
      <div className="ll-glass h-80 animate-pulse rounded-3xl p-8" />
    );
  }

  const weeklyHours = (
    profile.availableTime.weekdayHours * 5 +
    profile.availableTime.weekendHours * 2
  ).toFixed(1);

  const showSection = (sectionIndex: number) =>
    mode === "profile" || step === sectionIndex;

  return (
    <form onSubmit={handleFormSubmit} className="space-y-6">
      {/* Multi-step progress header for Onboarding */}
      {mode === "onboarding" && (
        <nav
          aria-label="Profile setup progress"
          className="ll-glass rounded-2xl p-4"
        >
          <ol className="grid gap-2 sm:grid-cols-4">
            {STEPS.map((s) => {
              const isCurrent = step === s.id;
              const isDone = step > s.id;
              return (
                <li key={s.id} aria-current={isCurrent ? "step" : undefined}>
                  <button
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      isCurrent
                        ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                        : isDone
                          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                          : "border-white/10 bg-white/[0.02] text-slate-400"
                    }`}
                  >
                    <span className="font-mono-telemetry">0{s.id + 1}</span>
                    <span>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      {/* SECTION 1: CURRENT SITUATION, CAREER, INTERESTS & AMBITIONS */}
      {showSection(0) && (
        <section className="ll-glass rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-indigo-500/15 pb-3">
            <Sparkles aria-hidden="true" className="h-5 w-5 text-purple-300" />
            <h2 className="text-lg font-bold text-slate-50">
              1. Current Situation, Career &amp; Ambitions
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="twin-name" className="mb-1 block text-xs font-medium text-slate-300">
                Display Name
              </label>
              <input
                id="twin-name"
                type="text"
                required
                value={profile.displayName}
                onChange={(e) =>
                  setProfile({ ...profile, displayName: e.target.value })
                }
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="twin-location" className="mb-1 block text-xs font-medium text-slate-300">
                Current City / Location
              </label>
              <input
                id="twin-location"
                type="text"
                value={profile.location}
                onChange={(e) =>
                  setProfile({ ...profile, location: e.target.value })
                }
                placeholder="e.g. Bengaluru, Austin, London"
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="twin-age" className="mb-1 block text-xs font-medium text-slate-300">
                Life Stage / Age Range
              </label>
              <select
                id="twin-age"
                value={profile.ageRange}
                onChange={(e) =>
                  setProfile({ ...profile, ageRange: e.target.value })
                }
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 py-2 text-sm text-slate-100"
              >
                <option value="18-21">18–21 (Student / Early)</option>
                <option value="22-29">22–29 (Early Career)</option>
                <option value="30-39">30–39 (Mid Career / Builder)</option>
                <option value="40-49">40–49 (Senior / Pivot)</option>
                <option value="50+">50+ (Executive / Second Act)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="twin-situation" className="mb-1 block text-xs font-medium text-slate-300">
              Current Life Situation
            </label>
            <textarea
              id="twin-situation"
              rows={3}
              value={profile.currentSituation}
              onChange={(e) =>
                setProfile({ ...profile, currentSituation: e.target.value })
              }
              placeholder="e.g. Final-year graduate preparing for government exams while curious about software engineering and financial independence."
              className="w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3.5 py-2.5 text-sm text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="twin-career" className="mb-1 block text-xs font-medium text-slate-300">
              Current Career / Role Summary
            </label>
            <input
              id="twin-career"
              type="text"
              value={profile.careerSummary}
              onChange={(e) =>
                setProfile({ ...profile, careerSummary: e.target.value })
              }
              placeholder="e.g. Operations Analyst (2 yrs) or Full-time Exam Candidate"
              className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          {/* Tag lists: Career Interests, Personal Interests, Personal Ambitions */}
          <div className="grid gap-5 md:grid-cols-3">
            {/* Career Interests */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-cyan-300">Career Interests</p>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  aria-label="Add career interest"
                  value={newCareerInterest}
                  onChange={(e) => setNewCareerInterest(e.target.value)}
                  placeholder="AI Engineering..."
                  className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-indigo-400/25 bg-[#060b1e] px-2.5 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCareerInterest.trim()) return;
                    setProfile({
                      ...profile,
                      careerInterests: [
                        ...profile.careerInterests,
                        newCareerInterest.trim(),
                      ],
                    });
                    setNewCareerInterest("");
                  }}
                  aria-label="Add career interest"
                  className="rounded-lg bg-cyan-500/20 px-2.5 text-cyan-200 hover:bg-cyan-500/30"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profile.careerInterests.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-100"
                  >
                    {item}
                    <button
                      type="button"
                      aria-label={`Remove ${item}`}
                      onClick={() =>
                        setProfile({
                          ...profile,
                          careerInterests: profile.careerInterests.filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                      className="text-cyan-300 hover:text-rose-300"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Interests */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-purple-300">Personal Interests</p>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  aria-label="Add personal interest"
                  value={newInterest}
                  onChange={(e) => setNewInterest(e.target.value)}
                  placeholder="Design, Fitness..."
                  className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-indigo-400/25 bg-[#060b1e] px-2.5 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newInterest.trim()) return;
                    setProfile({
                      ...profile,
                      interests: [...profile.interests, newInterest.trim()],
                    });
                    setNewInterest("");
                  }}
                  aria-label="Add personal interest"
                  className="rounded-lg bg-purple-500/20 px-2.5 text-purple-200 hover:bg-purple-500/30"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profile.interests.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-full border border-purple-400/30 bg-purple-500/10 px-2.5 py-1 text-xs text-purple-100"
                  >
                    {item}
                    <button
                      type="button"
                      aria-label={`Remove ${item}`}
                      onClick={() =>
                        setProfile({
                          ...profile,
                          interests: profile.interests.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-purple-300 hover:text-rose-300"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Personal Ambitions */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-xs font-semibold text-emerald-300">Personal Ambitions</p>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  aria-label="Add personal ambition"
                  value={newAmbition}
                  onChange={(e) => setNewAmbition(e.target.value)}
                  placeholder="Remote freedom..."
                  className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-indigo-400/25 bg-[#060b1e] px-2.5 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newAmbition.trim()) return;
                    setProfile({
                      ...profile,
                      personalAmbitions: [
                        ...profile.personalAmbitions,
                        newAmbition.trim(),
                      ],
                    });
                    setNewAmbition("");
                  }}
                  aria-label="Add personal ambition"
                  className="rounded-lg bg-emerald-500/20 px-2.5 text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profile.personalAmbitions.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-100"
                  >
                    {item}
                    <button
                      type="button"
                      aria-label={`Remove ${item}`}
                      onClick={() =>
                        setProfile({
                          ...profile,
                          personalAmbitions: profile.personalAmbitions.filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                      className="text-emerald-300 hover:text-rose-300"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: SKILLS, EDUCATION & PERSONAL GOALS */}
      {showSection(1) && (
        <section className="ll-glass rounded-3xl p-6 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-indigo-500/15 pb-3">
            <GraduationCap aria-hidden="true" className="h-5 w-5 text-cyan-300" />
            <h2 className="text-lg font-bold text-slate-50">
              2. Skills, Education History &amp; Personal Goals
            </h2>
          </div>

          {/* Skills Builder */}
          <div>
            <h3 className="text-sm font-semibold text-slate-200">Current Skills</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                aria-label="Skill name"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="e.g. Python, SQL, Public Speaking"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100 sm:col-span-2"
              />
              <input
                type="text"
                aria-label="Skill category"
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                placeholder="Category"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSkillName.trim()) return;
                  const level: SkillItem["level"] =
                    newSkillProf >= 80
                      ? "expert"
                      : newSkillProf >= 60
                        ? "advanced"
                        : newSkillProf >= 35
                          ? "intermediate"
                          : "beginner";
                  setProfile({
                    ...profile,
                    skills: [
                      ...profile.skills,
                      {
                        id: crypto.randomUUID(),
                        name: newSkillName.trim(),
                        category: newSkillCategory.trim() || "General",
                        proficiency: newSkillProf,
                        level,
                      },
                    ],
                  });
                  setNewSkillName("");
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500/20 px-4 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add Skill ({newSkillProf}%)
              </button>
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
              <label htmlFor="new-skill-prof">Initial Proficiency: {newSkillProf}%</label>
              <input
                id="new-skill-prof"
                type="range"
                min={10}
                max={100}
                value={newSkillProf}
                onChange={(e) => setNewSkillProf(Number(e.target.value))}
                className="w-44"
              />
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {profile.skills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-indigo-400/20 bg-slate-900/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="truncate font-semibold text-slate-100">
                        {skill.name}
                      </span>
                      <span className="font-mono-telemetry text-xs text-cyan-300">
                        {skill.proficiency}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label={`Proficiency for ${skill.name}`}
                      min={5}
                      max={100}
                      value={skill.proficiency}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setProfile({
                          ...profile,
                          skills: profile.skills.map((s) =>
                            s.id === skill.id
                              ? {
                                  ...s,
                                  proficiency: val,
                                  level:
                                    val >= 80
                                      ? "expert"
                                      : val >= 60
                                        ? "advanced"
                                        : val >= 35
                                          ? "intermediate"
                                          : "beginner",
                                }
                              : s
                          ),
                        });
                      }}
                      className="mt-1 w-full"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove skill ${skill.name}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        skills: profile.skills.filter((s) => s.id !== skill.id),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Education History */}
          <div className="border-t border-white/10 pt-5">
            <h3 className="text-sm font-semibold text-slate-200">Education History</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                aria-label="Institution"
                value={newEduInstitution}
                onChange={(e) => setNewEduInstitution(e.target.value)}
                placeholder="University / Institution"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              />
              <input
                type="text"
                aria-label="Degree"
                value={newEduDegree}
                onChange={(e) => setNewEduDegree(e.target.value)}
                placeholder="Degree (e.g. B.Tech, B.A.)"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              />
              <input
                type="text"
                aria-label="Field of study"
                value={newEduField}
                onChange={(e) => setNewEduField(e.target.value)}
                placeholder="Field of study"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newEduInstitution.trim() || !newEduDegree.trim()) return;
                  const entry: EducationItem = {
                    id: crypto.randomUUID(),
                    institution: newEduInstitution.trim(),
                    degree: newEduDegree.trim(),
                    field: newEduField.trim(),
                    status: "completed",
                    year: String(new Date().getFullYear()),
                  };
                  setProfile({
                    ...profile,
                    educationHistory: [...profile.educationHistory, entry],
                  });
                  setNewEduInstitution("");
                  setNewEduDegree("");
                  setNewEduField("");
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-purple-500/20 px-4 text-sm font-semibold text-purple-200 hover:bg-purple-500/30"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add Education
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {profile.educationHistory.map((edu) => (
                <div
                  key={edu.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold text-slate-100">{edu.degree}</span>
                    {edu.field ? ` in ${edu.field}` : ""} —{" "}
                    <span className="text-slate-300">{edu.institution}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${edu.degree}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        educationHistory: profile.educationHistory.filter(
                          (e) => e.id !== edu.id
                        ),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Personal Goals */}
          <div className="border-t border-white/10 pt-5">
            <h3 className="text-sm font-semibold text-slate-200">Personal Goals</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                aria-label="Personal goal"
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                placeholder="e.g. Build 6-month emergency fund"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100 sm:col-span-2"
              />
              <select
                aria-label="Goal horizon"
                value={newGoalHorizon}
                onChange={(e) =>
                  setNewGoalHorizon(e.target.value as GoalItem["horizon"])
                }
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              >
                <option value="short">Short-Term (&lt; 6m)</option>
                <option value="medium">Medium-Term (6–18m)</option>
                <option value="long">Long-Term (2–5y)</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!newGoalTitle.trim()) return;
                  setProfile({
                    ...profile,
                    personalGoals: [
                      ...profile.personalGoals,
                      {
                        id: crypto.randomUUID(),
                        title: newGoalTitle.trim(),
                        horizon: newGoalHorizon,
                        completed: false,
                        progress: 15,
                      },
                    ],
                  });
                  setNewGoalTitle("");
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 px-4 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/30"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add Goal
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {profile.personalGoals.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={g.completed}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          personalGoals: profile.personalGoals.map((item) =>
                            item.id === g.id
                              ? {
                                  ...item,
                                  completed: e.target.checked,
                                  progress: e.target.checked ? 100 : item.progress,
                                }
                              : item
                          ),
                        })
                      }
                      className="h-4 w-4"
                    />
                    <span className={g.completed ? "line-through text-slate-400" : "text-slate-100"}>
                      {g.title}
                    </span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                      {g.horizon}
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove goal ${g.title}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        personalGoals: profile.personalGoals.filter(
                          (item) => item.id !== g.id
                        ),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: AVAILABLE TIME & DAILY ROUTINES / HABITS */}
      {showSection(2) && (
        <section className="ll-glass rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-indigo-500/15 pb-3">
            <div className="flex items-center gap-2.5">
              <Clock aria-hidden="true" className="h-5 w-5 text-cyan-300" />
              <h2 className="text-lg font-bold text-slate-50">
                3. Available Time &amp; Daily Routines
              </h2>
            </div>
            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-3 py-1 font-mono-telemetry text-xs text-cyan-200">
              {weeklyHours} hrs/week capacity
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="weekday-hours" className="mb-1 block text-xs font-medium text-slate-300">
                Available Weekday Hours / Day ({profile.availableTime.weekdayHours}h)
              </label>
              <input
                id="weekday-hours"
                type="range"
                min={0.5}
                max={12}
                step={0.5}
                value={profile.availableTime.weekdayHours}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    availableTime: {
                      ...profile.availableTime,
                      weekdayHours: Number(e.target.value),
                    },
                  })
                }
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="weekend-hours" className="mb-1 block text-xs font-medium text-slate-300">
                Available Weekend Hours / Day ({profile.availableTime.weekendHours}h)
              </label>
              <input
                id="weekend-hours"
                type="range"
                min={0.5}
                max={14}
                step={0.5}
                value={profile.availableTime.weekendHours}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    availableTime: {
                      ...profile.availableTime,
                      weekendHours: Number(e.target.value),
                    },
                  })
                }
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="focus-window" className="mb-1 block text-xs font-medium text-slate-300">
                Peak Focus Window
              </label>
              <select
                id="focus-window"
                value={profile.availableTime.preferredWindow}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    availableTime: {
                      ...profile.availableTime,
                      preferredWindow: e.target.value as LifeProfile["availableTime"]["preferredWindow"],
                    },
                  })
                }
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 py-2 text-sm text-slate-100"
              >
                <option value="morning">Early Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-200">Habits &amp; Daily Routines</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                aria-label="Habit name"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                placeholder="e.g. Morning workout, 45m coding"
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100 sm:col-span-2"
              />
              <input
                type="number"
                aria-label="Minutes per session"
                min={5}
                max={300}
                value={newHabitMinutes}
                onChange={(e) => setNewHabitMinutes(Number(e.target.value))}
                className="min-h-[44px] rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newHabitName.trim()) return;
                  const habit: HabitItem = {
                    id: crypto.randomUUID(),
                    name: newHabitName.trim(),
                    frequency: "daily",
                    minutesPerSession: newHabitMinutes,
                    streakDays: 0,
                    completedToday: false,
                  };
                  setProfile({
                    ...profile,
                    habits: [...profile.habits, habit],
                  });
                  setNewHabitName("");
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-purple-500/20 px-4 text-sm font-semibold text-purple-200 hover:bg-purple-500/30"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add Habit
              </button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {profile.habits.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-100">{h.name}</p>
                    <p className="text-xs text-slate-400">
                      {h.frequency} · {h.minutesPerSession} min · {h.streakDays}d streak
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove habit ${h.name}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        habits: profile.habits.filter((item) => item.id !== h.id),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 4: ENCRYPTED FINANCIAL CONTEXT & PREFERENCE WEIGHTS */}
      {showSection(3) && (
        <section className="ll-glass rounded-3xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-500/15 pb-3">
            <div className="flex items-center gap-2.5">
              <Wallet aria-hidden="true" className="h-5 w-5 text-emerald-300" />
              <h2 className="text-lg font-bold text-slate-50">
                4. Financial Context &amp; Decision Preferences
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Lock aria-hidden="true" className="h-3.5 w-3.5" />
              AES-256-GCM Encrypted at Rest
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="fin-currency" className="mb-1 block text-xs font-medium text-slate-300">
                Currency
              </label>
              <select
                id="fin-currency"
                value={profile.financial.currency}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    financial: { ...profile.financial, currency: e.target.value },
                  })
                }
                className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (₹)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CAD">CAD ($)</option>
                <option value="AUD">AUD ($)</option>
              </select>
            </div>
            {[
              { key: "monthlyIncome", label: "Monthly Income" },
              { key: "monthlyExpenses", label: "Monthly Essential Expenses" },
              { key: "currentSavings", label: "Current Liquid Savings" },
              { key: "monthlySavingsTarget", label: "Monthly Savings Goal" },
              { key: "debtTotal", label: "Total Debt / Loans (Optional)" },
            ].map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`fin-${field.key}`}
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  {field.label} ({profile.financial.currency})
                </label>
                <input
                  id={`fin-${field.key}`}
                  type="number"
                  min={0}
                  value={
                    profile.financial[
                      field.key as keyof typeof profile.financial
                    ] as number
                  }
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      financial: {
                        ...profile.financial,
                        [field.key]: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
                />
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="fin-goal-summary" className="mb-1 block text-xs font-medium text-slate-300">
              Financial Goal Summary
            </label>
            <input
              id="fin-goal-summary"
              type="text"
              value={profile.financialGoalSummary}
              onChange={(e) =>
                setProfile({ ...profile, financialGoalSummary: e.target.value })
              }
              placeholder="e.g. Build a 6-month runway and avoid high-interest education debt"
              className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
            />
          </div>

          {/* Personal Preferences */}
          <div className="border-t border-white/10 pt-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-purple-200">
              <Sliders aria-hidden="true" className="h-4 w-4" />
              Personal Decision Preferences &amp; Scoring Weights
            </div>
            <div className="mt-3 grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="pref-risk" className="mb-1 block text-xs text-slate-300">
                  Risk Tolerance
                </label>
                <select
                  id="pref-risk"
                  value={profile.preferences.riskTolerance}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      preferences: {
                        ...profile.preferences,
                        riskTolerance: e.target.value as LifeProfile["preferences"]["riskTolerance"],
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
                >
                  <option value="conservative">Conservative (Protect Stability)</option>
                  <option value="moderate">Moderate (Balanced)</option>
                  <option value="bold">Bold (Growth-Oriented)</option>
                </select>
              </div>
              <div>
                <label htmlFor="pref-learning" className="mb-1 block text-xs text-slate-300">
                  Learning Style
                </label>
                <select
                  id="pref-learning"
                  value={profile.preferences.learningStyle}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      preferences: {
                        ...profile.preferences,
                        learningStyle: e.target.value as LifeProfile["preferences"]["learningStyle"],
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
                >
                  <option value="hands-on">Hands-On Projects</option>
                  <option value="structured">Structured Curriculum</option>
                  <option value="mentored">Mentored / Cohort</option>
                  <option value="self-paced">Self-Paced Independent</option>
                </select>
              </div>
              <div>
                <label htmlFor="pref-reloc" className="mb-1 block text-xs text-slate-300">
                  Relocation Openness
                </label>
                <select
                  id="pref-reloc"
                  value={profile.preferences.relocationOpenness}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      preferences: {
                        ...profile.preferences,
                        relocationOpenness: e.target.value as LifeProfile["preferences"]["relocationOpenness"],
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3 text-sm text-slate-100"
                >
                  <option value="stay">Prefer Current City</option>
                  <option value="hybrid">Open to Hybrid / Temporary Move</option>
                  <option value="open">Fully Open to Relocating</option>
                </select>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-5">
              {(
                [
                  ["financial", "Affordability"],
                  ["timeBalance", "Time Balance"],
                  ["skillGrowth", "Skill Growth"],
                  ["opportunity", "Opportunity"],
                  ["lowRisk", "Low Risk"],
                ] as const
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{label}</span>
                    <span className="font-mono-telemetry text-cyan-300">
                      {profile.preferences.priorityWeights[key]}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={`${label} scoring weight`}
                    min={5}
                    max={50}
                    value={profile.preferences.priorityWeights[key]}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        preferences: {
                          ...profile.preferences,
                          priorityWeights: {
                            ...profile.preferences.priorityWeights,
                            [key]: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="mt-2 w-full"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {mode === "onboarding" && step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="min-h-[46px] rounded-xl border border-slate-600 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Previous Step
          </button>
        ) : (
          <div />
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_26px_rgba(34,211,238,0.3)] transition hover:brightness-110 disabled:opacity-50"
        >
          <Save aria-hidden="true" className="h-4 w-4" />
          {saving
            ? "Encrypting & Saving..."
            : mode === "onboarding"
              ? step < STEPS.length - 1
                ? "Save & Next Step"
                : "Complete Life Twin Setup"
              : "Save My Life Twin"}
        </button>
      </div>
    </form>
  );
}
