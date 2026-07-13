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

  if new.status = 'closed' then
    if not exists (
      select 1
      from public.event_participants participant
      where participant.event_id = new.id
    ) then
      raise exception 'Adicione participantes antes de encerrar o evento.';
    end if;

    if not exists (
      select 1
      from public.purchases purchase
      where purchase.event_id = new.id
    ) then
      raise exception 'Registre ao menos uma compra antes de encerrar o evento.';
    end if;

    if new.division_method = 'by_consumption' and exists (
      select 1
      from public.purchases purchase
      where purchase.event_id = new.id
        and not exists (
          select 1
          from public.purchase_consumers consumer
          where consumer.purchase_id = purchase.id
        )
    ) then
      raise exception 'Todas as compras precisam ter participantes na divisão antes do fechamento.';
    end if;

    if new.closed_at is null then
      new.closed_at := now();
    end if;
  end if;

  return new;
end;
$$;
