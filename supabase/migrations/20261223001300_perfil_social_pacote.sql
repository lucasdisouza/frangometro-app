-- Pacote perfil social (23/12/2026): status do dia manual, privacidade
-- granular (quem vê status/conquistas) e link/QR revogável do perfil.
-- Tudo em tabelas próprias com RLS só do dono: status e visibilidade NÃO
-- ficam em social_profiles (legível por relação), então nem PostgREST
-- direto contorna a escolha de privacidade. O servidor lê via service
-- role só depois da trava de perfil + visibilidade. Hash do link nunca
-- sai do banco; resgate é service role, igual convite de grupo.

create table if not exists public.social_profile_extras (
  user_id uuid primary key references public.social_profiles(user_id) on delete cascade,
  status_kind text check (status_kind in ('treinei', 'descanso', 'mais-tarde')),
  status_date date,
  status_visibility text not null default 'amigos'
    check (status_visibility in ('amigos', 'granja', 'ninguem')),
  achievements_visibility text not null default 'granja'
    check (achievements_visibility in ('amigos', 'granja', 'ninguem')),
  updated_at timestamptz not null default now(),
  constraint social_profile_extras_status_pair
    check ((status_kind is null) = (status_date is null))
);

alter table public.social_profile_extras enable row level security;

drop policy if exists social_profile_extras_own on public.social_profile_extras;
create policy social_profile_extras_own on public.social_profile_extras
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.social_profile_extras from anon, public;
grant select, insert, update, delete on public.social_profile_extras to authenticated;

create table if not exists public.social_profile_links (
  owner_id uuid primary key references public.social_profiles(user_id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

alter table public.social_profile_links enable row level security;

-- Dono gera/revoga o próprio link; ninguém lê hash de outro (resgate é
-- service role no servidor, com trava de bloqueio/pausa).
drop policy if exists social_profile_links_own on public.social_profile_links;
create policy social_profile_links_own on public.social_profile_links
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

revoke all on public.social_profile_links from anon, public;
grant select, insert, update, delete on public.social_profile_links to authenticated;
