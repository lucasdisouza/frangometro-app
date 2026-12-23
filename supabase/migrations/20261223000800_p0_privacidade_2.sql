-- P0 privacidade, segunda passada (23/12/2026): furos que a primeira
-- migration não cobria — foto amarrada à linha dona, janela de check-in,
-- duração/início de desafio, bloqueio apagando amizade, RPCs de foto sem
-- auto-moderação e helper órfão executável por anon.

-- Helper singular criado sem revoke numa migration antiga: ninguém usa
-- (as policies usam social_shares_group, plural). Some.
drop function if exists public.social_share_group(uuid, uuid);

-- Bloquear direto no banco também apaga a amizade do par (o servidor já
-- fazia; desbloquear não ressuscita amizade).
create or replace function public.block_clears_friendship()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.friendships
   where user_a = least(new.blocker_id, new.blocked_id)
     and user_b = greatest(new.blocker_id, new.blocked_id);
  if auth.uid() is not null then new.created_at := now(); end if;
  return new;
end $$;
revoke all on function public.block_clears_friendship() from public, anon, authenticated;
drop trigger if exists blocks_clear_friendship on public.blocks;
create trigger blocks_clear_friendship before insert on public.blocks
  for each row execute function public.block_clears_friendship();

-- @ sem .. / __ e nome de exibição no limite da UI (linhas antigas não
-- são revalidadas: NOT VALID só barra escrita nova).
alter table public.social_profiles
  drop constraint if exists social_profiles_username_clean_check;
alter table public.social_profiles
  add constraint social_profiles_username_clean_check
  check (username::text !~ '(\.\.|__)') not valid;
alter table public.social_profiles
  drop constraint if exists social_profiles_display_name_check;
alter table public.social_profiles
  add constraint social_profiles_display_name_check
  check (char_length(btrim(display_name)) between 1 and 40) not valid;

-- Post direto: kind só treino/texto, foto só da própria pasta e fora de
-- checkins/, media_path legado não entra.
create or replace function public.social_post_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if new.kind not in ('treino', 'texto') then
      raise exception 'post_kind_invalid' using errcode = 'P0001';
    end if;
    if new.media_path is not null then
      raise exception 'post_media_invalid' using errcode = 'P0001';
    end if;
    if new.photo_path is not null
       and (new.photo_path !~ ('^' || new.author_id::text || '/[0-9a-f-]{36}\.jpg$')) then
      raise exception 'post_photo_invalid' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.social_post_insert_guard() from public, anon, authenticated;
drop trigger if exists social_posts_insert_guard on public.social_posts;
create trigger social_posts_insert_guard before insert on public.social_posts
  for each row execute function public.social_post_insert_guard();

-- Desafio: duração só 7/21/30 dias e início não é passado (escrita nova).
alter table public.challenges
  drop constraint if exists challenges_duration_check;
alter table public.challenges
  add constraint challenges_duration_check
  check (ends_on - starts_on in (6, 20, 29)) not valid;

create or replace function public.challenge_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.created_at := now();
    if new.starts_on < current_date then
      raise exception 'challenge_start_past' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.challenge_insert_guard() from public, anon, authenticated;
drop trigger if exists challenges_insert_guard on public.challenges;
create trigger challenges_insert_guard before insert on public.challenges
  for each row execute function public.challenge_insert_guard();

-- Check-in: janela de data curta (fuso ±1 dia), sem backfill do desafio
-- inteiro; criado_em é do banco.
create or replace function public.checkin_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.created_at := now();
    if new.local_date < current_date - 1 or new.local_date > current_date + 1 then
      raise exception 'checkin_date_window' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.checkin_insert_guard() from public, anon, authenticated;
drop trigger if exists challenge_checkins_insert_guard on public.challenge_checkins;
create trigger challenge_checkins_insert_guard before insert on public.challenge_checkins
  for each row execute function public.checkin_insert_guard();

-- Check-in invalidado é registro de moderação: dono não apaga direto.
drop policy if exists challenge_checkins_delete on public.challenge_checkins;
create policy challenge_checkins_delete on public.challenge_checkins for delete to authenticated
  using (user_id = auth.uid() and invalidated_at is null);

-- Foto do check-in: trocar a foto NÃO limpa a ocultação por denúncia
-- (só remover limpa); ator precisa estar ativo.
create or replace function public.set_checkin_photo(p_checkin uuid, p_path text)
returns text language plpgsql security definer set search_path = public as $$
declare old_path text; k text;
begin
  if not public.social_profile_active(auth.uid()) then
    raise exception 'social_inactive' using errcode = 'P0001';
  end if;
  select photo_path, kind into old_path, k from public.challenge_checkins
    where id = p_checkin and user_id = auth.uid() and invalidated_at is null;
  if not found then raise exception 'checkin_not_found' using errcode = 'P0001'; end if;
  if k <> 'treino' then raise exception 'photo_only_workout' using errcode = 'P0001'; end if;
  if p_path is not null and p_path not like auth.uid()::text || '/checkins/%' then
    raise exception 'photo_path_invalid' using errcode = 'P0001';
  end if;
  update public.challenge_checkins
    set photo_path = p_path,
        photo_hidden_at = case when p_path is null then null else photo_hidden_at end,
        photo_hidden_reason = case when p_path is null then null else photo_hidden_reason end
    where id = p_checkin;
  return old_path;
end $$;
revoke all on function public.set_checkin_photo(uuid,text) from public, anon;
grant execute on function public.set_checkin_photo(uuid,text) to authenticated;

-- Denunciar foto: reporter ativo, sem bloqueio com o dono, dono ativo,
-- idempotente se já oculta.
create or replace function public.report_checkin_photo(p_checkin uuid, p_category text)
returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; gid uuid; hidden timestamptz;
begin
  select k.user_id, c.group_id, k.photo_hidden_at into owner, gid, hidden
    from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id
    where k.id = p_checkin and k.photo_path is not null;
  if owner is null or owner = auth.uid()
     or not public.social_profile_active(auth.uid())
     or not public.social_profile_active(owner)
     or public.social_blocked_either(auth.uid(), owner)
     or not public.social_is_group_member(gid, auth.uid()) then
    raise exception 'photo_not_reportable' using errcode = 'P0001';
  end if;
  if hidden is not null then return; end if;
  insert into public.social_reports (reporter_id, target_kind, target_id, target_user_id, category)
  values (auth.uid(), 'checkin_foto', p_checkin, owner, left(btrim(coalesce(p_category, 'foto')), 60));
  update public.challenge_checkins
    set photo_hidden_at = now(),
        photo_hidden_reason = left(btrim(coalesce(p_category, 'foto')), 60)
    where id = p_checkin and photo_hidden_at is null;
end $$;
revoke all on function public.report_checkin_photo(uuid,text) from public, anon;
grant execute on function public.report_checkin_photo(uuid,text) to authenticated;

-- Restaurar foto / invalidar check-in: admin ativo, sem auto-moderação
-- do próprio conteúdo e sem bloqueio com o dono.
create or replace function public.restore_checkin_photo(p_checkin uuid)
returns void language plpgsql security definer set search_path = public as $$
declare gid uuid; owner uuid;
begin
  select c.group_id, k.user_id into gid, owner from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id where k.id = p_checkin;
  if gid is null or owner = auth.uid()
     or not public.social_profile_active(auth.uid())
     or public.social_blocked_either(auth.uid(), owner)
     or not public.social_is_group_admin(gid, auth.uid()) then
    raise exception 'not_group_admin' using errcode = 'P0001';
  end if;
  update public.challenge_checkins
    set photo_hidden_at = null, photo_hidden_reason = null
    where id = p_checkin;
end $$;
revoke all on function public.restore_checkin_photo(uuid) from public, anon;
grant execute on function public.restore_checkin_photo(uuid) to authenticated;

create or replace function public.invalidate_challenge_checkin(p_checkin uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare gid uuid; owner uuid;
begin
  select c.group_id, k.user_id into gid, owner from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id where k.id = p_checkin;
  if gid is null or owner = auth.uid()
     or not public.social_profile_active(auth.uid())
     or public.social_blocked_either(auth.uid(), owner)
     or not public.social_is_group_admin(gid, auth.uid()) then
    raise exception 'not_group_admin' using errcode = 'P0001';
  end if;
  update public.challenge_checkins
    set invalidated_at = now(), invalidated_by = auth.uid(),
        invalidated_reason = left(btrim(coalesce(p_reason, '')), 120)
    where id = p_checkin and invalidated_at is null;
end $$;
revoke all on function public.invalidate_challenge_checkin(uuid,text) from public, anon;
grant execute on function public.invalidate_challenge_checkin(uuid,text) to authenticated;

-- Storage amarrado à linha dona: foto só é legível se existe post vivo de
-- amigo com esse caminho, ou check-in com foto não oculta de quem divide
-- grupo, ou admin do grupo revisando foto oculta. Órfão não é legível.
drop policy if exists social_media_select on storage.objects;
create policy social_media_select on storage.objects for select to authenticated
  using (bucket_id = 'social-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and ((storage.foldername(name))[1] = auth.uid()::text
      or (public.social_profile_active(auth.uid())
          and public.social_profile_active((storage.foldername(name))[1]::uuid)
          and not public.social_blocked_either(auth.uid(), (storage.foldername(name))[1]::uuid)
          and (exists (select 1 from public.social_posts p
                       where p.photo_path = name and p.deleted_at is null
                         and public.social_can_view(auth.uid(), p.author_id))
               or exists (select 1 from public.challenge_checkins k
                          join public.challenges c on c.id = k.challenge_id
                          where k.photo_path = name
                            and public.social_is_group_member(c.group_id, auth.uid())
                            and (k.photo_hidden_at is null
                                 or public.social_is_group_admin(c.group_id, auth.uid())))))));

-- Upload só com social ativo e nome no padrão; sem renomear/sobrescrever.
drop policy if exists social_media_insert on storage.objects;
create policy social_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'social-media'
    and public.social_profile_active(auth.uid())
    and name ~ ('^' || auth.uid()::text || '/([0-9a-f-]{36}|checkins/[0-9a-f-]{36})\.jpg$'));
drop policy if exists social_media_write on storage.objects;
