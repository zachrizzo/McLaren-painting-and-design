-- McLaren Painting — initial schema
-- Run via Supabase CLI: supabase db push
-- Or paste into the Supabase SQL editor.

-- ─────────────────────────────────────────────────────────────────────────────
-- leads — quote tool submissions
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.leads (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  source       text not null default 'quote_tool',

  -- Job scope
  job_type     text not null check (job_type in ('interior','exterior','commercial','repair','deck')),
  address_line text,
  city         text,
  state        text,
  zip          text,
  sqft         integer,
  rooms        jsonb,      -- array of selected room presets
  surfaces     jsonb,      -- array of selected surface presets
  add_ons      jsonb,      -- { ceilings, trim, doors, windows }
  condition    integer check (condition between 1 and 5),
  photos       jsonb,      -- array of Supabase Storage URLs

  -- Contact
  first_name        text not null,
  last_name         text,
  email             text not null,
  phone             text not null,
  preferred_window  text,

  -- Computed quote
  quote_low   numeric,
  quote_mid   numeric,
  quote_high  numeric,
  quote_hours integer,
  quote_days  integer,

  -- Meta
  notes        text,
  utm          jsonb,
  referer      text,
  user_agent   text,
  ip_hash      text,      -- sha256 of IP for rate limiting without storing PII
  status       text not null default 'new' check (status in ('new','contacted','quoted','booked','lost')),
  owner_note   text       -- Rob's private note
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);
create index if not exists leads_status_idx     on public.leads (status);
create index if not exists leads_email_idx      on public.leads (email);

-- ─────────────────────────────────────────────────────────────────────────────
-- contacts — generic contact form
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.contacts (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null,
  email      text not null,
  phone      text,
  message    text not null,
  referer    text,
  user_agent text,
  ip_hash    text
);

create index if not exists contacts_created_at_idx on public.contacts (created_at desc);

-- ─────────────────────────────────────────────────────────────────────────────
-- customers + jobs — used by the portal (Phase 3+)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.customers (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email      text unique not null,
  phone      text,
  first_name text,
  last_name  text,
  address    text
);

create table if not exists public.jobs (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  customer_id   uuid references public.customers(id) on delete cascade,
  lead_id       uuid references public.leads(id),
  status        text not null default 'scheduled'
                check (status in ('scheduled','in_progress','completed','cancelled')),
  scheduled_start date,
  scheduled_end   date,
  actual_start    date,
  actual_end      date,
  crew_lead       text,
  scope_notes     text,
  invoice_total   numeric,
  paid            boolean not null default false
);

create table if not exists public.job_photos (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  job_id      uuid references public.jobs(id) on delete cascade,
  url         text not null,
  caption     text,
  taken_at    date
);

-- ─────────────────────────────────────────────────────────────────────────────
-- historical_estimates — populated from the PDF ingestion pipeline (Phase 7)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.historical_estimates (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  estimate_number   integer unique,
  estimate_date     text,
  source_file       text,
  job_type          text,
  customer          text,
  address_street    text,
  city              text,
  state             text,
  zip               text,
  rooms             jsonb,
  total_rooms       integer,
  floors            jsonb,
  floor_count       integer,
  specialty_items   jsonb,
  specialty_count   integer,
  exclusions        jsonb,
  estimated_days    integer,
  paint_brand       text,
  paint_tier        text,
  finishes          jsonb,
  coats             jsonb,
  labor_pre_discount numeric,
  discount_pct       numeric,
  labor_final        numeric,
  materials          numeric,
  total              numeric,
  is_repeat_customer boolean
);

create index if not exists historical_estimates_city_idx on public.historical_estimates (city);
create index if not exists historical_estimates_total_idx on public.historical_estimates (total);

-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security — leads/contacts are write-only from anon key
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.leads    enable row level security;
alter table public.contacts enable row level security;

-- Anonymous users can insert (via the API route using anon key); nobody can read.
-- The API route uses the service role key for reads/writes.
create policy "anon can insert leads"    on public.leads    for insert to anon with check (true);
create policy "anon can insert contacts" on public.contacts for insert to anon with check (true);
