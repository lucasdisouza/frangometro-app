-- Foto de check-in (Frangada estilo GymRats): caminho no bucket privado
-- social-media, pasta do dono. A foto é reduzida e redesenhada no aparelho
-- antes de subir (sem EXIF/localização). Leitura: dono, amigo mútuo
-- (social_can_view) ou quem divide grupo com o dono — sem bloqueio e sem
-- perfil pausado. Nenhum dado de saúde entra.
alter table public.social_posts
  add column if not exists photo_path text;
alter table public.challenge_checkins
  add column if not exists photo_path text;

create or replace function public.social_share_group(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select a is not null and b is not null and exists (
    select 1
    from public.social_group_members ma
    join public.social_group_members mb on mb.group_id = ma.group_id
    where ma.user_id = a and mb.user_id = b
  );
$$;

drop policy if exists social_media_select on storage.objects;
create policy social_media_select on storage.objects for select to authenticated
  using (bucket_id = 'social-media'
    and (
      public.social_can_view(auth.uid(), (storage.foldername(name))[1]::uuid)
      or (
        not public.social_blocked_either(auth.uid(), (storage.foldername(name))[1]::uuid)
        and public.social_share_group(auth.uid(), (storage.foldername(name))[1]::uuid)
        and exists (select 1 from public.social_profiles p
                    where p.user_id = (storage.foldername(name))[1]::uuid and not p.paused)
      )
    ));
