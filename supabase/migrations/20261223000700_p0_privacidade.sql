-- P0 privacidade social/competição (23/12/2026).
-- Fecha furos que o PostgREST direto permitia apesar do servidor validar:
-- trocar @, editar post/comentário, ressuscitar apagado, trocar participante
-- de amizade, esticar convite, trocar owner de grupo e ver check-in/foto de
-- quem bloqueou ou pausou. RLS continua negar-por-padrão; guards são trigger
-- porque policy não compara OLD x NEW.

-- ---------- Guards de imutabilidade (só para usuário autenticado; service
-- role do servidor e RPCs security definer seguem operando) ----------

create or replace function public.social_profile_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_at := now(); new.opted_in_at := now(); new.updated_at := now();
    end if;
    return new;
  end if;
  if auth.uid() is not null then
    if new.user_id <> old.user_id or new.username <> old.username
       or new.created_at <> old.created_at or new.opted_in_at <> old.opted_in_at then
      raise exception 'profile_immutable' using errcode = 'P0001';
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;

create or replace function public.social_soft_delete_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_at := now(); new.deleted_at := null;
    end if;
    return new;
  end if;
  if auth.uid() is not null then
    -- Update direto só pode apagar (deleted_at null -> agora). Texto, autor,
    -- alvo e data não mudam; apagado não ressuscita.
    if old.deleted_at is not null or new.deleted_at is null then
      raise exception 'immutable' using errcode = 'P0001';
    end if;
    new.deleted_at := now();
    if tg_table_name = 'social_posts' then
      if new.id <> old.id or new.author_id <> old.author_id
         or new.kind <> old.kind or new.text <> old.text
         or new.created_at <> old.created_at
         or new.photo_path is distinct from old.photo_path
         or new.media_path is distinct from old.media_path then
        raise exception 'immutable' using errcode = 'P0001';
      end if;
    elsif tg_table_name = 'social_comments' then
      if new.id <> old.id or new.post_id <> old.post_id
         or new.author_id <> old.author_id or new.text <> old.text
         or new.created_at <> old.created_at then
        raise exception 'immutable' using errcode = 'P0001';
      end if;
    else -- challenge_checkin_comments
      if new.id <> old.id or new.checkin_id <> old.checkin_id
         or new.author_id <> old.author_id or new.text <> old.text
         or new.created_at <> old.created_at then
        raise exception 'immutable' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.friendship_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_at := now();
      if new.expires_at > now() + interval '31 days' then
        new.expires_at := now() + interval '30 days';
      end if;
    end if;
    return new;
  end if;
  if auth.uid() is not null then
    if new.user_a <> old.user_a or new.user_b <> old.user_b
       or new.requested_by <> old.requested_by
       or new.created_at <> old.created_at or new.expires_at <> old.expires_at
       or old.status <> 'pendente' or new.status <> 'amigos' then
      raise exception 'immutable' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create or replace function public.invite_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare max_allowed int;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    -- Convite não se estica nem se des-revoga pelo cliente; revogar é apagar.
    raise exception 'invite_immutable' using errcode = 'P0001';
  end if;
  max_allowed := case when tg_table_name = 'invite_codes' then 5 else 20 end;
  new.created_at := now();
  new.uses := 0;
  new.revoked_at := null;
  if new.max_uses > max_allowed then new.max_uses := max_allowed; end if;
  if new.expires_at > now() + interval '8 days' then
    new.expires_at := now() + interval '7 days';
  end if;
  return new;
end $$;

create or replace function public.group_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_at := now(); end if;
    return new;
  end if;
  if auth.uid() is not null
     and (new.id <> old.id or new.owner_id <> old.owner_id
          or new.created_at <> old.created_at) then
    raise exception 'immutable' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.group_member_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.joined_at := now(); end if;
    return new;
  end if;
  if auth.uid() is not null
     and (new.group_id <> old.group_id or new.user_id <> old.user_id
          or new.joined_at <> old.joined_at) then
    raise exception 'immutable' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.participant_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.joined_at := now(); end if;
    return new;
  end if;
  if auth.uid() is not null
     and (new.challenge_id <> old.challenge_id or new.user_id <> old.user_id
          or new.joined_at <> old.joined_at) then
    raise exception 'immutable' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.reaction_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_at := now(); end if;
    return new;
  end if;
  if auth.uid() is not null then
    if tg_table_name = 'social_reactions' then
      if new.post_id <> old.post_id or new.user_id <> old.user_id
         or new.created_at <> old.created_at then
        raise exception 'immutable' using errcode = 'P0001';
      end if;
    else
      if new.checkin_id <> old.checkin_id or new.user_id <> old.user_id
         or new.created_at <> old.created_at then
        raise exception 'immutable' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.report_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.created_at := now(); new.status := 'aberta';
  end if;
  return new;
end $$;

-- Desafio: criador/id imutáveis sempre; regra travada depois de começar
-- (inclui título).
create or replace function public.challenge_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null
     and (new.id <> old.id or new.creator_id <> old.creator_id
          or new.created_at <> old.created_at) then
    raise exception 'immutable' using errcode = 'P0001';
  end if;
  if old.starts_on <= current_date and (
       new.starts_on <> old.starts_on or new.ends_on <> old.ends_on
       or new.mode <> old.mode or new.group_id <> old.group_id
       or new.title <> old.title
       or new.cooperative_target_percent <> old.cooperative_target_percent) then
    raise exception 'challenge_locked' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function public.social_profile_guard(), public.social_soft_delete_guard(),
  public.friendship_guard(), public.invite_guard(), public.group_guard(),
  public.group_member_guard(), public.participant_guard(), public.reaction_guard(),
  public.report_guard()
  from public, anon, authenticated;

drop trigger if exists social_profiles_guard on public.social_profiles;
create trigger social_profiles_guard before insert or update on public.social_profiles
  for each row execute function public.social_profile_guard();
drop trigger if exists social_posts_guard on public.social_posts;
create trigger social_posts_guard before insert or update on public.social_posts
  for each row execute function public.social_soft_delete_guard();
drop trigger if exists social_comments_guard on public.social_comments;
create trigger social_comments_guard before insert or update on public.social_comments
  for each row execute function public.social_soft_delete_guard();
drop trigger if exists checkin_comments_guard on public.challenge_checkin_comments;
create trigger checkin_comments_guard before insert or update on public.challenge_checkin_comments
  for each row execute function public.social_soft_delete_guard();
drop trigger if exists friendships_guard on public.friendships;
create trigger friendships_guard before insert or update on public.friendships
  for each row execute function public.friendship_guard();
drop trigger if exists invite_codes_guard on public.invite_codes;
create trigger invite_codes_guard before insert or update on public.invite_codes
  for each row execute function public.invite_guard();
drop trigger if exists group_invites_guard on public.social_group_invites;
create trigger group_invites_guard before insert or update on public.social_group_invites
  for each row execute function public.invite_guard();
drop trigger if exists social_groups_guard on public.social_groups;
create trigger social_groups_guard before insert or update on public.social_groups
  for each row execute function public.group_guard();
drop trigger if exists group_members_guard on public.social_group_members;
create trigger group_members_guard before insert or update on public.social_group_members
  for each row execute function public.group_member_guard();
drop trigger if exists participants_guard on public.challenge_participants;
create trigger participants_guard before insert or update on public.challenge_participants
  for each row execute function public.participant_guard();
drop trigger if exists social_reactions_guard on public.social_reactions;
create trigger social_reactions_guard before insert or update on public.social_reactions
  for each row execute function public.reaction_guard();
drop trigger if exists checkin_reactions_guard on public.challenge_checkin_reactions;
create trigger checkin_reactions_guard before insert or update on public.challenge_checkin_reactions
  for each row execute function public.reaction_guard();
drop trigger if exists social_reports_guard on public.social_reports;
create trigger social_reports_guard before insert on public.social_reports
  for each row execute function public.report_guard();

-- ---------- Pausa/bloqueio valem na competição inteira ----------

-- Perfil pausado some também para quem divide grupo.
drop policy if exists social_profiles_select on public.social_profiles;
create policy social_profiles_select on public.social_profiles for select to authenticated
  using (user_id = auth.uid()
      or public.social_can_view(auth.uid(), user_id)
      or (discoverable and not paused
          and not public.social_blocked_either(auth.uid(), user_id))
      or (public.social_shares_group(auth.uid(), user_id)
          and not paused
          and not public.social_blocked_either(auth.uid(), user_id)));

-- Check-in: só dono, ou membro do grupo sem bloqueio e com dono não pausado.
drop policy if exists challenge_checkins_select on public.challenge_checkins;
create policy challenge_checkins_select on public.challenge_checkins for select to authenticated
  using (user_id = auth.uid()
      or (not public.social_blocked_either(auth.uid(), user_id)
          and public.social_profile_active(user_id)
          and exists (select 1 from public.challenges c where c.id = challenge_id
                      and public.social_is_group_member(c.group_id, auth.uid()))));

-- Participante (meta/equipe): mesma regra.
drop policy if exists challenge_participants_select on public.challenge_participants;
create policy challenge_participants_select on public.challenge_participants for select to authenticated
  using (user_id = auth.uid()
      or (not public.social_blocked_either(auth.uid(), user_id)
          and public.social_profile_active(user_id)
          and exists (select 1 from public.challenges c where c.id = challenge_id
                      and public.social_is_group_member(c.group_id, auth.uid()))));

-- Membro do grupo: linha própria sempre; dos outros, sem bloqueio/pausa.
drop policy if exists social_group_members_select on public.social_group_members;
create policy social_group_members_select on public.social_group_members for select to authenticated
  using (user_id = auth.uid()
      or (public.social_is_group_member(group_id, auth.uid())
          and not public.social_blocked_either(auth.uid(), user_id)
          and public.social_profile_active(user_id)));

-- Comentário/reação: autor bloqueado ou pausado some junto.
drop policy if exists social_comments_select on public.social_comments;
create policy social_comments_select on public.social_comments for select to authenticated
  using (deleted_at is null
    and (author_id = auth.uid()
      or (not public.social_blocked_either(auth.uid(), author_id)
          and public.social_profile_active(author_id)))
    and exists (select 1 from public.social_posts p
                where p.id = post_id and p.deleted_at is null
                  and public.social_can_view(auth.uid(), p.author_id)));

drop policy if exists social_reactions_select on public.social_reactions;
create policy social_reactions_select on public.social_reactions for select to authenticated
  using ((user_id = auth.uid()
      or (not public.social_blocked_either(auth.uid(), user_id)
          and public.social_profile_active(user_id)))
    and exists (select 1 from public.social_posts p
                where p.id = post_id and p.deleted_at is null
                  and public.social_can_view(auth.uid(), p.author_id)));

drop policy if exists checkin_comments_select on public.challenge_checkin_comments;
create policy checkin_comments_select on public.challenge_checkin_comments
  for select to authenticated
  using (deleted_at is null
    and public.social_can_view_checkin(auth.uid(), checkin_id)
    and (author_id = auth.uid()
      or (not public.social_blocked_either(auth.uid(), author_id)
          and public.social_profile_active(author_id))));

drop policy if exists checkin_reactions_select on public.challenge_checkin_reactions;
create policy checkin_reactions_select on public.challenge_checkin_reactions
  for select to authenticated
  using (public.social_can_view_checkin(auth.uid(), checkin_id)
    and (user_id = auth.uid()
      or (not public.social_blocked_either(auth.uid(), user_id)
          and public.social_profile_active(user_id))));

-- Foto: dono pausado some para grupo/amigo; bloqueio já escondia.
drop policy if exists social_media_select on storage.objects;
create policy social_media_select on storage.objects for select to authenticated
  using (bucket_id = 'social-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and not public.social_blocked_either(auth.uid(), (storage.foldername(name))[1]::uuid)
    and ((storage.foldername(name))[1] = auth.uid()::text
      or (public.social_profile_active((storage.foldername(name))[1]::uuid)
          and (public.social_can_view(auth.uid(), (storage.foldername(name))[1]::uuid)
            or ((storage.foldername(name))[2] = 'checkins'
                and public.social_shares_group(auth.uid(), (storage.foldername(name))[1]::uuid))))));
