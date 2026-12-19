-- Profil utilisateur : identité et préférence de catalogue.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  age int check (age is null or (age >= 0 and age <= 120)),
  phone text,
  catalog_pref text not null default 'both'
    check (catalog_pref in ('duplo', 'lego', 'both')),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
