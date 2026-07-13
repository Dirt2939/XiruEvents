create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null,
  theme_color text not null default '#C9A646',
  location text,
  event_date date,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  name text not null,
  quantity numeric(12,2) not null default 1,
  unit_value numeric(12,2) not null,
  total_value numeric(12,2) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.consumptions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  description text not null,
  total_value numeric(12,2) not null,
  consumed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.consumption_participants (
  id uuid primary key default gen_random_uuid(),
  consumption_id uuid not null references public.consumptions(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (consumption_id, participant_id)
);

create table if not exists public.simulated_payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  payer_id uuid not null references public.event_participants(id) on delete cascade,
  receiver_id uuid references public.event_participants(id) on delete set null,
  value numeric(12,2) not null,
  method text not null check (method in ('PIX', 'Cartão', 'Dinheiro')),
  status text not null default 'paid' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists events_organizer_id_idx on public.events(organizer_id);
create index if not exists events_status_idx on public.events(status);
create index if not exists event_participants_event_id_idx on public.event_participants(event_id);
create index if not exists purchases_event_id_idx on public.purchases(event_id);
create index if not exists purchases_participant_id_idx on public.purchases(participant_id);
create index if not exists consumptions_event_id_idx on public.consumptions(event_id);
create index if not exists consumption_participants_consumption_id_idx on public.consumption_participants(consumption_id);
create index if not exists consumption_participants_participant_id_idx on public.consumption_participants(participant_id);
create index if not exists simulated_payments_event_id_idx on public.simulated_payments(event_id);

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_participants enable row level security;
alter table public.purchases enable row level security;
alter table public.consumptions enable row level security;
alter table public.consumption_participants enable row level security;
alter table public.simulated_payments enable row level security;

drop policy if exists "profiles own select" on public.profiles;
drop policy if exists "profiles own insert" on public.profiles;
drop policy if exists "profiles own update" on public.profiles;
drop policy if exists "events own all" on public.events;
drop policy if exists "participants own event" on public.event_participants;
drop policy if exists "purchases own event" on public.purchases;
drop policy if exists "consumptions own event" on public.consumptions;
drop policy if exists "consumption participants own event" on public.consumption_participants;
drop policy if exists "simulated payments own event" on public.simulated_payments;

create policy "profiles own select" on public.profiles for select using (auth.uid() = id);
create policy "profiles own insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles own update" on public.profiles for update using (auth.uid() = id);

create policy "events own all" on public.events for all using (auth.uid() = organizer_id) with check (auth.uid() = organizer_id);

create policy "participants own event" on public.event_participants for all
using (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()))
with check (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));

create policy "purchases own event" on public.purchases for all
using (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()))
with check (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));

create policy "consumptions own event" on public.consumptions for all
using (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()))
with check (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));

create policy "consumption participants own event" on public.consumption_participants for all
using (
  exists (
    select 1
    from public.consumptions c
    join public.events e on e.id = c.event_id
    where c.id = consumption_id and e.organizer_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.consumptions c
    join public.events e on e.id = c.event_id
    where c.id = consumption_id and e.organizer_id = auth.uid()
  )
);

create policy "simulated payments own event" on public.simulated_payments for all
using (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()))
with check (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));
