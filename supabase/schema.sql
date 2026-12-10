-- TraceAI Supabase Schema
-- Run this in Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('lost', 'found')),
  title text not null,
  description text not null,
  category text not null check (category in ('electronics', 'documents', 'accessories', 'bags', 'keys', 'clothing', 'other')),
  color text,
  brand text,
  distinctive_features text[] not null default '{}',
  location_area text not null,
  location_landmark text,
  occurred_at timestamptz not null default now(),
  image_urls text[] not null default '{}',
  reporter_contact text,
  reward_offered text,
  handover_location text,
  is_held_safely boolean not null default true,
  status text not null default 'open' check (status in ('open', 'investigating', 'matched', 'resolved', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reports_type_status on public.reports (report_type, status, created_at desc);

create table if not exists public.potential_matches (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.reports(id) on delete cascade,
  found_item_id uuid not null references public.reports(id) on delete cascade,
  score integer not null check (score >= 0 and score <= 100),
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  matched_attributes text[] not null default '{}',
  conflicting_attributes text[] not null default '{}',
  reasoning text not null,
  status text not null default 'pending_review' check (status in ('pending_review', 'confirmed', 'dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.investigations (
  id uuid primary key default gen_random_uuid(),
  target_report_id uuid references public.reports(id) on delete set null,
  query_summary text not null,
  summary text not null,
  candidates jsonb not null default '[]'::jsonb,
  recommended_next_steps text[] not null default '{}',
  model_used text not null,
  created_at timestamptz not null default now()
);

-- Storage bucket for item photos
insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do nothing;

-- Row Level Security (all writes go through server-side API routes using service_role)
alter table public.reports enable row level security;
alter table public.potential_matches enable row level security;
alter table public.investigations enable row level security;
