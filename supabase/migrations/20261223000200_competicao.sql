-- Competição Frangômetro (fase 2 do social) — grupos privados por convite,
-- desafios de constância/cooperativo/equipes, ranking por % da meta pessoal.
-- Depende da migration 20261223000100_social_fase1. Sem dado de saúde:
-- check-in é só data + tipo (treino/descanso) + origem; nunca carga, peso,
-- calorias, duração ou localização. frango_docs nunca é lido aqui.

create table if not exists public.social_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 160),
  created_at timestamptz not null default now()
);

create table if not exists public.social_group_members (
  group_id uuid not null references public.social_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'membro' check (role in ('admin','membro')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists social_group_members_user_idx
  on public.social_group_members (user_id);

-- Convite de grupo: só hash, igual ao convite de amizade; resgate no servidor.
create table if not exists public.social_group_invites (
  code_hash text primary key,
  group_id uuid not null references public.social_groups(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  max_uses int not null default 20 check (max_uses between 1 and 100),
  uses int not null default 0 check (uses >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.social_groups(id) on delete cascade,
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  mode text not null check (mode in ('constancia','cooperativo','equipes')),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on and ends_on - starts_on <= 89),
  cooperative_target_percent int not null default 80
    check (cooperative_target_percent between 10 and 100),
  created_at timestamptz not null default now()
);
create index if not exists challenges_group_idx
  on public.challenges (group_id, starts_on desc);

create table if not exists public.challenge_participants (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  weekly_goal int not null check (weekly_goal between 1 and 7),
  team_name text check (team_name is null or char_length(team_name) between 1 and 30),
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create table if not exists public.challenge_checkins (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  kind text not null check (kind in ('treino','descanso')),
  source text not null default 'manual' check (source in ('app','manual','hevy','strava')),
  invalidated_at timestamptz,
  invalidated_by uuid references auth.users(id) on delete set null,
  invalidated_reason text check (invalidated_reason is null or char_length(invalidated_reason) <= 120),
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id, local_date)
);
create index if not exists challenge_checkins_challenge_idx
  on public.challenge_checkins (challenge_id, local_date desc);

-- Helpers (security definer + search_path fixo; execução só authenticated).
create or replace function public.social_is_group_member(g uuid, u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.social_group_members m
    where m.group_id = g and m.user_id = u);
$$;
create or replace function public.social_is_group_admin(g uuid, u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.social_group_members m
    where m.group_id = g and m.user_id = u and m.role = 'admin');
$$;
create or replace function public.social_shares_group(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.social_group_members ma
    join public.social_group_members mb on mb.group_id = ma.group_id
    where ma.user_id = a and mb.user_id = b);
$$;
revoke all on function public.social_is_group_member(uuid,uuid),
  public.social_is_group_admin(uuid,uuid), public.social_shares_group(uuid,uuid)
  from public, anon;
grant execute on function public.social_is_group_member(uuid,uuid),
  public.social_is_group_admin(uuid,uuid), public.social_shares_group(uuid,uuid)
  to authenticated;

-- Criar grupo já entra como admin (insert direto em members é negado: grupo
-- privado só se entra por convite resgatado no servidor ou criando o seu).
create or replace function public.create_social_group(p_name text, p_description text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if auth.uid() is null or not public.social_profile_active(auth.uid()) then
    raise exception 'social_inactive' using errcode = 'P0001';
  end if;
  if (select count(*) from public.social_groups
      where owner_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limit_exceeded' using errcode = 'P0001';
  end if;
  insert into public.social_groups (owner_id, name, description)
  values (auth.uid(), left(btrim(p_name), 60), left(coalesce(p_description, ''), 160))
  returning id into gid;
  insert into public.social_group_members (group_id, user_id, role)
  values (gid, auth.uid(), 'admin');
  return gid;
end $$;
revoke all on function public.create_social_group(text,text) from public, anon;
grant execute on function public.create_social_group(text,text) to authenticated;

-- Admin invalida check-in suspeito com motivo registrado (não apaga: auditoria).
create or replace function public.invalidate_challenge_checkin(p_checkin uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select c.group_id into gid from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id where k.id = p_checkin;
  if gid is null or not public.social_is_group_admin(gid, auth.uid()) then
    raise exception 'not_group_admin' using errcode = 'P0001';
  end if;
  update public.challenge_checkins
    set invalidated_at = now(), invalidated_by = auth.uid(),
        invalidated_reason = left(btrim(coalesce(p_reason, '')), 120)
    where id = p_checkin and invalidated_at is null;
end $$;
revoke all on function public.invalidate_challenge_checkin(uuid,text) from public, anon;
grant execute on function public.invalidate_challenge_checkin(uuid,text) to authenticated;

-- Desafio que já começou não muda regra no meio do jogo.
create or replace function public.challenge_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.starts_on <= current_date and (
       new.starts_on <> old.starts_on or new.ends_on <> old.ends_on
       or new.mode <> old.mode or new.group_id <> old.group_id
       or new.cooperative_target_percent <> old.cooperative_target_percent) then
    raise exception 'challenge_locked' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.challenge_guard() from public, anon, authenticated;
drop trigger if exists challenges_guard on public.challenges;
create trigger challenges_guard before update on public.challenges
  for each row execute function public.challenge_guard();

-- Rate limit de criação de desafio (check-in já é 1/dia por unique).
create or replace function public.competition_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.challenges
      where creator_id = new.creator_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limit_exceeded' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.competition_rate_limit() from public, anon, authenticated;
drop trigger if exists challenges_rate on public.challenges;
create trigger challenges_rate before insert on public.challenges
  for each row execute function public.competition_rate_limit();

-- Denúncia também cobre grupo e desafio.
alter table public.social_reports drop constraint if exists social_reports_target_kind_check;
alter table public.social_reports add constraint social_reports_target_kind_check
  check (target_kind in ('perfil','post','comentario','pedido','grupo','desafio'));

-- RLS: negar por padrão em tudo.
alter table public.social_groups enable row level security;
alter table public.social_group_members enable row level security;
alter table public.social_group_invites enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_participants enable row level security;
alter table public.challenge_checkins enable row level security;

revoke all on public.social_groups, public.social_group_members,
  public.social_group_invites, public.challenges,
  public.challenge_participants, public.challenge_checkins from anon;
grant select, insert, update, delete on public.social_groups,
  public.social_group_members, public.social_group_invites, public.challenges,
  public.challenge_participants, public.challenge_checkins to authenticated;
grant all on public.social_groups, public.social_group_members,
  public.social_group_invites, public.challenges,
  public.challenge_participants, public.challenge_checkins to service_role;

-- Perfil de quem divide grupo comigo aparece (consentiu ao entrar no grupo),
-- mesmo sem amizade e sem descoberta ligada. Bloqueio continua escondendo.
drop policy if exists social_profiles_select on public.social_profiles;
create policy social_profiles_select on public.social_profiles for select to authenticated
  using (user_id = auth.uid()
      or public.social_can_view(auth.uid(), user_id)
      or (discoverable and not paused
          and not public.social_blocked_either(auth.uid(), user_id))
      or (public.social_shares_group(auth.uid(), user_id)
          and not public.social_blocked_either(auth.uid(), user_id)));

drop policy if exists social_groups_select on public.social_groups;
create policy social_groups_select on public.social_groups for select to authenticated
  using (public.social_is_group_member(id, auth.uid()));
drop policy if exists social_groups_update on public.social_groups;
create policy social_groups_update on public.social_groups for update to authenticated
  using (public.social_is_group_admin(id, auth.uid()))
  with check (public.social_is_group_admin(id, auth.uid()));
drop policy if exists social_groups_delete on public.social_groups;
create policy social_groups_delete on public.social_groups for delete to authenticated
  using (owner_id = auth.uid());
-- Sem policy de insert: criar é pela RPC create_social_group.

drop policy if exists social_group_members_select on public.social_group_members;
create policy social_group_members_select on public.social_group_members for select to authenticated
  using (public.social_is_group_member(group_id, auth.uid()));
drop policy if exists social_group_members_update on public.social_group_members;
create policy social_group_members_update on public.social_group_members for update to authenticated
  using (exists (select 1 from public.social_groups g
                 where g.id = group_id and g.owner_id = auth.uid()))
  with check (exists (select 1 from public.social_groups g
                 where g.id = group_id and g.owner_id = auth.uid()));
drop policy if exists social_group_members_delete on public.social_group_members;
create policy social_group_members_delete on public.social_group_members for delete to authenticated
  using (
    (user_id = auth.uid() and not exists (select 1 from public.social_groups g
        where g.id = group_id and g.owner_id = auth.uid()))
    or (public.social_is_group_admin(group_id, auth.uid())
        and not exists (select 1 from public.social_groups g
        where g.id = group_id and g.owner_id = user_id)));
-- Sem policy de insert: entrar é por convite resgatado no servidor (service role).

drop policy if exists social_group_invites_admin on public.social_group_invites;
create policy social_group_invites_admin on public.social_group_invites for all to authenticated
  using (public.social_is_group_admin(group_id, auth.uid()))
  with check (owner_id = auth.uid() and public.social_is_group_admin(group_id, auth.uid()));

drop policy if exists challenges_select on public.challenges;
create policy challenges_select on public.challenges for select to authenticated
  using (public.social_is_group_member(group_id, auth.uid()));
drop policy if exists challenges_insert on public.challenges;
create policy challenges_insert on public.challenges for insert to authenticated
  with check (creator_id = auth.uid()
    and public.social_is_group_admin(group_id, auth.uid())
    and public.social_profile_active(auth.uid()));
drop policy if exists challenges_update on public.challenges;
create policy challenges_update on public.challenges for update to authenticated
  using (public.social_is_group_admin(group_id, auth.uid()))
  with check (public.social_is_group_admin(group_id, auth.uid()));
drop policy if exists challenges_delete on public.challenges;
create policy challenges_delete on public.challenges for delete to authenticated
  using (public.social_is_group_admin(group_id, auth.uid()) and starts_on > current_date);

drop policy if exists challenge_participants_select on public.challenge_participants;
create policy challenge_participants_select on public.challenge_participants for select to authenticated
  using (exists (select 1 from public.challenges c where c.id = challenge_id
                 and public.social_is_group_member(c.group_id, auth.uid())));
drop policy if exists challenge_participants_insert on public.challenge_participants;
create policy challenge_participants_insert on public.challenge_participants for insert to authenticated
  with check (user_id = auth.uid() and public.social_profile_active(auth.uid())
    and exists (select 1 from public.challenges c where c.id = challenge_id
      and public.social_is_group_member(c.group_id, auth.uid())
      and c.ends_on >= current_date
      and (c.mode <> 'equipes' or team_name is not null)));
-- Meta/equipe travam quando o desafio começa (não dá pra baixar a meta no meio).
drop policy if exists challenge_participants_update on public.challenge_participants;
create policy challenge_participants_update on public.challenge_participants for update to authenticated
  using (user_id = auth.uid() and exists (select 1 from public.challenges c
         where c.id = challenge_id and c.starts_on > current_date))
  with check (user_id = auth.uid());
drop policy if exists challenge_participants_delete on public.challenge_participants;
create policy challenge_participants_delete on public.challenge_participants for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists challenge_checkins_select on public.challenge_checkins;
create policy challenge_checkins_select on public.challenge_checkins for select to authenticated
  using (exists (select 1 from public.challenges c where c.id = challenge_id
                 and public.social_is_group_member(c.group_id, auth.uid())));
drop policy if exists challenge_checkins_insert on public.challenge_checkins;
create policy challenge_checkins_insert on public.challenge_checkins for insert to authenticated
  with check (user_id = auth.uid() and invalidated_at is null
    and public.social_profile_active(auth.uid())
    and local_date <= current_date + 1
    and exists (select 1 from public.challenges c
      join public.challenge_participants p on p.challenge_id = c.id and p.user_id = auth.uid()
      where c.id = challenge_id
        and local_date between c.starts_on and c.ends_on));
drop policy if exists challenge_checkins_delete on public.challenge_checkins;
create policy challenge_checkins_delete on public.challenge_checkins for delete to authenticated
  using (user_id = auth.uid());
-- Sem update direto: invalidar é pela RPC do admin, com motivo.
