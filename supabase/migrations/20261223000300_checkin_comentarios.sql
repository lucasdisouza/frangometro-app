-- Comentários e reações nos check-ins da Frangada.
-- Quem comenta/reage: quem divide o grupo do desafio com o dono do check-in
-- OU amigo mútuo do dono. Bloqueio (qualquer lado) esconde tudo; perfil
-- pausado do dono some para os outros. Moderação: autor apaga o próprio
-- comentário, dono do check-in apaga comentário no check-in dele e admin do
-- grupo apaga qualquer comentário do grupo. Denúncia entra na fila existente.
-- Sem dado de saúde: comentário é texto curto, reação é um dos 3 kinds do Rael.

create table if not exists public.challenge_checkin_comments (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.challenge_checkins(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 200),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists challenge_checkin_comments_idx
  on public.challenge_checkin_comments (checkin_id, created_at) where deleted_at is null;

create table if not exists public.challenge_checkin_reactions (
  checkin_id uuid not null references public.challenge_checkins(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('frango','respeito','sofa-chorou')),
  created_at timestamptz not null default now(),
  primary key (checkin_id, user_id)
);

-- Pode ver/comentar neste check-in? Grupo do desafio ou amizade com o dono.
create or replace function public.social_can_view_checkin(viewer uuid, p_checkin uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select viewer is not null and exists (
    select 1 from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id
    where k.id = p_checkin
      and (viewer = k.user_id
        or (not public.social_blocked_either(viewer, k.user_id)
            and exists (select 1 from public.social_profiles p
                        where p.user_id = k.user_id and not p.paused)
            and (public.social_is_group_member(c.group_id, viewer)
                 or public.social_are_friends(viewer, k.user_id)))));
$$;
revoke all on function public.social_can_view_checkin(uuid,uuid) from public, anon;
grant execute on function public.social_can_view_checkin(uuid,uuid) to authenticated;

-- Rate limit: 30 comentários de check-in por hora por pessoa.
create or replace function public.checkin_comment_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.challenge_checkin_comments
      where author_id = new.author_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limit_exceeded' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.checkin_comment_rate_limit() from public, anon, authenticated;
drop trigger if exists challenge_checkin_comments_rate on public.challenge_checkin_comments;
create trigger challenge_checkin_comments_rate before insert on public.challenge_checkin_comments
  for each row execute function public.checkin_comment_rate_limit();

-- Denúncia também cobre check-in e comentário de check-in.
alter table public.social_reports drop constraint if exists social_reports_target_kind_check;
alter table public.social_reports add constraint social_reports_target_kind_check
  check (target_kind in ('perfil','post','comentario','pedido','grupo','desafio',
                         'checkin','comentario-checkin'));

alter table public.challenge_checkin_comments enable row level security;
alter table public.challenge_checkin_reactions enable row level security;
revoke all on public.challenge_checkin_comments,
  public.challenge_checkin_reactions from anon;
grant select, insert, update, delete on public.challenge_checkin_comments,
  public.challenge_checkin_reactions to authenticated;
grant all on public.challenge_checkin_comments,
  public.challenge_checkin_reactions to service_role;

drop policy if exists checkin_comments_select on public.challenge_checkin_comments;
create policy checkin_comments_select on public.challenge_checkin_comments
  for select to authenticated
  using (deleted_at is null
    and public.social_can_view_checkin(auth.uid(), checkin_id)
    and not public.social_blocked_either(auth.uid(), author_id));
drop policy if exists checkin_comments_insert on public.challenge_checkin_comments;
create policy checkin_comments_insert on public.challenge_checkin_comments
  for insert to authenticated
  with check (author_id = auth.uid()
    and public.social_profile_active(auth.uid())
    and public.social_can_view_checkin(auth.uid(), checkin_id));
-- Moderação: autor, dono do check-in ou admin do grupo apagam (soft delete
-- via update de deleted_at, ou delete direto).
drop policy if exists checkin_comments_moderate on public.challenge_checkin_comments;
create policy checkin_comments_moderate on public.challenge_checkin_comments
  for update to authenticated
  using (author_id = auth.uid()
    or exists (select 1 from public.challenge_checkins k
               join public.challenges c on c.id = k.challenge_id
               where k.id = checkin_id
                 and (k.user_id = auth.uid()
                      or public.social_is_group_admin(c.group_id, auth.uid()))))
  with check (author_id = auth.uid()
    or exists (select 1 from public.challenge_checkins k
               join public.challenges c on c.id = k.challenge_id
               where k.id = checkin_id
                 and (k.user_id = auth.uid()
                      or public.social_is_group_admin(c.group_id, auth.uid()))));
drop policy if exists checkin_comments_delete on public.challenge_checkin_comments;
create policy checkin_comments_delete on public.challenge_checkin_comments
  for delete to authenticated
  using (author_id = auth.uid()
    or exists (select 1 from public.challenge_checkins k
               join public.challenges c on c.id = k.challenge_id
               where k.id = checkin_id
                 and (k.user_id = auth.uid()
                      or public.social_is_group_admin(c.group_id, auth.uid()))));

drop policy if exists checkin_reactions_select on public.challenge_checkin_reactions;
create policy checkin_reactions_select on public.challenge_checkin_reactions
  for select to authenticated
  using (public.social_can_view_checkin(auth.uid(), checkin_id)
    and not public.social_blocked_either(auth.uid(), user_id));
drop policy if exists checkin_reactions_insert on public.challenge_checkin_reactions;
create policy checkin_reactions_insert on public.challenge_checkin_reactions
  for insert to authenticated
  with check (user_id = auth.uid()
    and public.social_profile_active(auth.uid())
    and public.social_can_view_checkin(auth.uid(), checkin_id));
drop policy if exists checkin_reactions_update on public.challenge_checkin_reactions;
create policy checkin_reactions_update on public.challenge_checkin_reactions
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists checkin_reactions_delete on public.challenge_checkin_reactions;
create policy checkin_reactions_delete on public.challenge_checkin_reactions
  for delete to authenticated
  using (user_id = auth.uid());
