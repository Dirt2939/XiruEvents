-- Um valor de contribuição só faz sentido quando existe um responsável pelo item.
alter table public.items_to_bring
  drop constraint if exists items_to_bring_contribution_responsible_check;

alter table public.items_to_bring
  add constraint items_to_bring_contribution_responsible_check
  check (contribution_value = 0 or participant_id is not null);
