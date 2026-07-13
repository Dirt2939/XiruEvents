-- Um item entregue pode reduzir a dívida do responsável, sem gerar saldo a receber.
alter table public.items_to_bring
  add column if not exists contribution_value numeric(12,2) not null default 0;

alter table public.items_to_bring
  drop constraint if exists items_to_bring_contribution_value_check;

alter table public.items_to_bring
  add constraint items_to_bring_contribution_value_check
  check (contribution_value >= 0);

comment on column public.items_to_bring.contribution_value is
  'Valor total da contribuição em item. Só reduz a dívida do responsável quando o item está entregue; nunca gera saldo a receber.';
