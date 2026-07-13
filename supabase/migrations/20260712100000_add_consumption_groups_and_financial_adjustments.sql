create table if not exists public.consumption_groups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text,
  kind text not null default 'custom' check (kind in ('default', 'custom')),
  created_at timestamptz not null default now()
);

create table if not exists public.consumption_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.consumption_groups(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, participant_id)
);

create table if not exists public.event_financial_adjustments (
  event_id uuid primary key references public.events(id) on delete cascade,
  interest_percent numeric(7,2) not null default 0,
  waste_percent numeric(7,2) not null default 0,
  addition_percent numeric(7,2) not null default 0,
  discount_percent numeric(7,2) not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists consumption_groups_event_id_idx on public.consumption_groups(event_id);
create index if not exists consumption_group_members_group_id_idx on public.consumption_group_members(group_id);
create index if not exists consumption_group_members_participant_id_idx on public.consumption_group_members(participant_id);

alter table public.consumption_groups enable row level security;
alter table public.consumption_group_members enable row level security;
alter table public.event_financial_adjustments enable row level security;

drop policy if exists "consumption groups own event" on public.consumption_groups;
drop policy if exists "consumption group members own event" on public.consumption_group_members;
drop policy if exists "financial adjustments own event" on public.event_financial_adjustments;

create policy "consumption groups own event" on public.consumption_groups for all
using (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()))
with check (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));

create policy "consumption group members own event" on public.consumption_group_members for all
using (
  exists (
    select 1
    from public.consumption_groups g
    join public.events e on e.id = g.event_id
    where g.id = group_id and e.organizer_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.consumption_groups g
    join public.events e on e.id = g.event_id
    where g.id = group_id and e.organizer_id = auth.uid()
  )
);

create policy "financial adjustments own event" on public.event_financial_adjustments for all
using (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()))
with check (exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));
