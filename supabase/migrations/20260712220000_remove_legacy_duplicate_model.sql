-- Esta migration conclui a reconciliação. Execute somente após validar o snapshot
-- dos consumos antigos e a tabela purchase_consumers criada na migration anterior.

do $$
declare
  legacy_table text;
  row_count bigint;
begin
  foreach legacy_table in array array[
    'consumo_participantes',
    'consumos',
    'evento_participantes',
    'eventos',
    'grupo_participantes',
    'grupos_consumo',
    'itens_comprados',
    'itens_levar',
    'pagamentos',
    'participantes',
    'usuarios'
  ] loop
    if to_regclass('public.' || legacy_table) is not null then
      execute format('select count(*) from public.%I', legacy_table) into row_count;
      if row_count > 0 then
        raise exception 'A tabela legada % ainda possui % registros.', legacy_table, row_count;
      end if;
    end if;
  end loop;
end;
$$;

do $$
begin
  if exists (
    select 1
    from public.purchases purchase
    where not exists (
      select 1 from public.purchase_consumers consumer where consumer.purchase_id = purchase.id
    )
  ) then
    raise exception 'Existem compras sem consumidores. A limpeza do modelo antigo foi cancelada.';
  end if;
end;
$$;

drop table if exists public.consumption_participants;
drop table if exists public.consumptions;

drop table if exists public.consumo_participantes;
drop table if exists public.grupo_participantes;
drop table if exists public.pagamentos;
drop table if exists public.itens_levar;
drop table if exists public.itens_comprados;
drop table if exists public.consumos;
drop table if exists public.grupos_consumo;
drop table if exists public.evento_participantes;
drop table if exists public.eventos;
drop table if exists public.participantes;
drop table if exists public.usuarios;

alter table public.event_financial_adjustments
  drop column if exists addition_percent,
  drop column if exists discount_percent;

insert into public.profiles (id, name, email)
select
  user_account.id,
  coalesce(nullif(user_account.raw_user_meta_data ->> 'name', ''), split_part(user_account.email, '@', 1), 'Organizador'),
  user_account.email
from auth.users user_account
on conflict (id) do update
set name = excluded.name,
    email = excluded.email;

alter table public.profiles alter column name set not null;
alter table public.profiles drop column if exists email;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1), 'Organizador')
  )
  on conflict (id) do update set name = excluded.name;
  return new;
end;
$$;

drop function if exists public.prevent_closed_consumption_participant_mutation();
