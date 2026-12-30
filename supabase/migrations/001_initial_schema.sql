-- =============================================================================
-- LIFELOOP — Production PostgreSQL / Supabase Schema
-- "Explore Your Possibilities. Design Your Future."
--
-- Security Model:
--   * Strict Row-Level Security (RLS) enabled on EVERY table.
--   * Zero public/anon read or write policies. Every row is isolated to auth.uid().
--   * Sensitive financial payloads are encrypted at the application layer
--     (AES-256-GCM) prior to storage in `encrypted_financial_payload`.
--   * Cascade deletes guarantee complete data erasure upon account deletion.
-- =============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at timestamps
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. PERSONAL DIGITAL TWIN: life_profiles
-- -----------------------------------------------------------------------------
create table if not exists public.life_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null default '',
  current_situation text not null default '',
  location text not null default '',
  age_range text not null default '',
  education_history jsonb not null default '[]'::jsonb,
  career_summary text not null default '',
  career_interests jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  interests jsonb not null default '[]'::jsonb,
  personal_ambitions jsonb not null default '[]'::jsonb,
  personal_goals jsonb not null default '[]'::jsonb,
  available_time jsonb not null default '{
    "weekdayHours": 2,
    "weekendHours": 5,
    "preferredWindow": "evening"
  }'::jsonb,
  habits jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{
    "riskTolerance": "moderate",
    "learningStyle": "hands-on",
    "relocationOpenness": "open",
    "priorityWeights": {
      "financial": 25,
      "timeBalance": 20,
      "skillGrowth": 20,
      "opportunity": 20,
      "lowRisk": 15
    }
  }'::jsonb,
  -- AES-256-GCM encrypted JSON blob containing sensitive financial figures
  -- (monthlyIncome, monthlyExpenses, currentSavings, monthlySavingsTarget, debt, notes)
  encrypted_financial_payload text,
  financial_goal_summary text not null default '',
  avatar_storage_path text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_life_profiles_updated_at on public.life_profiles;
create trigger trg_life_profiles_updated_at
  before update on public.life_profiles
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 2. WHAT-IF SIMULATIONS: simulations
-- -----------------------------------------------------------------------------
create table if not exists public.simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  question text not null,
  category text not null default 'custom',
  variables jsonb not null default '{
    "horizonMonths": 12,
    "weeklyHours": 12,
    "budgetAmount": 1000,
    "riskAppetite": "moderate",
    "safetyNetMonths": 3,
    "intensity": "balanced"
  }'::jsonb,
  profile_snapshot jsonb not null default '{}'::jsonb,
  ai_mode text not null default 'live' check (ai_mode in ('live', 'development')),
  ai_model text not null default 'gemini-helium',
  disclaimer text not null default 'Simulated scenarios illustrate possibilities based on your stated inputs and assumptions. They are not guaranteed predictions.',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_simulations_user_created
  on public.simulations (user_id, created_at desc);

drop trigger if exists trg_simulations_updated_at on public.simulations;
create trigger trg_simulations_updated_at
  before update on public.simulations
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 3. GENERATED SCENARIOS: scenarios
-- -----------------------------------------------------------------------------
create table if not exists public.scenarios (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null, -- e.g. 'Scenario A', 'Scenario B', 'Scenario C'
  name text not null,
  tagline text not null default '',
  summary text not null,
  short_term_outcomes jsonb not null default '[]'::jsonb,
  medium_term_possibilities jsonb not null default '[]'::jsonb,
  long_term_possibilities jsonb not null default '[]'::jsonb,
  estimated_costs jsonb not null default '{
    "currency": "USD",
    "upfrontMin": 0,
    "upfrontMax": 0,
    "monthlyMin": 0,
    "monthlyMax": 0,
    "totalEstimated": 0,
    "breakdown": []
  }'::jsonb,
  time_requirements jsonb not null default '{
    "weeklyHours": 10,
    "rampUpWeeks": 4,
    "totalHoursSixMonths": 260,
    "flexibility": "medium"
  }'::jsonb,
  required_skills jsonb not null default '[]'::jsonb,
  potential_benefits jsonb not null default '[]'::jsonb,
  possible_risks jsonb not null default '[]'::jsonb,
  important_assumptions jsonb not null default '[]'::jsonb,
  uncertainties jsonb not null default '[]'::jsonb,
  -- 6 horizons: current, 30d, 90d, 6m, 1y, 5y
  timeline jsonb not null default '[]'::jsonb,
  -- Raw objective inputs fed into the deterministic transparent scoring engine
  scoring_inputs jsonb not null default '{}'::jsonb,
  scores jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_scenarios_simulation
  on public.scenarios (simulation_id);
create index if not exists idx_scenarios_user
  on public.scenarios (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. LIFE EXPERIMENTS: experiments & experiment_logs
-- -----------------------------------------------------------------------------
create table if not exists public.experiments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  linked_scenario_id uuid references public.scenarios(id) on delete set null,
  title text not null,
  category text not null default 'custom',
  description text not null default '',
  duration_days integer not null check (duration_days between 3 and 365),
  target_daily_minutes integer not null default 45 check (target_daily_minutes >= 0),
  target_metric_label text not null default 'Sessions completed',
  target_metric_value numeric not null default 30,
  target_metric_unit text not null default 'sessions',
  simulated_expectation jsonb not null default '{
    "expectedWeeklyHours": 5,
    "expectedBudgetImpact": 0,
    "expectedSkillGain": 15,
    "expectedConfidence": 70,
    "notes": ""
  }'::jsonb,
  status text not null default 'active' check (status in ('active', 'completed', 'paused', 'abandoned')),
  start_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_experiments_user_status
  on public.experiments (user_id, status);

drop trigger if exists trg_experiments_updated_at on public.experiments;
create trigger trg_experiments_updated_at
  before update on public.experiments
  for each row execute function public.handle_updated_at();

create table if not exists public.experiment_logs (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null references public.experiments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  completed boolean not null default true,
  minutes_spent integer not null default 0 check (minutes_spent >= 0),
  metric_delta numeric not null default 1,
  spend_or_saved numeric not null default 0,
  energy_rating integer not null default 4 check (energy_rating between 1 and 5),
  reflection text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_experiment_logs_exp_date
  on public.experiment_logs (experiment_id, log_date desc);

-- -----------------------------------------------------------------------------
-- 5. AI DECISION ASSISTANT: ai_conversations & ai_messages
-- -----------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New Decision Session',
  linked_simulation_id uuid references public.simulations(id) on delete set null,
  last_interaction_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ai_conversations_user
  on public.ai_conversations (user_id, updated_at desc);

drop trigger if exists trg_ai_conversations_updated_at on public.ai_conversations;
create trigger trg_ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.handle_updated_at();

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  structured_meta jsonb not null default '{}'::jsonb,
  ai_mode text not null default 'live' check (ai_mode in ('live', 'development')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ai_messages_conv
  on public.ai_messages (conversation_id, created_at asc);

-- -----------------------------------------------------------------------------
-- 6. PERSONAL PROGRESS DASHBOARD: progress_milestones & savings_entries
-- -----------------------------------------------------------------------------
create table if not exists public.progress_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'goal' check (category in ('goal', 'skill', 'learning', 'financial', 'milestone')),
  status text not null default 'in_progress' check (status in ('planned', 'in_progress', 'completed')),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  target_date date,
  completed_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_progress_milestones_user
  on public.progress_milestones (user_id, status);

drop trigger if exists trg_progress_milestones_updated_at on public.progress_milestones;
create trigger trg_progress_milestones_updated_at
  before update on public.progress_milestones
  for each row execute function public.handle_updated_at();

create table if not exists public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null,
  currency text not null default 'USD',
  label text not null,
  entry_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_savings_entries_user_date
  on public.savings_entries (user_id, entry_date desc);

-- -----------------------------------------------------------------------------
-- 7. PRIVACY CONTROLS: privacy_settings
-- -----------------------------------------------------------------------------
create table if not exists public.privacy_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  share_profile_with_ai boolean not null default true,
  share_financial_bands_with_ai boolean not null default true,
  allow_scenario_history_context boolean not null default true,
  allow_anonymized_export boolean not null default false,
  encrypt_sensitive_fields boolean not null default true,
  public_profile_enabled boolean not null default false check (public_profile_enabled = false),
  last_export_at timestamptz,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_privacy_settings_updated_at on public.privacy_settings;
create trigger trg_privacy_settings_updated_at
  before update on public.privacy_settings
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 8. STRICT ROW-LEVEL SECURITY (RLS) POLICIES — ZERO PUBLIC EXPOSURE
-- -----------------------------------------------------------------------------
alter table public.life_profiles enable row level security;
alter table public.simulations enable row level security;
alter table public.scenarios enable row level security;
alter table public.experiments enable row level security;
alter table public.experiment_logs enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.progress_milestones enable row level security;
alter table public.savings_entries enable row level security;
alter table public.privacy_settings enable row level security;

-- life_profiles
create policy "Users manage only their own life profile"
  on public.life_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- simulations
create policy "Users manage only their own simulations"
  on public.simulations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- scenarios
create policy "Users manage only their own scenarios"
  on public.scenarios for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- experiments
create policy "Users manage only their own experiments"
  on public.experiments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- experiment_logs
create policy "Users manage only their own experiment logs"
  on public.experiment_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ai_conversations
create policy "Users manage only their own conversations"
  on public.ai_conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ai_messages
create policy "Users manage only their own messages"
  on public.ai_messages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- progress_milestones
create policy "Users manage only their own milestones"
  on public.progress_milestones for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- savings_entries
create policy "Users manage only their own savings entries"
  on public.savings_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- privacy_settings
create policy "Users manage only their own privacy settings"
  on public.privacy_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE PRIVATE BUCKET FOR PERSONAL ARTIFACTS / AVATARS
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lifeloop-private',
  'lifeloop-private',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/json']
)
on conflict (id) do nothing;

create policy "Private bucket owner read"
  on storage.objects for select
  using (bucket_id = 'lifeloop-private' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Private bucket owner insert"
  on storage.objects for insert
  with check (bucket_id = 'lifeloop-private' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Private bucket owner delete"
  on storage.objects for delete
  using (bucket_id = 'lifeloop-private' and auth.uid()::text = (storage.foldername(name))[1]);
