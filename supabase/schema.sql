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

-- Link utili del cliente (sito, web app, social): { "sito": "https://...", "instagram": "https://..." }
alter table public.clients add column if not exists links jsonb not null default '{}';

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
  source            text not null check (source in ('ads', 'pr', 'organico', 'sito')),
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

-- Fonte "sito": i lead che arrivano dal modulo di contatto (api/contatto.js).
-- Su un database creato prima il vincolo va rifatto, da qui il drop.
alter table public.leads drop constraint if exists leads_source_check;
alter table public.leads add constraint leads_source_check check (source in ('ads', 'pr', 'organico', 'sito'));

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

-- Foto caricate su una fase (milestone_id) o in un messaggio (update_id).
-- Il file sta nel bucket privato "crm-files", in una cartella col nome del
-- progetto: path = '<project_id>/<uuid>.jpg'.
create table if not exists public.attachments (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid references public.milestones (id) on delete cascade,
  update_id    uuid references public.updates (id) on delete cascade,
  -- unique: un file appartiene a una sola riga. Senza, un cliente potrebbe
  -- registrare un secondo allegato sullo stesso file di una nota interna e
  -- ottenere cosi' il permesso di leggerlo.
  path         text not null unique,
  name         text not null default '',
  uploaded_by  uuid
);
create index if not exists attachments_proj_idx on public.attachments (project_id);

-- Eventi inseriti a mano nel calendario (meet, chiamate, promemoria…).
-- Follow-up, scadenze, fasi e consegne non stanno qui: il calendario li
-- legge dalle loro tabelle.
create table if not exists public.calendar_events (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  title          text not null,
  kind           text not null default 'meet',
  date           date not null,
  time           time,
  end_time       time,
  link           text not null default '',
  notes          text not null default '',
  lead_id        uuid references public.leads (id) on delete set null,
  client_id      uuid references public.clients (id) on delete cascade,
  client_visible boolean not null default false
);
create index if not exists calendar_events_date_idx on public.calendar_events (date);
-- Prenotazioni fatte dal cliente e collegamento a Google Calendar.
alter table public.calendar_events add column if not exists booked_by uuid references public.profiles (id) on delete set null;
alter table public.calendar_events add column if not exists google_event_id text not null default '';

-- Quando i clienti possono prenotare: una sola riga, la modifica il team dalle
-- Impostazioni. I clienti non la leggono: gli orari liberi li calcola
-- /api/crm-calendar, cosi' non vedono gli impegni del team.
create table if not exists public.booking_settings (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  enabled      boolean not null default true,
  days         int[] not null default '{1,2,3,4,5}',      -- 1 = lunedi' … 7 = domenica
  start_time   time not null default '09:30',
  end_time     time not null default '18:00',
  slot_minutes int not null default 30 check (slot_minutes between 10 and 240),
  notice_hours int not null default 24 check (notice_hours between 0 and 720),
  horizon_days int not null default 21 check (horizon_days between 1 and 90)
);

-- Segreti usati solo dalle funzioni server (oggi: l'accesso a Google Calendar).
-- RLS attiva e nessuna policy: nessun utente del CRM, nemmeno del team, puo'
-- leggerla dal browser. Ci arriva solo la chiave service_role.
create table if not exists public.crm_secrets (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Prospect: aziende individuate per l'outreach, prima che diventino lead.
-- Solo il team li vede. L'invio dei messaggi non parte da qui: il CRM
-- conserva bozza, canale e stato, una persona invia dal proprio account.
create table if not exists public.prospects (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  company          text not null,
  website          text not null default '',
  sector           text not null default '',
  city             text not null default '',
  contact_name     text not null default '',
  email            text not null default '',
  phone            text not null default '',
  instagram        text not null default '',
  facebook         text not null default '',
  linkedin         text not null default '',
  services         text[] not null default '{}',
  research         text not null default '',
  angle            text not null default '',
  video_url        text not null default '',
  message          text not null default '',
  followup_message text not null default '',
  channel          text not null default 'email',
  status           text not null default 'trovato'
                   check (status in ('trovato', 'revisione', 'pronto', 'inviato', 'followup', 'risposta', 'scartato')),
  sent_at          timestamptz,
  followup_due     date,
  followup_sent_at timestamptz,
  lead_id          uuid references public.leads (id) on delete set null,
  notes            text not null default '',
  discard_reason   text not null default ''
);
create index if not exists prospects_status_idx on public.prospects (status);
-- Scheda digitale raccolta dall'agente di ricerca: serve a scegliere chi
-- contattare e a distribuire i prospect su tutti i servizi.
alter table public.prospects add column if not exists province       text not null default '';
alter table public.prospects add column if not exists region         text not null default '';
alter table public.prospects add column if not exists tiktok         text not null default '';
alter table public.prospects add column if not exists has_site       boolean;               -- null = non verificato
alter table public.prospects add column if not exists site_notes     text not null default '';
alter table public.prospects add column if not exists social         jsonb not null default '{}';  -- { instagram: { followers, level 0-3, last_post }, ... }
alter table public.prospects add column if not exists ads_active     boolean;               -- null = non verificato
alter table public.prospects add column if not exists ads_count      int;
alter table public.prospects add column if not exists google_reviews int;
alter table public.prospects add column if not exists google_rating  numeric;
alter table public.prospects add column if not exists score          int check (score between 1 and 5);
alter table public.prospects add column if not exists service_fit    jsonb not null default '{}';  -- { "seo": 4, "chatbot": 2, ... } da 1 a 5
alter table public.prospects add column if not exists checked_at     date;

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
-- Le tre funzioni usate dalle policy servono solo a chi ha fatto l'accesso:
-- un visitatore anonimo non deve poterle chiamare da /rest/v1/rpc.
revoke all on function public.is_staff(), public.my_client_id(), public.is_my_project(uuid) from public, anon;
grant execute on function public.is_staff(), public.my_client_id(), public.is_my_project(uuid) to authenticated, service_role;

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
alter table public.attachments enable row level security;
alter table public.calendar_events enable row level security;
alter table public.prospects   enable row level security;
alter table public.booking_settings enable row level security;
alter table public.crm_secrets enable row level security;
revoke all on public.crm_secrets from anon, authenticated;

-- Nessun accesso anonimo; agli utenti autenticati i privilegi di tabella,
-- poi sono le policy a decidere riga per riga.
revoke all on public.profiles, public.clients, public.leads, public.lead_events, public.projects,
              public.milestones, public.tasks, public.updates, public.reports, public.attachments, public.calendar_events, public.prospects, public.booking_settings from anon;
grant select, insert, update, delete on public.profiles, public.clients, public.leads, public.lead_events,
              public.projects, public.milestones, public.tasks, public.updates, public.reports, public.attachments, public.calendar_events, public.prospects, public.booking_settings to authenticated;

-- staff: tutto, su tutte le tabelle
do $$
declare t text;
begin
  foreach t in array array['profiles', 'clients', 'leads', 'lead_events', 'projects', 'milestones', 'tasks', 'updates', 'reports', 'attachments', 'calendar_events', 'prospects', 'booking_settings'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- cliente: sola lettura sul proprio perimetro
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());

-- clients e calendar_events contengono anche dati solo per il team (note
-- interne, link, provenienza, lead collegato) e la RLS non sa nascondere le
-- colonne: il cliente non legge le tabelle, ma queste due funzioni, che
-- restituiscono solo cio' che il portale mostra.
drop policy if exists client_read on public.clients;
drop function if exists public.my_client();
create function public.my_client() returns table (id uuid, created_at timestamptz, name text, company text, email text, phone text)
language sql stable security definer set search_path = public as $$
  select c.id, c.created_at, c.name, c.company, c.email, c.phone from public.clients c where c.id = public.my_client_id();
$$;
drop function if exists public.my_events();
create function public.my_events() returns table (id uuid, created_at timestamptz, title text, kind text, date date, "time" time, end_time time, link text, client_id uuid, client_visible boolean, booked_by uuid)
language sql stable security definer set search_path = public as $$
  select e.id, e.created_at, e.title, e.kind, e.date, e."time", e.end_time, e.link, e.client_id, e.client_visible, e.booked_by
    from public.calendar_events e where e.client_visible and e.client_id = public.my_client_id();
$$;
revoke all on function public.my_client(), public.my_events() from public, anon;
grant execute on function public.my_client(), public.my_events() to authenticated;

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

-- Il cliente vede solo gli appuntamenti collegati a lui e marcati visibili,
-- senza le note: passa da my_events() (vedi sopra).
drop policy if exists client_read on public.calendar_events;

-- ---- foto --------------------------------------------------------------------
-- Il cliente vede le foto delle fasi dei suoi progetti e quelle dei messaggi
-- che puo' leggere (la sottoquery su updates passa dalla RLS di updates:
-- una nota interna resta invisibile, foto comprese).
drop policy if exists client_read on public.attachments;
create policy client_read on public.attachments for select to authenticated
  using (public.is_my_project(project_id)
         and (update_id is null or exists (select 1 from public.updates u where u.id = update_id)));

-- Puo' allegare foto solo a un proprio messaggio, e solo dentro la cartella
-- del proprio progetto: senza il controllo sul path potrebbe registrare una
-- riga che punta al file di un altro cliente e farsi dare il permesso di leggerlo.
drop policy if exists client_write on public.attachments;
create policy client_write on public.attachments for insert to authenticated
  with check (public.is_my_project(project_id)
              and milestone_id is null
              and uploaded_by = auth.uid()
              and path like project_id::text || '/%'
              and exists (select 1 from public.updates u where u.id = update_id and u.author_id = auth.uid()));

-- Bucket privato: niente URL pubblici, solo link firmati a tempo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crm-files', 'crm-files', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists crm_staff_all on storage.objects;
create policy crm_staff_all on storage.objects for all to authenticated
  using (bucket_id = 'crm-files' and public.is_staff())
  with check (bucket_id = 'crm-files' and public.is_staff());

-- Lettura: solo i file per cui esiste un allegato che il cliente puo' vedere.
-- Non basta "sta nella cartella del mio progetto": li' dentro ci sono anche
-- le foto delle note interne.
drop policy if exists crm_client_read on storage.objects;
create policy crm_client_read on storage.objects for select to authenticated
  using (bucket_id = 'crm-files'
         and exists (select 1 from public.attachments a
                      -- "objects.name" per esteso: anche attachments ha una
                      -- colonna name, e senza prefisso vincerebbe quella.
                      where a.path = objects.name and objects.name like a.project_id::text || '/%'));

drop policy if exists crm_client_upload on storage.objects;
create policy crm_client_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'crm-files'
              and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
              and public.is_my_project(((storage.foldername(name))[1])::uuid));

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
