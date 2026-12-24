alter table public.profiles
  add column if not exists language text not null default 'fr'
  check (language in ('fr','nl','en'));
