-- Foto de perfil social (Lucas, 23/12/2026: "pq não aparece a foto do
-- usuário? deveria aparecer"). A coluna avatar_path já existia desde a
-- fase 1, mas nada subia foto nem mostrava: a foto do Perfil ficava só no
-- aparelho. Agora, com perfil social ativo, a foto (recriada em canvas no
-- aparelho, 320px, sem EXIF/GPS) sobe pro bucket privado social-media em
-- <user_id>/avatar/<uuid>.jpg e aparece pra amigo, quem divide grupo,
-- quem tem pedido pendente com a pessoa e quem achou o @ exato com a
-- descoberta ligada. Bloqueio e pausa escondem, igual ao resto do social.
-- Sem perfil social, nada sobe: a foto continua só local (opt-in).

-- Caminho travado na própria pasta, formato fechado.
alter table public.social_profiles
  drop constraint if exists social_profiles_avatar_path_check;
alter table public.social_profiles
  add constraint social_profiles_avatar_path_check
  check (avatar_path is null
    or avatar_path ~ ('^' || user_id::text || '/avatar/[0-9a-f-]{36}\.jpg$'));

-- Leitura no storage: dono, amigo (social_can_view), foto de check-in de
-- quem divide grupo (regra anterior) e foto de perfil (pasta avatar/) pra
-- quem divide grupo, tem pedido pendente ou achou o @ com descoberta
-- ligada — sempre sem bloqueio e com o dono não pausado.
drop policy if exists social_media_select on storage.objects;
create policy social_media_select on storage.objects for select to authenticated
  using (bucket_id = 'social-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and not public.social_blocked_either(auth.uid(), (storage.foldername(name))[1]::uuid)
    and ((storage.foldername(name))[1] = auth.uid()::text
      or public.social_can_view(auth.uid(), (storage.foldername(name))[1]::uuid)
      or ((storage.foldername(name))[2] = 'checkins'
          and public.social_shares_group(auth.uid(), (storage.foldername(name))[1]::uuid))
      or ((storage.foldername(name))[2] = 'avatar'
          and public.social_profile_active((storage.foldername(name))[1]::uuid)
          and (public.social_shares_group(auth.uid(), (storage.foldername(name))[1]::uuid)
            or exists (select 1 from public.social_profiles p
                        where p.user_id = (storage.foldername(name))[1]::uuid
                          and p.discoverable)
            or exists (select 1 from public.friendships f
                        where f.status = 'pendente'
                          and f.user_a = least(auth.uid(), (storage.foldername(name))[1]::uuid)
                          and f.user_b = greatest(auth.uid(), (storage.foldername(name))[1]::uuid))))));

-- Trocar/remover a própria foto: a RPC valida dono e caminho e devolve o
-- caminho antigo pro servidor apagar o arquivo. Sem update direto solto.
create or replace function public.set_social_avatar(p_path text)
returns text language plpgsql security definer set search_path = public as $$
declare old_path text;
begin
  select avatar_path into old_path from public.social_profiles
    where user_id = auth.uid();
  if not found then raise exception 'profile_not_found' using errcode = 'P0001'; end if;
  if p_path is not null
     and p_path !~ ('^' || auth.uid()::text || '/avatar/[0-9a-f-]{36}\.jpg$') then
    raise exception 'avatar_path_invalid' using errcode = 'P0001';
  end if;
  update public.social_profiles
    set avatar_path = p_path, updated_at = now()
    where user_id = auth.uid();
  return old_path;
end $$;
revoke all on function public.set_social_avatar(text) from public, anon;
grant execute on function public.set_social_avatar(text) to authenticated;
-- Correção da migration de avatar: (1) upload em avatar/ precisa estar na
-- policy de insert, senão a foto nunca sobe; (2) a leitura volta a amarrar
-- foto de check-in à linha dona (oculta/órfã não é legível), mantendo a
-- leitura da foto de perfil pra amigo/grupo/pedido/buscável sem bloqueio.
drop policy if exists social_media_insert on storage.objects;
create policy social_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'social-media'
    and public.social_profile_active(auth.uid())
    and name ~ ('^' || auth.uid()::text || '/([0-9a-f-]{36}|checkins/[0-9a-f-]{36}|avatar/[0-9a-f-]{36})\.jpg$'));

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
                                 or public.social_is_group_admin(c.group_id, auth.uid())))
               or ((storage.foldername(name))[2] = 'avatar'
                   and exists (select 1 from public.social_profiles p
                               where p.user_id = (storage.foldername(name))[1]::uuid
                                 and p.avatar_path = name)
                   and (public.social_can_view(auth.uid(), (storage.foldername(name))[1]::uuid)
                        or public.social_shares_group(auth.uid(), (storage.foldername(name))[1]::uuid)
                        or exists (select 1 from public.social_profiles p
                                   where p.user_id = (storage.foldername(name))[1]::uuid
                                     and p.discoverable)
                        or exists (select 1 from public.friendships f
                                   where f.status = 'pendente'
                                     and f.user_a = least(auth.uid(), (storage.foldername(name))[1]::uuid)
                                     and f.user_b = greatest(auth.uid(), (storage.foldername(name))[1]::uuid))))))));
