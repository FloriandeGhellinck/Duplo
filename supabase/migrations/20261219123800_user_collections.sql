-- Collection de chaque utilisateur (boîtes possédées + ajustements de pièces).
create table public.user_collections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_collections enable row level security;

create policy "own collection" on public.user_collections
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
