alter table public.events
add column if not exists expected_participants integer not null default 0
check (expected_participants >= 0);
