create extension if not exists pgcrypto;

do $$ begin
  create type lead_status as enum ('new', 'contacted', 'quoted', 'booked', 'lost');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type job_type as enum ('interior', 'exterior', 'commercial', 'repair', 'deck');
exception
  when duplicate_object then null;
end $$;

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  source text not null default 'quote_tool',

  job_type job_type not null,
  address_line text,
  city text,
  state text,
  zip text,
  sqft integer,
  rooms jsonb,
  surfaces jsonb,
  add_ons jsonb,
  condition integer check (condition between 1 and 5),
  photos jsonb,

  first_name text not null,
  last_name text,
  email text not null,
  phone text not null,
  preferred_window text,

  quote_low numeric,
  quote_mid numeric,
  quote_high numeric,
  quote_hours integer,
  quote_days integer,

  ai_quote_low numeric,
  ai_quote_mid numeric,
  ai_quote_high numeric,
  ai_quote_hours integer,
  ai_quote_days integer,
  ai_confidence numeric check (ai_confidence is null or ai_confidence between 0 and 1),
  ai_method text,

  verified_quote_low numeric,
  verified_quote_mid numeric,
  verified_quote_high numeric,
  verified_at timestamptz,
  verified_by text,

  corrected_quote_low numeric,
  corrected_quote_mid numeric,
  corrected_quote_high numeric,
  corrected_quote_notes text,
  corrected_quote_updated_at timestamptz,
  corrected_quote_updated_by text,

  notes text,
  utm jsonb,
  referer text,
  user_agent text,
  ip_hash text,
  status lead_status not null default 'new',
  owner_note text
);

create index if not exists leads_created_at_idx on leads (created_at desc);
create index if not exists leads_status_idx on leads (status);
create index if not exists leads_email_idx on leads (email);
create index if not exists leads_ai_method_idx on leads (ai_method);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  phone text,
  message text not null,
  referer text,
  user_agent text,
  ip_hash text
);

create index if not exists contacts_created_at_idx on contacts (created_at desc);

create table if not exists estimate_audit_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  created_at timestamptz not null default now(),
  actor_email text not null,
  action text not null,
  before_state jsonb,
  after_state jsonb
);

create index if not exists estimate_audit_events_lead_idx on estimate_audit_events (lead_id, created_at desc);
