-- =============================================================================
-- LIFELOOP v2 Migration — Intelligence, Memory, Journal, Radar & Calendar
-- Enforces strict owner-only Row-Level Security (RLS) on every new table.
-- =============================================================================

-- 1. AI DIGITAL TWIN MEMORY (User-Controlled Persistent Memory)
create table if not exists public.twin_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null default 'lesson' check (category in ('decision', 'goal', 'experiment', 'lesson', 'constraint', 'voice_note')),
  title text not null,
  content text not null,
  source_type text not null default 'manual',
  source_id text,
  importance integer not null default 3 check (importance between 1 and 5),
  pinned boolean not null default false,
  include_in_ai boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_twin_memories_user
  on public.twin_memories (user_id, pinned desc, updated_at desc);

drop trigger if exists trg_twin_memories_updated_at on public.twin_memories;
create trigger trg_twin_memories_updated_at
  before update on public.twin_memories
  for each row execute function public.handle_updated_at();

-- 2. DECISION JOURNAL
create table if not exists public.decision_journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  linked_simulation_id uuid references public.simulations(id) on delete set null,
  linked_scenario_id uuid references public.scenarios(id) on delete set null,
  title text not null,
  decision_made text not null,
  rationale text not null,
  expected_outcome text not null default '',
  assumptions jsonb not null default '[]'::jsonb,
  confidence_level integer not null default 65 check (confidence_level between 1 and 100),
  review_date date,
  status text not null default 'open' check (status in ('open', 'reviewed', 'pivoted')),
  actual_outcome text not null default '',
  lessons_learned text not null default '',
  outcome_rating integer check (outcome_rating between 1 and 5),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_decision_journal_user
  on public.decision_journal_entries (user_id, created_at desc);

drop trigger if exists trg_decision_journal_updated_at on public.decision_journal_entries;
create trigger trg_decision_journal_updated_at
  before update on public.decision_journal_entries
  for each row execute function public.handle_updated_at();

-- 3. OPPORTUNITY RADAR BOOKMARKS & CONNECTED SOURCES
create table if not exists public.opportunity_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  external_id text not null,
  title text not null,
  provider text not null,
  category text not null default 'learning',
  url text not null default '',
  summary text not null default '',
  estimated_cost text not null default 'Free / Low Cost',
  time_commitment text not null default 'Flexible',
  matched_skills jsonb not null default '[]'::jsonb,
  relevance_score integer not null default 70 check (relevance_score between 0 and 100),
  status text not null default 'saved' check (status in ('saved', 'applied', 'dismissed')),
  source_feed_url text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_opportunity_bookmarks_user
  on public.opportunity_bookmarks (user_id, created_at desc);

-- 4. CALENDAR INTEGRATION EVENTS
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null default 'custom' check (source_type in ('experiment', 'milestone', 'journal_review', 'timeline', 'custom')),
  source_id text,
  title text not null,
  description text not null default '',
  start_iso timestamptz not null,
  duration_minutes integer not null default 45 check (duration_minutes between 5 and 720),
  recurrence_rule text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_calendar_events_user
  on public.calendar_events (user_id, start_iso asc);

-- STRICT ROW-LEVEL SECURITY (RLS)
alter table public.twin_memories enable row level security;
alter table public.decision_journal_entries enable row level security;
alter table public.opportunity_bookmarks enable row level security;
alter table public.calendar_events enable row level security;

create policy "Users manage only their own twin memories"
  on public.twin_memories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage only their own decision journal"
  on public.decision_journal_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage only their own opportunity bookmarks"
  on public.opportunity_bookmarks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage only their own calendar events"
  on public.calendar_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
