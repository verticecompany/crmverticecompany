-- Schema de referência Supabase (PostgreSQL + RLS) para espelhamento/deploy do módulo SDR
-- No CRM atual (vb.crmverticecompany), os dados já persistem no PostgreSQL via Sequelize.

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  company_id integer not null,
  name text not null,
  representative_name text,
  tone text,
  gemini_model text default 'gemini-flash-latest',
  gemini_key_validated boolean default false,
  context text,
  script text,
  schedule_json jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.agent_media (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid references public.agents(id) on delete cascade,
  company_id integer not null,
  media_key text not null,
  title text not null,
  url text,
  created_at timestamptz default now()
);

create table if not exists public.agent_variables (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid references public.agents(id) on delete cascade,
  company_id integer not null,
  var_key text not null,
  label text,
  default_value text,
  created_at timestamptz default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  company_id integer not null,
  agent_id uuid references public.agents(id) on delete set null,
  segment text default 'indefinido',
  stage text default 'Novo Contato',
  nome text,
  telefone text,
  email text,
  data_horario text,
  proposal_notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  company_id integer not null,
  agent_id uuid references public.agents(id) on delete set null,
  lead_id uuid references public.leads(id) on delete cascade,
  current_stage text,
  paused boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade,
  company_id integer not null,
  role text not null,
  content text not null,
  bubbles jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

alter table public.agents enable row level security;
alter table public.agent_media enable row level security;
alter table public.agent_variables enable row level security;
alter table public.leads enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy "tenant_isolation_agents" on public.agents
  using (company_id = (auth.jwt() ->> 'company_id')::integer);
create policy "tenant_isolation_agent_media" on public.agent_media
  using (company_id = (auth.jwt() ->> 'company_id')::integer);
create policy "tenant_isolation_agent_variables" on public.agent_variables
  using (company_id = (auth.jwt() ->> 'company_id')::integer);
create policy "tenant_isolation_leads" on public.leads
  using (company_id = (auth.jwt() ->> 'company_id')::integer);
create policy "tenant_isolation_conversations" on public.conversations
  using (company_id = (auth.jwt() ->> 'company_id')::integer);
create policy "tenant_isolation_messages" on public.messages
  using (company_id = (auth.jwt() ->> 'company_id')::integer);
