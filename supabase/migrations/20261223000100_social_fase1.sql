-- Social Frangômetro fase 1 — Supabase direto (sem Lovable).
-- Aplicar: supabase db push (com SUPABASE_ACCESS_TOKEN/DB password do dono)
-- ou colar no SQL Editor do projeto. Idempotente onde seguro.
-- Princípios: opt-in, privado por padrão, amizade mútua, sem dado de saúde.
-- frango_docs NUNCA é lido pelo social: feed lê só a cópia minimizada abaixo.

create extension if not exists citext;
create extension if not exists pgcrypto;

create table if not exists public.social_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username citext not null unique
    check (username::text ~ '^[a-z0-9]([a-z0-9._]*[a-z0-9])?$'
           and char_length(username::text) between 3 and 20
           and username::text not in ('admin','administrador','frangometro','rael','suporte','oficial','moderador','sistema','root','null','undefined')),
  display_name text not null default '' check (char_length(display_name) <= 60),
  bio text not null default '' check (char_length(bio) <= 120),
  avatar_path text,
  discoverable boolean not null default false,
  share_workouts boolean not null default false,
  paused boolean not null default false,
  opted_in_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.friendships (
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente','amigos')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  primary key (user_a, user_b),
  check (user_a < user_b),
  check (requested_by in (user_a, user_b))
);

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'texto' check (kind in ('treino','texto','foto')),
  text text not null default '' check (char_length(text) <= 280),
  media_path text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists social_posts_author_created_idx
  on public.social_posts (author_id, created_at desc) where deleted_at is null;

create table if not exists public.social_reactions (
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('frango','respeito','sofa-chorou')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.social_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 200),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists social_comments_post_idx
  on public.social_comments (post_id, created_at) where deleted_at is null;

create table if not exists public.social_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_kind text not null check (target_kind in ('perfil','post','comentario','pedido')),
  target_id uuid,
  target_user_id uuid references auth.users(id) on delete set null,
  category text not null check (char_length(category) <= 60),
  status text not null default 'aberta' check (status in ('aberta','revisada','acao_tomada')),
  created_at timestamptz not null default now()
);

-- Convite: guarda só o hash do código; resgate só via service role no servidor.
create table if not exists public.invite_codes (
  code_hash text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  max_uses int not null default 5 check (max_uses between 1 and 50),
  uses int not null default 0 check (uses >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Helpers (security definer + search_path fixo; execução só authenticated).
create or replace function public.social_are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships f
    where f.status = 'amigos'
      and f.user_a = least(a,b) and f.user_b = greatest(a,b));
$$;
create or replace function public.social_blocked_either(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks bl
    where (bl.blocker_id = a and bl.blocked_id = b)
       or (bl.blocker_id = b and bl.blocked_id = a));
$$;
create or replace function public.social_can_view(viewer uuid, owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select viewer is not null and (
    viewer = owner
    or (not public.social_blocked_either(viewer, owner)
        and public.social_are_friends(viewer, owner)
        and exists (select 1 from public.social_profiles p
                    where p.user_id = owner and not p.paused))
  );
$$;
-- Perfil existe e não pausado (sem expor a linha: perfil fechado é invisível ao RLS).
create or replace function public.social_profile_active(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.social_profiles p where p.user_id = u and not p.paused);
$$;
revoke all on function public.social_are_friends(uuid,uuid),
  public.social_blocked_either(uuid,uuid), public.social_can_view(uuid,uuid),
  public.social_profile_active(uuid)
  from public, anon;
grant execute on function public.social_are_friends(uuid,uuid),
  public.social_blocked_either(uuid,uuid), public.social_can_view(uuid,uuid),
  public.social_profile_active(uuid)
  to authenticated;

-- Rate limit no banco (fonte: RATE_LIMITS em social-rules.ts).
create or replace function public.social_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int; lim int;
begin
  if tg_table_name = 'social_posts' then
    lim := 6; select count(*) into n from public.social_posts
      where author_id = new.author_id and created_at > now() - interval '1 hour';
  elsif tg_table_name = 'social_comments' then
    lim := 30; select count(*) into n from public.social_comments
      where author_id = new.author_id and created_at > now() - interval '1 hour';
  elsif tg_table_name = 'friendships' then
    lim := 10; select count(*) into n from public.friendships
      where requested_by = new.requested_by and created_at > now() - interval '1 hour';
  elsif tg_table_name = 'social_reports' then
    lim := 10; select count(*) into n from public.social_reports
      where reporter_id = new.reporter_id and created_at > now() - interval '1 hour';
  else return new; end if;
  if n >= lim then raise exception 'rate_limit_exceeded' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function public.social_rate_limit() from public, anon, authenticated;
drop trigger if exists social_posts_rate on public.social_posts;
create trigger social_posts_rate before insert on public.social_posts
  for each row execute function public.social_rate_limit();
drop trigger if exists social_comments_rate on public.social_comments;
create trigger social_comments_rate before insert on public.social_comments
  for each row execute function public.social_rate_limit();
drop trigger if exists friendships_rate on public.friendships;
create trigger friendships_rate before insert on public.friendships
  for each row execute function public.social_rate_limit();
drop trigger if exists social_reports_rate on public.social_reports;
create trigger social_reports_rate before insert on public.social_reports
  for each row execute function public.social_rate_limit();

-- RLS: negar por padrão em tudo.
alter table public.social_profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_reactions enable row level security;
alter table public.social_comments enable row level security;
alter table public.social_reports enable row level security;
alter table public.invite_codes enable row level security;

revoke all on public.social_profiles, public.friendships, public.blocks,
  public.social_posts, public.social_reactions, public.social_comments,
  public.social_reports, public.invite_codes from anon;
grant select, insert, update, delete on public.social_profiles, public.friendships,
  public.blocks, public.social_posts, public.social_reactions, public.social_comments,
  public.invite_codes to authenticated;
grant select, insert on public.social_reports to authenticated;
grant all on public.social_profiles, public.friendships, public.blocks,
  public.social_posts, public.social_reactions, public.social_comments,
  public.social_reports, public.invite_codes to service_role;

drop policy if exists social_profiles_select on public.social_profiles;
create policy social_profiles_select on public.social_profiles for select to authenticated
  using (user_id = auth.uid()
      or public.social_can_view(auth.uid(), user_id)
      or (discoverable and not paused
          and not public.social_blocked_either(auth.uid(), user_id)));
drop policy if exists social_profiles_write on public.social_profiles;
create policy social_profiles_write on public.social_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships for select to authenticated
  using (auth.uid() in (user_a, user_b));
drop policy if exists friendships_insert on public.friendships;
create policy friendships_insert on public.friendships for insert to authenticated
  with check (requested_by = auth.uid() and status = 'pendente'
    and auth.uid() in (user_a, user_b)
    and not public.social_blocked_either(user_a, user_b)
    and public.social_profile_active(auth.uid())
    and public.social_profile_active(case when user_a = auth.uid() then user_b else user_a end));
-- Aceite só pelo lado que NÃO pediu; ninguém muda os participantes.
drop policy if exists friendships_accept on public.friendships;
create policy friendships_accept on public.friendships for update to authenticated
  using (auth.uid() in (user_a, user_b) and requested_by <> auth.uid() and status = 'pendente')
  with check (auth.uid() in (user_a, user_b) and requested_by <> auth.uid() and status = 'amigos');
drop policy if exists friendships_delete on public.friendships;
create policy friendships_delete on public.friendships for delete to authenticated
  using (auth.uid() in (user_a, user_b));

drop policy if exists blocks_own on public.blocks;
create policy blocks_own on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

drop policy if exists social_posts_select on public.social_posts;
create policy social_posts_select on public.social_posts for select to authenticated
  using (deleted_at is null and public.social_can_view(auth.uid(), author_id));
drop policy if exists social_posts_insert on public.social_posts;
create policy social_posts_insert on public.social_posts for insert to authenticated
  with check (author_id = auth.uid() and public.social_profile_active(auth.uid()));
drop policy if exists social_posts_write on public.social_posts;
create policy social_posts_write on public.social_posts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists social_posts_delete on public.social_posts;
create policy social_posts_delete on public.social_posts for delete to authenticated
  using (author_id = auth.uid());

drop policy if exists social_reactions_select on public.social_reactions;
create policy social_reactions_select on public.social_reactions for select to authenticated
  using (exists (select 1 from public.social_posts p
                 where p.id = post_id and p.deleted_at is null
                   and public.social_can_view(auth.uid(), p.author_id)));
drop policy if exists social_reactions_insert on public.social_reactions;
create policy social_reactions_insert on public.social_reactions for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.social_posts p
                where p.id = post_id and p.deleted_at is null
                  and public.social_can_view(auth.uid(), p.author_id)));
drop policy if exists social_reactions_delete on public.social_reactions;
create policy social_reactions_delete on public.social_reactions for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists social_comments_select on public.social_comments;
create policy social_comments_select on public.social_comments for select to authenticated
  using (deleted_at is null and exists (select 1 from public.social_posts p
                 where p.id = post_id and p.deleted_at is null
                   and public.social_can_view(auth.uid(), p.author_id)));
drop policy if exists social_comments_insert on public.social_comments;
create policy social_comments_insert on public.social_comments for insert to authenticated
  with check (author_id = auth.uid()
    and exists (select 1 from public.social_posts p
                where p.id = post_id and p.deleted_at is null
                  and public.social_can_view(auth.uid(), p.author_id)));
drop policy if exists social_comments_write on public.social_comments;
create policy social_comments_write on public.social_comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists social_comments_delete on public.social_comments;
create policy social_comments_delete on public.social_comments for delete to authenticated
  using (author_id = auth.uid());

-- Denúncia: insere e lê só as próprias (para esconder o denunciado do feed);
-- fila de moderação completa só via service role.
drop policy if exists social_reports_select_own on public.social_reports;
create policy social_reports_select_own on public.social_reports for select to authenticated
  using (reporter_id = auth.uid());
drop policy if exists social_reports_insert on public.social_reports;
create policy social_reports_insert on public.social_reports for insert to authenticated
  with check (reporter_id = auth.uid());

drop policy if exists invite_codes_own on public.invite_codes;
create policy invite_codes_own on public.invite_codes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Mídia social: bucket privado separado; caminho <user_id>/arquivo.
insert into storage.buckets (id, name, public)
values ('social-media', 'social-media', false)
on conflict (id) do update set public = false;

drop policy if exists social_media_select on storage.objects;
create policy social_media_select on storage.objects for select to authenticated
  using (bucket_id = 'social-media'
    and public.social_can_view(auth.uid(), (storage.foldername(name))[1]::uuid));
drop policy if exists social_media_insert on storage.objects;
create policy social_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'social-media'
    and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists social_media_write on storage.objects;
create policy social_media_write on storage.objects for update to authenticated
  using (bucket_id = 'social-media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'social-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists social_media_delete on storage.objects;
create policy social_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'social-media' and (storage.foldername(name))[1] = auth.uid()::text);
