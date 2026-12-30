# LIFELOOP — System Architecture & Technical Specification

> **"Explore Your Possibilities. Design Your Future."**

## 1. Architectural Overview

LIFELOOP is an AI-powered personal life simulation platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **Recharts**, **Supabase (PostgreSQL, Auth, Storage)**, and **Google Gemini (`@google/genai` Interactions API)**.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          Next.js Frontend UI                            │
│  Landing · Auth · Onboarding/Life Twin · Dashboard · What-If Simulator │
│  Scenario Compare · Future Timeline · AI Assistant · Experiments · Priv │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Typed REST / JSON (Zod-validated)
┌───────────────────────────────▼─────────────────────────────────────────┐
│                    Next.js App Router API Layer                         │
│  /api/auth/* · /api/profile · /api/simulations · /api/assistant         │
│  /api/experiments · /api/dashboard · /api/privacy · /api/storage        │
└──────┬────────────────────────┬───────────────────────────┬─────────────┘
       │                        │                           │
       ▼                        ▼                           ▼
┌──────────────┐     ┌─────────────────────┐     ┌────────────────────────┐
│ Auth & Crypto│     │   AI & Simulation   │     │   Data Repository      │
│ · Supabase   │     │ · @google/genai     │     │ · Supabase PostgreSQL  │
│   SSR Auth   │     │   (gemini-helium)   │     │   with strict RLS      │
│ · Local Dev  │     │ · Structured JSON   │     │ · Supabase Storage     │
│   HMAC Auth  │     │   Scenario Output   │     │   (private bucket)     │
│ · AES-256-GCM│     │ · Transparent Score │     │ · Clearly-labeled Dev  │
│   field enc. │     │   Calculator        │     │   Persistence Fallback │
└──────────────┘     │ · Dev Mode Engine   │     └────────────────────────┘
                     └─────────────────────┘
```

## 2. Core Design Principles

1. **Epistemic Honesty (Non-Predictive Framing)**: Every scenario, timeline milestone, and assistant reply explicitly presents outputs as structured *possibilities and trade-offs* conditioned on assumptions—never guaranteed predictions.
2. **Privacy by Architecture**:
   - Every PostgreSQL table enforces Row-Level Security (`auth.uid() = user_id`) with zero public read access.
   - Sensitive financial figures and private personal notes are encrypted server-side using `AES-256-GCM` with per-record random IVs before persistence.
   - Users control AI context sharing granularly, can export all their data as JSON, and can permanently erase their account and all associated rows.
3. **Explainable Scoring**: Scenario comparison scores (0–100 across Expenses, Time Investment, Required Skills, Risks, Opportunities, and Personal Alignment) are deterministically calculated from explicit scenario parameters and the user's Life Twin weights, with full formula breakdowns surfaced in the UI.
4. **Dual-Mode Readiness**:
   - **Production Mode**: Connects to Supabase Auth, Supabase PostgreSQL, Supabase Storage, and live Gemini API (`gemini-helium`).
   - **Development Mode (Clearly Labelled)**: When `NEXT_PUBLIC_SUPABASE_URL` or `GEMINI_API_KEY` is absent, LIFELOOP activates clearly badged local development persistence/auth and/or deterministic Life-Twin-aware simulation synthesis so every screen and workflow remains 100% functional.

## 3. Data Model Summary

| Table | Purpose | Sensitivity / Controls |
|---|---|---|
| `life_profiles` | My Life Twin (situation, education, career, skills, habits, preferences, goals) | RLS owner-only; `encrypted_financial_payload` AES-256-GCM encrypted |
| `simulations` | What-If queries, adjustable input variables, AI provider/mode metadata | RLS owner-only |
| `scenarios` | 3–4 structured scenarios per simulation (outcomes, timelines, risks, assumptions, transparent score inputs) | RLS owner-only |
| `experiments` | Real-world Life Experiments (30-day coding, 21-day reading, savings, fitness, custom) optionally linked to a scenario | RLS owner-only |
| `experiment_logs` | Daily check-ins (hours, spend/savings, progress metric, reflection) for Reality vs Simulation comparison | RLS owner-only |
| `ai_conversations` | Decision Assistant conversation threads | RLS owner-only |
| `ai_messages` | Turn-by-turn messages, follow-up prompts, trade-off highlights, interaction IDs | RLS owner-only |
| `progress_milestones` | Completed goals, personal milestones, savings ledger entries, learning logs | RLS owner-only |
| `privacy_settings` | Granular AI context sharing toggles, retention, export audit timestamp | RLS owner-only |

## 4. Screen Map (All 10 Required Screens)

1. `/` — **Landing Page**: Hero, interactive What-If preview, capability showcase, privacy architecture, epistemic honesty charter.
2. `/auth/register` & `/auth/login` — **Registration & Authentication**: Account creation, sign-in, session protection.
3. `/onboarding` & `/profile` — **Personal Profile Setup (My Life Twin)**: Multi-step wizard & full profile studio.
4. `/dashboard` — **Life Twin & Personal Progress Dashboard**: Goals, habits check-in, skills, savings ledger, learning progress, active experiments, milestones, interactive charts.
5. `/simulator` — **What-If Simulator**: Preset & custom queries, variable sliders, scenario cards (short/medium/long term, cost, time, benefits, risks, assumptions), instant rerun.
6. `/compare` — **Scenario Comparison**: Up to 4 scenarios side-by-side with Radar/Bar/Risk-Opportunity charts and full Score Calculation Explainer.
7. `/timeline` — **Interactive Future Timeline**: Current → 30d → 90d → 6m → 1y → 5y visual timeline with side-by-side multi-scenario comparison.
8. `/assistant` — **AI Decision Assistant**: Context-aware multi-turn strategist asking follow-ups, surfacing trade-offs & risks, persisted threads.
9. `/experiments` — **Life Experiments**: Launch challenges, log daily check-ins, inspect Reality vs. Simulation variance charts.
10. `/settings` — **Settings & Privacy**: Encryption status, AI sharing controls, private document upload, full JSON export, and confirmed account + data deletion.
