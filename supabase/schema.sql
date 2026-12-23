-- ============================================================================
-- Varco CRM — schema Supabase (Postgres)
--
-- Da eseguire UNA volta nel SQL Editor del progetto Supabase.
-- E' rieseguibile: non cancella dati, ricrea solo funzioni e policy.
--
-- Modello dei permessi (Row Level Security):
--   staff   -> legge e scrive tutto
--   client  -> legge solo il proprio cliente, i propri progetti e cio' che e'
--              marcato visibile; puo' scrivere messaggi e spuntare le
--              scadenze assegnate a lui. Lead e note interne non li vede mai.
--   pending -> utente appena creato senza ruolo: non vede niente.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---- tabelle ---------------------------------------------------------------

create table if not exists public.clients (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null,
  company     text not null default '',
  email       text not null default '',
  phone       text not null default '',
  notes       text not null default '',
  lead_id     uuid,
  source      text,
  channel     text
);

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  email       text not null default '',
  full_name   text not null default '',
  role        text not null default 'pending' check (role in ('staff', 'client', 'pending')),
  client_id   uuid references public.clients (id) on delete set null
);

create table if not exists public.leads (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  name              text not null,
  company           text not null default '',
  email             text not null default '',
  phone             text not null default '',
  source            text not null check (source in ('ads', 'pr', 'organico')),
  channel           text not null default '',
  source_detail     text not null default '',
  services          text[] not null default '{}',
  stage             text not null default 'nuovo'
                    check (stage in ('nuovo', 'contattato', 'audit_fissato', 'audit_fatto', 'preventivo', 'trattativa', 'vinto', 'perso')),
  stage_changed_at  timestamptz not null default now(),
  value             numeric,
  next_action       text not null default '',
  next_action_date  date,
  lost_reason       text not null default '',
  lost_from         text,
  notes             text not null default '',
  client_id         uuid references public.clients (id) on delete set null
);

create table if not exists public.lead_events (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references public.leads (id) on delete cascade,
  created_at  timestamptz not null default now(),
  kind        text not null default 'nota',
  body        text not null default '',
  author_name text not null default ''
);

create table if not exists public.projects (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  client_id        uuid not null references public.clients (id) on delete cascade,
  service          text not null,
  title            text not null,
  status           text not null default 'attivo' check (status in ('attivo', 'in_pausa', 'completato')),
  start_date       date,
  due_date         date,
  reports_included boolean not null default false,
  summary          text not null default ''
);

create table if not exists public.milestones (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  title       text not null,
  position    integer not null default 0,
  status      text not null default 'da_fare' check (status in ('da_fare', 'in_corso', 'fatto')),
  due_date    date,
  done_at     timestamptz
);

create table if not exists public.tasks (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  title          text not null,
  due_date       date,
  done           boolean not null default false,
  done_at        timestamptz,
  side           text not null default 'varco' check (side in ('varco', 'cliente')),
  client_visible boolean not null default true,
  notes          text not null default ''
);

create table if not exists public.updates (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  body           text not null,
  author_id      uuid,
  author_name    text not null default '',
  author_role    text not null default 'staff' check (author_role in ('staff', 'client')),
  client_visible boolean not null default true
);

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  period      date not null,
  title       text not null default '',
  summary     text not null default '',
  url         text not null default '',
  metrics     jsonb not null default '[]'::jsonb,
  published   boolean not null default false
);

create index if not exists leads_stage_idx       on public.leads (stage);
create index if not exists lead_events_lead_idx  on public.lead_events (lead_id);
create index if not exists projects_client_idx   on public.projects (client_id);
create index if not exists milestones_proj_idx   on public.milestones (project_id);
create index if not exists tasks_proj_idx        on public.tasks (project_id);
create index if not exists updates_proj_idx      on public.updates (project_id);
create index if not exists reports_proj_idx      on public.reports (project_id);

-- ---- funzioni di appoggio per le policy ------------------------------------
-- SECURITY DEFINER: leggono profiles senza passare dalla RLS di profiles
-- stessa, altrimenti la policy richiamerebbe se stessa all'infinito.

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'staff');
$$;

create or replace function public.my_client_id() returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from public.profiles where id = auth.uid() and role = 'client';
$$;

create or replace function public.is_my_project(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.projects p where p.id = pid and p.client_id = public.my_client_id());
$$;

-- Ogni nuovo utente Auth riceve un profilo "pending": esiste ma non vede
-- niente finche' il team non gli assegna un ruolo (lo fa api/crm-users.js).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Il cliente spunta una scadenza assegnata a lui. Passa da una funzione
-- perche' la RLS non sa limitare le colonne: con una policy di UPDATE
-- potrebbe riscriversi anche titolo e data.
create or replace function public.complete_client_task(task_id uuid, is_done boolean) returns public.tasks
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  update public.tasks
     set done = is_done, done_at = case when is_done then now() else null end
   where id = task_id and side = 'cliente' and client_visible
     and public.is_my_project(project_id)
  returning * into t;
  if t.id is null then raise exception 'Operazione non consentita'; end if;
  return t;
end;
$$;

revoke all on function public.complete_client_task(uuid, boolean) from public, anon;
grant execute on function public.complete_client_task(uuid, boolean) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---- Row Level Security ----------------------------------------------------

alter table public.profiles    enable row level security;
alter table public.clients     enable row level security;
alter table public.leads       enable row level security;
alter table public.lead_events enable row level security;
alter table public.projects    enable row level security;
alter table public.milestones  enable row level security;
alter table public.tasks       enable row level security;
alter table public.updates     enable row level security;
alter table public.reports     enable row level security;

-- Nessun accesso anonimo; agli utenti autenticati i privilegi di tabella,
-- poi sono le policy a decidere riga per riga.
revoke all on public.profiles, public.clients, public.leads, public.lead_events, public.projects,
              public.milestones, public.tasks, public.updates, public.reports from anon;
grant select, insert, update, delete on public.profiles, public.clients, public.leads, public.lead_events,
              public.projects, public.milestones, public.tasks, public.updates, public.reports to authenticated;

-- staff: tutto, su tutte le tabelle
do $$
declare t text;
begin
  foreach t in array array['profiles', 'clients', 'leads', 'lead_events', 'projects', 'milestones', 'tasks', 'updates', 'reports'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- cliente: sola lettura sul proprio perimetro
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());

drop policy if exists client_read on public.clients;
create policy client_read on public.clients for select to authenticated using (id = public.my_client_id());

drop policy if exists client_read on public.projects;
create policy client_read on public.projects for select to authenticated using (client_id = public.my_client_id());

drop policy if exists client_read on public.milestones;
create policy client_read on public.milestones for select to authenticated using (public.is_my_project(project_id));

drop policy if exists client_read on public.tasks;
create policy client_read on public.tasks for select to authenticated using (client_visible and public.is_my_project(project_id));

drop policy if exists client_read on public.updates;
create policy client_read on public.updates for select to authenticated using (client_visible and public.is_my_project(project_id));

drop policy if exists client_read on public.reports;
create policy client_read on public.reports for select to authenticated using (published and public.is_my_project(project_id));

-- cliente: puo' scrivere un messaggio sui propri progetti, a proprio nome
drop policy if exists client_write on public.updates;
create policy client_write on public.updates for insert to authenticated
  with check (author_id = auth.uid() and author_role = 'client' and client_visible and public.is_my_project(project_id));

-- ============================================================================
-- DOPO AVER ESEGUITO QUESTO FILE: crea il primo utente del team da
-- Authentication -> Users -> Add user, poi promuovilo:
--
--   update public.profiles set role = 'staff', full_name = 'Il tuo nome'
--    where email = 'tua@email.it';
--
-- Da li' in poi colleghi e clienti si creano dal CRM (Impostazioni / Accesso
-- cliente). Vedi crm/README.md.
-- ============================================================================
