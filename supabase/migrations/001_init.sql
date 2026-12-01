-- StateSync Web - Supabase PostgreSQL Schema & Row Level Security
-- Run this migration in your Supabase SQL Editor when connecting cloud storage.

create extension if not exists "pgcrypto";

-- 1. Workspaces metadata
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null,
  description text not null default '',
  is_demo boolean not null default false,
  current_version integer not null default 1,
  last_device_id text not null default 'unknown',
  last_device_name text not null default 'Unknown Device',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspaces_user_updated
  on public.workspaces (user_id, updated_at desc);

-- 2. Current operational working state per workspace
create table if not exists public.workspace_states (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  user_id uuid not null,
  version integer not null default 1,
  device_id text not null,
  device_name text not null,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspace_states_user
  on public.workspace_states (user_id);

-- 3. Immutable version history for conflict comparison & rollback
create table if not exists public.state_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null,
  version integer not null,
  device_id text not null,
  device_name text not null,
  source text not null default 'cloud',
  summary text not null default 'Auto-saved snapshot',
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, version)
);

create index if not exists idx_state_versions_workspace_version
  on public.state_versions (workspace_id, version desc);

-- 4. Active / recent device sessions per user
create table if not exists public.device_sessions (
  device_id text not null,
  user_id uuid not null,
  device_name text not null,
  active_workspace_id uuid references public.workspaces(id) on delete set null,
  status text not null default 'online',
  last_seen_at timestamptz not null default now(),
  primary key (user_id, device_id)
);

-- ============================================================
-- Row Level Security (RLS) Policies
-- Ensures one user can never read or modify another user's state.
-- ============================================================

alter table public.workspaces enable row level security;
alter table public.workspace_states enable row level security;
alter table public.state_versions enable row level security;
alter table public.device_sessions enable row level security;

create policy "workspaces_owner_all"
  on public.workspaces
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "workspace_states_owner_all"
  on public.workspace_states
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "state_versions_owner_all"
  on public.state_versions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "device_sessions_owner_all"
  on public.device_sessions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
