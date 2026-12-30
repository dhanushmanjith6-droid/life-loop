"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FlaskConical,
  GitCompare,
  GitFork,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";

const DEMO_SCENARIOS = [
  {
    id: "A",
    label: "Scenario A",
    title: "Continue Government Exam Preparation",
    accent: "from-indigo-500 to-purple-500",
    border: "border-indigo-400/35",
    hours: "25 hrs/wk",
    cost: "$450–$750 est.",
    fit: 71,
    summary:
      "Structured syllabus mastery with high stability upside if selected, paired with binary competition risk.",
    upside: "Clear syllabus, low upfront capital, long-term public-sector stability.",
    risk: "Intense competition and narrow private-sector transferability if cutoffs slip.",
    milestone6m: "Preliminary exam readiness checkpoint based on timed mock percentiles.",
  },
  {
    id: "B",
    label: "Scenario B",
    title: "6-Month Programming Sprint",
    accent: "from-cyan-400 to-sky-500",
    border: "border-cyan-400/40",
    hours: "25 hrs/wk",
    cost: "$250–$550 est.",
    fit: 84,
    summary:
      "Hands-on full-stack & AI engineering sprint building deployed software projects and portable market skills.",
    upside: "Compounding transferable skill asset, remote/freelance optionality, high ceiling.",
    risk: "Competitive entry-level hiring; requires consistent independent shipping beyond tutorials.",
    milestone6m: "3 deployed portfolio apps + active technical interview & freelance pipeline.",
  },
  {
    id: "C",
    label: "Scenario C",
    title: "Strategic Hybrid (60/40 Dual-Track)",
    accent: "from-purple-500 to-cyan-400",
    border: "border-purple-400/45",
    hours: "28 hrs/wk",
    cost: "$550–$850 est.",
    fit: 82,
    summary:
      "Protects exam continuity while validating daily coding enjoyment via a 90-day empirical decision gate.",
    upside: "Reversible commitment, real-world evidence before going all-in, lowers regret.",
    risk: "Context-switching fatigue unless morning/evening blocks stay strictly separated.",
    milestone6m: "Data-backed primary specialization + resilient fallback skill set.",
  },
];

const CORE_CAPABILITIES = [
  {
    icon: UserCircle2,
    title: "My Life Twin",
    desc: "Model your skills, available hours, finances, habits, and priorities in a private encrypted digital twin.",
  },
  {
    icon: Sparkles,
    title: "What-If Simulator",
    desc: "Explore 3–4 tailored scenarios for career pivots, relocation, startups, study abroad, or savings plans—and rerun with live sliders.",
  },
  {
    icon: GitCompare,
    title: "Transparent Scoring",
    desc: "Compare up to 4 scenarios across expenses, time, skills, risks, opportunities, and personal fit—with every formula explained.",
  },
  {
    icon: GitFork,
    title: "Future Timeline",
    desc: "Inspect Current → 30-day → 90-day → 6-month → 1-year → 5-year milestones side by side.",
  },
  {
    icon: Bot,
    title: "AI Decision Assistant",
    desc: "Think through complex trade-offs with an assistant that asks sharp follow-up questions instead of pretending to predict the future.",
  },
  {
    icon: FlaskConical,
    title: "Life Experiments & Adaptive Plans",
    desc: "Test 21- to 30-day real-world challenges, measure reality vs. simulation, and auto-recalibrate your plan.",
  },
  {
    icon: GitFork,
    title: "Interactive Future Map",
    desc: "Navigate branching life trajectories visually with clickable scenario forks, milestones, and calendar scheduling.",
  },
  {
    icon: Sparkles,
    title: "Monte Carlo & Stress Testing",
    desc: "Run thousands of stochastic trials (P10–P90 bands), uncover sensitivity tipping points, and simulate real-world setbacks.",
  },
  {
    icon: Bot,
    title: "Twin Memory, Voice & Journal",
    desc: "User-controlled Digital Twin Memory, live voice dictation & notes, Decision Journal retrospectives, Opportunity Radar, and .ICS Calendar sync.",
  },
];

export function LandingHero() {
  const [selectedId, setSelectedId] = useState("B");
  const activeScenario =
    DEMO_SCENARIOS.find((s) => s.id === selectedId) ?? DEMO_SCENARIOS[1];

  return (
    <div className="ll-grid-overlay min-h-screen">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-indigo-500/15 bg-[#040714]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="LIFELOOP Home">
            <BrandLogo />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
            <a href="#preview" className="transition hover:text-cyan-300">
              Live Preview
            </a>
            <a href="#modules" className="transition hover:text-cyan-300">
              Modules
            </a>
            <a href="#privacy" className="transition hover:text-cyan-300">
              Privacy Vault
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="min-h-[42px] inline-flex items-center rounded-xl border border-indigo-400/30 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-cyan-400/50 hover:bg-white/5"
            >
              Sign in
            </Link>
            <Link
              href="/auth/register"
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(139,92,246,0.45)] transition hover:brightness-110"
            >
              Start Simulating
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* Hero Section */}
        <section className="relative overflow-hidden px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24">
          <div
            aria-hidden="true"
            className="ll-ambient-pulse pointer-events-none absolute top-10 left-1/2 -z-10 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-purple-600/25 via-indigo-500/20 to-cyan-400/25 blur-3xl"
          />

          <div className="mx-auto max-w-5xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-medium text-cyan-200"
            >
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Interactive AI Personal Life Simulator · Private &amp; Explainable
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06 }}
              className="mt-6 text-4xl font-extrabold tracking-tight text-slate-50 sm:text-6xl lg:text-7xl"
            >
              Explore Your Possibilities.{" "}
              <span className="bg-gradient-to-r from-purple-400 via-cyan-300 to-sky-200 bg-clip-text text-transparent">
                Design Your Future.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
            >
              LIFELOOP turns major life crossroads into structured, testable
              future scenarios. Build your private{" "}
              <strong className="text-slate-100">Life Twin</strong>, stress-test
              What-If decisions with transparent scoring, map 5-year branching
              timelines, and validate assumptions with real-world micro-experiments.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="mt-9 flex flex-wrap items-center justify-center gap-4"
            >
              <Link
                href="/auth/register"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 px-7 py-3.5 text-base font-semibold text-slate-950 shadow-[0_0_36px_rgba(34,211,238,0.35)] transition hover:brightness-110"
              >
                Create Your Life Twin
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="/auth/login"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-indigo-400/35 bg-slate-900/70 px-6 py-3.5 text-base font-medium text-slate-100 transition hover:border-cyan-400/50 hover:bg-slate-800/80"
              >
                Open Workspace
              </Link>
            </motion.div>
          </div>

          {/* Interactive Scenario Preview Card */}
          <div id="preview" className="mx-auto mt-16 max-w-6xl">
            <div className="ll-glass rounded-3xl p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-500/20 pb-5">
                <div>
                  <p className="font-mono-telemetry text-xs tracking-wider text-cyan-300 uppercase">
                    Interactive Simulation Preview
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-50 sm:text-xl">
                    &ldquo;What happens if I learn programming for 6 months instead
                    of preparing for government exams?&rdquo;
                  </h2>
                </div>
                <span className="rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-1 text-xs font-medium text-purple-200">
                  3 Parallel Scenarios · Transparent Scoring
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Preview simulated scenarios"
                className="mt-5 grid gap-3 sm:grid-cols-3"
              >
                {DEMO_SCENARIOS.map((sc) => {
                  const selected = sc.id === selectedId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedId(sc.id)}
                      className={`rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? `${sc.border} bg-white/[0.08] shadow-[0_0_28px_rgba(139,92,246,0.22)]`
                          : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-telemetry text-xs font-semibold text-cyan-300">
                          {sc.label}
                        </span>
                        <span className="rounded-lg bg-slate-900/90 px-2 py-0.5 font-mono-telemetry text-xs text-purple-200">
                          Fit {sc.fit}/100
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-50">
                        {sc.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {sc.hours} · {sc.cost}
                      </p>
                    </button>
                  );
                })}
              </div>

              <motion.div
                key={activeScenario.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-5 grid gap-4 rounded-2xl border border-indigo-400/20 bg-[#060c1f]/90 p-5 md:grid-cols-3"
              >
                <div className="space-y-2 md:col-span-2">
                  <p className="text-xs font-semibold tracking-wider text-purple-300 uppercase">
                    {activeScenario.label} Trajectory Analysis
                  </p>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {activeScenario.summary}
                  </p>
                  <div className="grid gap-3 pt-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/20 p-3">
                      <p className="text-xs font-semibold text-emerald-300">
                        Potential Upside
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {activeScenario.upside}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-400/20 bg-rose-950/20 p-3">
                      <p className="text-xs font-semibold text-rose-300">
                        Key Risk &amp; Uncertainty
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {activeScenario.risk}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col justify-between rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-4">
                  <div>
                    <p className="font-mono-telemetry text-[11px] text-cyan-300 uppercase">
                      6-Month Illustrative Milestone
                    </p>
                    <p className="mt-2 text-sm font-medium text-slate-100">
                      {activeScenario.milestone6m}
                    </p>
                  </div>
                  <Link
                    href="/auth/register"
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400/20 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/30"
                  >
                    Simulate Your Own Variables
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>

              <div className="mt-4">
                <DisclaimerBanner compact />
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="modules" className="px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <p className="font-mono-telemetry text-xs tracking-wider text-purple-300 uppercase">
                Complete Decision Operating System
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-50 sm:text-4xl">
                Built for real decisions, not generic chat replies.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CORE_CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="ll-glass rounded-2xl p-6 transition hover:border-cyan-400/40"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/25 to-cyan-500/25 text-cyan-300">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-slate-50">
                      {cap.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {cap.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Privacy Vault Section */}
        <section id="privacy" className="px-4 pt-6 pb-24 sm:px-6 lg:px-8">
          <div className="ll-glass-cyan mx-auto max-w-6xl rounded-3xl p-8 sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-2">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                  Privacy-First Architecture
                </span>
                <h2 className="mt-4 text-2xl font-bold text-slate-50 sm:text-3xl">
                  Your life scenarios stay strictly private. Always.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Personal finances, career plans, and ambitions are deeply
                  sensitive. LIFELOOP enforces zero public profiles, PostgreSQL
                  Row-Level Security, server-side AES-256-GCM encryption for
                  financial figures, granular AI context toggles, and one-click
                  permanent account &amp; data erasure.
                </p>
              </div>
              <ul className="space-y-3 text-sm text-slate-200">
                {[
                  "Private-by-default PostgreSQL RLS isolating every record to your authenticated account",
                  "AES-256-GCM encryption for sensitive financial income, savings, and notes",
                  "Granular AI context controls—decide whether financial numbers are sent to the model",
                  "Full JSON data export and verified permanent account deletion at any time",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-indigo-500/15 bg-[#040714]/90 px-4 py-8 text-xs text-slate-400 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock aria-hidden="true" className="h-4 w-4 text-cyan-300" />
            <span>
              LIFELOOP — Explore Your Possibilities. Design Your Future.
            </span>
          </div>
          <span>
            Simulations are illustrative decision models, never guaranteed
            predictions.
          </span>
        </div>
      </footer>
    </div>
  );
}
