-- Modelo oficial: a compra é a fonte monetária e seus consumidores definem a divisão.
-- As tabelas consumptions/consumption_participants permanecem temporariamente para rollback.

alter table public.profiles add column if not exists email text;

alter table public.events
  add column if not exists division_method text not null default 'by_consumption',
  add column if not exists theme_secondary text not null default '#8B6B2B',
  add column if not exists theme_accent text not null default '#F0C86A',
  add column if not exists closed_at timestamptz;

alter table public.events drop constraint if exists events_division_method_check;
alter table public.events
  add constraint events_division_method_check
  check (division_method in ('by_consumption', 'equal'));

alter table public.events alter column event_date set not null;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, new.raw_user_meta_data ->> 'name', new.email)
  on conflict (id) do update
  set name = excluded.name,
      email = excluded.email;
  return new;
end;
$$;

drop trigger if exists auth_user_profile_created on auth.users;
create trigger auth_user_profile_created
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function public.handle_new_user_profile();

alter table public.event_participants
  add column if not exists status text not null default 'confirmed';

alter table public.event_participants drop constraint if exists event_participants_status_check;
alter table public.event_participants
  add constraint event_participants_status_check
  check (status in ('pending', 'confirmed'));

alter table public.purchases
  add column if not exists original_unit_value numeric(12,2),
  add column if not exists purchased_at timestamptz not null default now();

alter table public.purchases drop constraint if exists purchases_quantity_check;
alter table public.purchases drop constraint if exists purchases_unit_value_check;
alter table public.purchases drop constraint if exists purchases_total_value_check;
alter table public.purchases drop constraint if exists purchases_original_unit_value_check;
alter table public.purchases
  add constraint purchases_quantity_check check (quantity > 0),
  add constraint purchases_unit_value_check check (unit_value >= 0),
  add constraint purchases_total_value_check check (total_value >= 0),
  add constraint purchases_original_unit_value_check check (original_unit_value is null or original_unit_value >= 0);

create or replace function public.calculate_purchase_total()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.total_value := round(new.quantity * new.unit_value, 2);
  return new;
end;
$$;

drop trigger if exists purchases_calculate_total on public.purchases;
create trigger purchases_calculate_total
before insert or update of quantity, unit_value on public.purchases
for each row execute function public.calculate_purchase_total();

create table if not exists public.items_to_bring (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid references public.event_participants(id) on delete set null,
  name text not null,
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'delivered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.purchase_consumers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  source_group_id uuid references public.consumption_groups(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (purchase_id, participant_id)
);

create unique index if not exists events_id_organizer_unique on public.events(id, organizer_id);
create unique index if not exists event_participants_event_id_id_unique on public.event_participants(event_id, id);
create unique index if not exists purchases_event_id_id_unique on public.purchases(event_id, id);
create unique index if not exists consumption_groups_event_id_id_unique on public.consumption_groups(event_id, id);
create unique index if not exists consumption_groups_event_name_unique
  on public.consumption_groups(event_id, lower(name));

alter table public.purchases drop constraint if exists purchases_event_participant_same_event;
alter table public.purchases
  add constraint purchases_event_participant_same_event
  foreign key (event_id, participant_id)
  references public.event_participants(event_id, id);

alter table public.simulated_payments drop constraint if exists simulated_payments_payer_same_event;
alter table public.simulated_payments drop constraint if exists simulated_payments_receiver_same_event;
alter table public.simulated_payments
  add constraint simulated_payments_payer_same_event
  foreign key (event_id, payer_id)
  references public.event_participants(event_id, id),
  add constraint simulated_payments_receiver_same_event
  foreign key (event_id, receiver_id)
  references public.event_participants(event_id, id) on delete set null (receiver_id);

alter table public.simulated_payments drop constraint if exists simulated_payments_value_check;
alter table public.simulated_payments
  add constraint simulated_payments_value_check check (value > 0);

alter table public.consumption_group_members
  add column if not exists event_id uuid;

update public.consumption_group_members member
set event_id = groups.event_id
from public.consumption_groups groups
where groups.id = member.group_id
  and member.event_id is null;

alter table public.consumption_group_members alter column event_id set not null;
alter table public.consumption_group_members drop constraint if exists consumption_group_members_group_same_event;
alter table public.consumption_group_members drop constraint if exists consumption_group_members_participant_same_event;
alter table public.consumption_group_members
  add constraint consumption_group_members_group_same_event
  foreign key (event_id, group_id)
  references public.consumption_groups(event_id, id) on delete cascade,
  add constraint consumption_group_members_participant_same_event
  foreign key (event_id, participant_id)
  references public.event_participants(event_id, id) on delete cascade;

alter table public.items_to_bring drop constraint if exists items_to_bring_participant_same_event;
alter table public.items_to_bring
  add constraint items_to_bring_participant_same_event
  foreign key (event_id, participant_id)
  references public.event_participants(event_id, id) on delete set null (participant_id);

alter table public.purchase_consumers drop constraint if exists purchase_consumers_purchase_same_event;
alter table public.purchase_consumers drop constraint if exists purchase_consumers_participant_same_event;
alter table public.purchase_consumers drop constraint if exists purchase_consumers_group_same_event;
alter table public.purchase_consumers
  add constraint purchase_consumers_purchase_same_event
  foreign key (event_id, purchase_id)
  references public.purchases(event_id, id) on delete cascade,
  add constraint purchase_consumers_participant_same_event
  foreign key (event_id, participant_id)
  references public.event_participants(event_id, id) on delete cascade,
  add constraint purchase_consumers_group_same_event
  foreign key (event_id, source_group_id)
  references public.consumption_groups(event_id, id) on delete set null (source_group_id);

alter table public.event_financial_adjustments drop constraint if exists event_financial_adjustments_interest_check;
alter table public.event_financial_adjustments drop constraint if exists event_financial_adjustments_waste_check;
alter table public.event_financial_adjustments
  add constraint event_financial_adjustments_interest_check check (interest_percent between 0 and 100),
  add constraint event_financial_adjustments_waste_check check (waste_percent between 0 and 100);

create index if not exists items_to_bring_event_id_idx on public.items_to_bring(event_id);
create index if not exists items_to_bring_participant_id_idx on public.items_to_bring(participant_id);
create index if not exists purchase_consumers_event_id_idx on public.purchase_consumers(event_id);
create index if not exists purchase_consumers_purchase_id_idx on public.purchase_consumers(purchase_id);
create index if not exists purchase_consumers_participant_id_idx on public.purchase_consumers(participant_id);

-- Dados existentes adotam a regra oficial documentada: todos consomem por padrão.
insert into public.purchase_consumers (event_id, purchase_id, participant_id)
select purchase.event_id, purchase.id, participant.id
from public.purchases purchase
join public.event_participants participant on participant.event_id = purchase.event_id
on conflict (purchase_id, participant_id) do nothing;

create or replace function public.prevent_closed_event_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  target_event_id uuid;
begin
  target_event_id := case when tg_op = 'DELETE' then old.event_id else new.event_id end;
  if exists (select 1 from public.events where id = target_event_id and status = 'closed') then
    raise exception 'Eventos encerrados são somente para consulta.';
  end if;
  if tg_op = 'UPDATE' and old.event_id <> new.event_id and exists (
    select 1 from public.events where id = old.event_id and status = 'closed'
  ) then
    raise exception 'Eventos encerrados são somente para consulta.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create or replace function public.prevent_closed_event_reopen()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'closed' then
    raise exception 'Eventos encerrados são somente para consulta.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if new.status = 'closed' and new.closed_at is null then
    new.closed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists events_prevent_reopen on public.events;
create trigger events_prevent_reopen
before update or delete on public.events
for each row execute function public.prevent_closed_event_reopen();

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'event_participants',
    'purchases',
    'consumption_groups',
    'consumption_group_members',
    'items_to_bring',
    'purchase_consumers',
    'event_financial_adjustments',
    'simulated_payments',
    'consumptions'
  ] loop
    execute format('drop trigger if exists %I_prevent_closed_mutation on public.%I', table_name, table_name);
    execute format(
      'create trigger %I_prevent_closed_mutation before insert or update or delete on public.%I for each row execute function public.prevent_closed_event_mutation()',
      table_name,
      table_name
    );
  end loop;
end;
$$;

-- As tabelas de associação legadas não possuem event_id; o trigger usa a entidade-pai.
create or replace function public.prevent_closed_consumption_participant_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  target_consumption_id uuid;
begin
  target_consumption_id := case when tg_op = 'DELETE' then old.consumption_id else new.consumption_id end;
  if exists (
    select 1
    from public.consumptions consumption
    join public.events event on event.id = consumption.event_id
    where consumption.id = target_consumption_id and event.status = 'closed'
  ) then
    raise exception 'Eventos encerrados são somente para consulta.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists consumption_participants_prevent_closed_mutation on public.consumption_participants;
create trigger consumption_participants_prevent_closed_mutation
before insert or update or delete on public.consumption_participants
for each row execute function public.prevent_closed_consumption_participant_mutation();

create or replace function public.replace_consumption_group_members(
  target_group_id uuid,
  participant_ids uuid[]
)
returns setof public.consumption_group_members
language plpgsql
security invoker
set search_path = public
as $$
declare
  target_event_id uuid;
begin
  select event_id into target_event_id
  from public.consumption_groups
  where id = target_group_id;

  if target_event_id is null then
    raise exception 'Grupo de consumo não encontrado.';
  end if;

  delete from public.consumption_group_members where group_id = target_group_id;

  return query
  insert into public.consumption_group_members (event_id, group_id, participant_id)
  select target_event_id, target_group_id, participant.id
  from public.event_participants participant
  where participant.event_id = target_event_id
    and participant.id = any(coalesce(participant_ids, array[]::uuid[]))
  on conflict (group_id, participant_id) do nothing
  returning *;
end;
$$;

create or replace function public.replace_purchase_consumers(
  target_purchase_id uuid,
  participant_ids uuid[],
  target_source_group_id uuid default null
)
returns setof public.purchase_consumers
language plpgsql
security invoker
set search_path = public
as $$
declare
  target_event_id uuid;
begin
  select event_id into target_event_id
  from public.purchases
  where id = target_purchase_id;

  if target_event_id is null then
    raise exception 'Compra não encontrada.';
  end if;

  if target_source_group_id is not null and not exists (
    select 1 from public.consumption_groups
    where id = target_source_group_id and event_id = target_event_id
  ) then
    raise exception 'O grupo informado não pertence ao evento da compra.';
  end if;

  delete from public.purchase_consumers where purchase_id = target_purchase_id;

  return query
  insert into public.purchase_consumers (event_id, purchase_id, participant_id, source_group_id)
  select target_event_id, target_purchase_id, participant.id, target_source_group_id
  from public.event_participants participant
  where participant.event_id = target_event_id
    and participant.id = any(coalesce(participant_ids, array[]::uuid[]))
  on conflict (purchase_id, participant_id) do nothing
  returning *;
end;
$$;

create or replace function public.create_purchase_with_consumers(
  target_event_id uuid,
  target_participant_id uuid,
  purchase_name text,
  purchase_quantity numeric,
  purchase_unit_value numeric,
  purchase_original_unit_value numeric,
  participant_ids uuid[],
  target_source_group_id uuid default null
)
returns public.purchases
language plpgsql
security invoker
set search_path = public
as $$
declare
  created_purchase public.purchases;
begin
  if not exists (
    select 1 from public.event_participants
    where id = target_participant_id and event_id = target_event_id
  ) then
    raise exception 'O comprador não pertence ao evento.';
  end if;

  insert into public.purchases (
    event_id,
    participant_id,
    name,
    quantity,
    unit_value,
    total_value,
    original_unit_value
  ) values (
    target_event_id,
    target_participant_id,
    purchase_name,
    purchase_quantity,
    purchase_unit_value,
    0,
    purchase_original_unit_value
  ) returning * into created_purchase;

  perform public.replace_purchase_consumers(
    created_purchase.id,
    participant_ids,
    target_source_group_id
  );

  return created_purchase;
end;
$$;

alter table public.items_to_bring enable row level security;
alter table public.purchase_consumers enable row level security;

drop policy if exists "items to bring own event" on public.items_to_bring;
create policy "items to bring own event" on public.items_to_bring for all
using (exists (select 1 from public.events event where event.id = event_id and event.organizer_id = auth.uid()))
with check (exists (select 1 from public.events event where event.id = event_id and event.organizer_id = auth.uid()));

drop policy if exists "purchase consumers own event" on public.purchase_consumers;
create policy "purchase consumers own event" on public.purchase_consumers for all
using (exists (select 1 from public.events event where event.id = event_id and event.organizer_id = auth.uid()))
with check (exists (select 1 from public.events event where event.id = event_id and event.organizer_id = auth.uid()));
