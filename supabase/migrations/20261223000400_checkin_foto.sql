-- Foto de prova opcional no check-in de treino (Frangada).
-- Privacidade: bucket privado social-media, caminho <user_id>/checkins/<uuid>.jpg;
-- o app recria a imagem no aparelho (canvas) antes de subir, então EXIF/GPS e
-- outros metadados não viajam. Só quem divide o grupo do desafio vê (URL
-- assinada curta gerada no servidor); bloqueio esconde. Foto denunciada some
-- na hora (photo_hidden_at) até o admin do grupo revisar/restaurar.
-- Bônus de +2 pts é calculado nas regras puras (competition-rules), com teto
-- da meta pessoal: foto em treino além da meta não soma.

alter table public.challenge_checkins
  add column if not exists photo_path text
    check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/checkins/[0-9a-f-]{36}\.jpg$'),
  add column if not exists photo_hidden_at timestamptz,
  add column if not exists photo_hidden_reason text
    check (photo_hidden_reason is null or char_length(photo_hidden_reason) <= 60);

-- Foto só em check-in de treino (descanso não precisa de prova).
alter table public.challenge_checkins
  drop constraint if exists challenge_checkins_photo_kind_check;
alter table public.challenge_checkins
  add constraint challenge_checkins_photo_kind_check
  check (photo_path is null or kind = 'treino');

-- Denúncia também cobre foto de check-in.
alter table public.social_reports drop constraint if exists social_reports_target_kind_check;
alter table public.social_reports add constraint social_reports_target_kind_check
  check (target_kind in ('perfil','post','comentario','pedido','grupo','desafio','checkin_foto'));

-- Bucket: teto de tamanho e só JPEG (o app sempre sobe JPEG recriado).
update storage.buckets
  set public = false, file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg']
  where id = 'social-media';

-- Leitura da foto: dono, amigo (regra antiga) ou quem divide grupo com o dono
-- — mas só na pasta checkins/. Bloqueio esconde em todos os casos.
drop policy if exists social_media_select on storage.objects;
create policy social_media_select on storage.objects for select to authenticated
  using (bucket_id = 'social-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and not public.social_blocked_either(auth.uid(), (storage.foldername(name))[1]::uuid)
    and ((storage.foldername(name))[1] = auth.uid()::text
      or public.social_can_view(auth.uid(), (storage.foldername(name))[1]::uuid)
      or ((storage.foldername(name))[2] = 'checkins'
          and public.social_shares_group(auth.uid(), (storage.foldername(name))[1]::uuid))));

-- Insert de check-in com foto: caminho tem que ser da própria pasta.
drop policy if exists challenge_checkins_insert on public.challenge_checkins;
create policy challenge_checkins_insert on public.challenge_checkins for insert to authenticated
  with check (user_id = auth.uid() and invalidated_at is null
    and photo_hidden_at is null
    and (photo_path is null
         or photo_path like auth.uid()::text || '/checkins/%')
    and public.social_profile_active(auth.uid())
    and local_date <= current_date + 1
    and exists (select 1 from public.challenges c
      join public.challenge_participants p on p.challenge_id = c.id and p.user_id = auth.uid()
      where c.id = challenge_id
        and local_date between c.starts_on and c.ends_on));

-- Anexar/trocar/remover a foto do próprio check-in (sem update direto na
-- tabela: a RPC só mexe nas colunas da foto e valida dono/caminho/tipo).
create or replace function public.set_checkin_photo(p_checkin uuid, p_path text)
returns text language plpgsql security definer set search_path = public as $$
declare old_path text; k text;
begin
  select photo_path, kind into old_path, k from public.challenge_checkins
    where id = p_checkin and user_id = auth.uid() and invalidated_at is null;
  if not found then raise exception 'checkin_not_found' using errcode = 'P0001'; end if;
  if k <> 'treino' then raise exception 'photo_only_workout' using errcode = 'P0001'; end if;
  if p_path is not null and p_path not like auth.uid()::text || '/checkins/%' then
    raise exception 'photo_path_invalid' using errcode = 'P0001';
  end if;
  update public.challenge_checkins
    set photo_path = p_path, photo_hidden_at = null, photo_hidden_reason = null
    where id = p_checkin;
  return old_path;
end $$;
revoke all on function public.set_checkin_photo(uuid,text) from public, anon;
grant execute on function public.set_checkin_photo(uuid,text) to authenticated;

-- Denunciar foto de check-in: registra na fila e oculta na hora, até o admin
-- revisar. Só quem divide o grupo (e não é o dono) denuncia.
create or replace function public.report_checkin_photo(p_checkin uuid, p_category text)
returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; gid uuid;
begin
  select k.user_id, c.group_id into owner, gid from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id
    where k.id = p_checkin and k.photo_path is not null;
  if owner is null or owner = auth.uid()
     or not public.social_is_group_member(gid, auth.uid()) then
    raise exception 'photo_not_reportable' using errcode = 'P0001';
  end if;
  insert into public.social_reports (reporter_id, target_kind, target_id, target_user_id, category)
  values (auth.uid(), 'checkin_foto', p_checkin, owner, left(btrim(coalesce(p_category, 'foto')), 60));
  update public.challenge_checkins
    set photo_hidden_at = now(),
        photo_hidden_reason = left(btrim(coalesce(p_category, 'foto')), 60)
    where id = p_checkin and photo_hidden_at is null;
end $$;
revoke all on function public.report_checkin_photo(uuid,text) from public, anon;
grant execute on function public.report_checkin_photo(uuid,text) to authenticated;

-- Admin do grupo revisa e restaura foto denunciada (ou mantém oculta).
create or replace function public.restore_checkin_photo(p_checkin uuid)
returns void language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select c.group_id into gid from public.challenge_checkins k
    join public.challenges c on c.id = k.challenge_id where k.id = p_checkin;
  if gid is null or not public.social_is_group_admin(gid, auth.uid()) then
    raise exception 'not_group_admin' using errcode = 'P0001';
  end if;
  update public.challenge_checkins
    set photo_hidden_at = null, photo_hidden_reason = null
    where id = p_checkin;
end $$;
revoke all on function public.restore_checkin_photo(uuid) from public, anon;
grant execute on function public.restore_checkin_photo(uuid) to authenticated;
