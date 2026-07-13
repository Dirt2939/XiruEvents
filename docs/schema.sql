-- Schema de referência derivado de supabase/migrations.
-- As migrations são a fonte executável oficial.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null,
  theme_color text not null default '#C9A646',
  theme_secondary text not null default '#8B6B2B',
  theme_accent text not null default '#F0C86A',
  location text,
  event_date date not null,
  expected_participants integer not null default 0 check (expected_participants >= 0),
  division_method text not null default 'by_consumption' check (division_method in ('by_consumption', 'equal')),
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed')),
  created_at timestamptz not null default now(),
  unique (event_id, id)
);

create table public.items_to_bring (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid references public.event_participants(id) on delete set null,
  name text not null,
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  contribution_value numeric(12,2) not null default 0 check (contribution_value >= 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'delivered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (event_id, participant_id) references public.event_participants(event_id, id) on delete set null (participant_id),
  check (contribution_value = 0 or participant_id is not null)
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  name text not null,
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  unit_value numeric(12,2) not null check (unit_value >= 0),
  total_value numeric(12,2) not null check (total_value >= 0),
  original_unit_value numeric(12,2) check (original_unit_value >= 0),
  purchased_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (event_id, id),
  foreign key (event_id, participant_id) references public.event_participants(event_id, id)
);

create table public.consumption_groups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text,
  kind text not null default 'custom' check (kind in ('default', 'custom')),
  created_at timestamptz not null default now(),
  unique (event_id, id)
);

create unique index consumption_groups_event_name_unique
  on public.consumption_groups(event_id, lower(name));

create table public.consumption_group_members (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  group_id uuid not null references public.consumption_groups(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, participant_id),
  foreign key (event_id, group_id) references public.consumption_groups(event_id, id) on delete cascade,
  foreign key (event_id, participant_id) references public.event_participants(event_id, id) on delete cascade
);

create table public.purchase_consumers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  source_group_id uuid references public.consumption_groups(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (purchase_id, participant_id),
  foreign key (event_id, purchase_id) references public.purchases(event_id, id) on delete cascade,
  foreign key (event_id, participant_id) references public.event_participants(event_id, id) on delete cascade,
  foreign key (event_id, source_group_id) references public.consumption_groups(event_id, id) on delete set null (source_group_id)
);

create table public.event_financial_adjustments (
  event_id uuid primary key references public.events(id) on delete cascade,
  interest_percent numeric(7,2) not null default 0 check (interest_percent between 0 and 100),
  waste_percent numeric(7,2) not null default 0 check (waste_percent between 0 and 100),
  updated_at timestamptz not null default now()
);

create table public.simulated_payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  payer_id uuid not null references public.event_participants(id) on delete cascade,
  receiver_id uuid references public.event_participants(id) on delete set null,
  value numeric(12,2) not null check (value > 0),
  method text not null check (method in ('PIX', 'Cartão', 'Dinheiro')),
  status text not null default 'paid' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (event_id, payer_id) references public.event_participants(event_id, id),
  foreign key (event_id, receiver_id) references public.event_participants(event_id, id) on delete set null (receiver_id)
);

-- Todas as tabelas possuem RLS. O organizador acessa somente os dados dos próprios eventos.
-- Triggers impedem alterações em eventos encerrados e garantem totais de compra calculados.
