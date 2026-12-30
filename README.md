# LIFELOOP — AI Personal Life Simulator

> **"Explore Your Possibilities. Design Your Future."**

LIFELOOP is a full-stack, privacy-first AI personal life simulation platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **Recharts**, **Supabase (PostgreSQL, Auth, Storage)**, and **Google Gemini (`@google/genai` Interactions API)**.

---

## Core Modules (10 Complete Screens)

1. **Landing Page (`/`)** — Futuristic deep-navy/electric-purple/cyan landing experience with an interactive 3-scenario What-If fork preview and privacy guarantees.
2. **Registration & Login (`/auth/register`, `/auth/login`)** — Real Supabase Authentication (with a clearly-labeled Local Development Auth fallback using salted `scrypt` + HMAC-signed HTTP-only cookies when Supabase credentials are not set).
3. **Personal Profile Setup & My Life Twin (`/onboarding`, `/profile`)** — Multi-step wizard and full editable profile capturing current situation, education history, career summary, skills with proficiency sliders, interests, ambitions, goals, available weekly hours, daily habits, AES-256-GCM encrypted financial context, and decision priority weights.
4. **Life Twin & Personal Progress Dashboard (`/dashboard`)** — Interactive charts and live tracking for goals completed, daily habit check-ins, skills developed, user-entered money saved, learning progress, active experiments, and personal milestones.
5. **What-If Simulator (`/simulator`)** — Preset & custom What-If crossroads, adjustable simulation variables (time horizon, weekly hours, budget, safety net, risk appetite, intensity), 3 contrasting scenarios with short/medium/long-term outcomes, cost breakdowns, risks & mitigations, assumptions, uncertainties, and instant rerun.
6. **Scenario Comparison (`/compare`)** — Compare up to **4 scenarios** side by side across 6 dimensions using Radar & grouped Bar charts, an accessible comparison table, and an interactive **Transparent Score Calculation Explainer** showing exact formulas and Life Twin weights.
7. **Interactive Future Timeline (`/timeline`)** — Compare Current → 30-day → 90-day → 6-month → 1-year → 5-year milestones side by side with illustrative skill-readiness and cumulative-cost trajectory charts.
8. **AI Decision Assistant (`/assistant`)** — Persistent conversational decision strategist that asks clarifying follow-up questions, maps trade-offs, identifies watch-out risks, and proposes low-regret next steps without pretending to predict the future.
9. **Life Experiments (`/experiments`)** — Launch 21- to 30-day real-world trials (Coding, Reading, Savings, Fitness, Communication, or custom/scenario-linked), log daily check-ins, and visualize **Reality vs. Original Simulation** variance.
10. **Settings & Privacy (`/settings`)** — AES-256-GCM encryption status, strict zero-public-exposure guarantee, granular AI data-sharing toggles, private vault file uploads (Supabase Storage), full JSON archive export, and verified permanent account & data deletion.

### Intelligence & Execution Suite (v2)

11. **Interactive Future Map (`/future-map`)** — Zoomable branching decision graph with clickable scenarios and 6-horizon milestone nodes, instant fork-to-simulator, and calendar scheduling.
12. **Simulation Lab (`/lab`)** — **Monte Carlo Simulation** (500–5,000 stochastic trials with P10–P90 uncertainty bands & histograms), **Decision Sensitivity Analysis** (Tornado impact chart & scenario tipping points), and **What-If Stress Testing** (income drops, lost time, unexpected expenses, delays, and burnout shocks).
13. **Adaptive Life Plans & AI Digital Twin Memory (`/adaptive`)** — Live plan recalibrations triggered by real-world progress + user-controlled memory vault (pin, pause from AI, edit, delete) wired directly into simulations and assistant replies.
14. **Decision Journal (`/journal`)** — Record choices, rationale, assumptions, confidence, review dates, and real outcomes for hindsight-free reflection.
15. **Opportunity Radar (`/opportunities`)** — Life-Twin-matched learning, career, grant, and freelance opportunities plus safe public HTTPS RSS/Atom/JSON feed ingestion.
16. **Calendar Integration (`/calendar`)** — Auto-detected action blocks from experiments, milestones, and journal reviews with Google Calendar quick-add links and RFC 5545 `.ics` export.
17. **Voice AI Assistant (`/assistant`)** — Live Web Speech API voice dictation, optional spoken playback toggle, and one-click voice decision notes saved to AI Digital Twin Memory.

> Apply both [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) and [supabase/migrations/002_advanced_intelligence_modules.sql](supabase/migrations/002_advanced_intelligence_modules.sql) when provisioning Supabase.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional for Local Dev; Required for Production)
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

- **Supabase Production Mode**: Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, then apply [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) in the Supabase SQL Editor.
- **Live Gemini AI Mode**: Set `GEMINI_API_KEY` (defaults to `gemini-helium` via `@google/genai` Interactions API).
- **Development Mode (Clearly Labelled)**: When `NEXT_PUBLIC_SUPABASE_URL` or `GEMINI_API_KEY` is omitted, LIFELOOP transparently activates clearly badged Local Dev Persistence (`data/lifeloop-dev-db.json`, gitignored) and/or the Life-Twin-aware Development Simulation Engine.
- **Production Encryption**: Always configure a 32-byte hex `ENCRYPTION_SECRET` and `SESSION_SECRET` in production.

### 3. Run Development Server
```bash
npm run dev
```

### 4. Run Automated Tests, Typecheck & Production Build
```bash
npm test
npm run typecheck
npm run build
```
