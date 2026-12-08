-- FRANGÔMETRO: contas, dados do usuário, mídia e aceite legal

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy profiles_owner on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.frango_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists frango_on_auth_user_created on auth.users;
create trigger frango_on_auth_user_created after insert on auth.users
  for each row execute function public.frango_handle_new_user();

create table public.frango_docs(
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
grant select, insert, update, delete on public.frango_docs to authenticated;
grant all on public.frango_docs to service_role;
alter table public.frango_docs enable row level security;
create policy docs_owner on public.frango_docs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.frango_media(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  path text not null,
  kind text not null default 'photo',
  content_type text,
  bytes bigint,
  created_at timestamptz not null default now(),
  unique (user_id, path)
);
grant select, insert, update, delete on public.frango_media to authenticated;
grant all on public.frango_media to service_role;
alter table public.frango_media enable row level security;
create policy media_owner on public.frango_media for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.consents(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  terms_version text not null,
  accepted_at timestamptz not null default now()
);
grant select, insert, update, delete on public.consents to authenticated;
grant all on public.consents to service_role;
alter table public.consents enable row level security;
create policy consents_owner on public.consents for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cada pessoa só enxerga os próprios arquivos.
create policy frango_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'frango-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy frango_media_read on storage.objects for select to authenticated
  using (bucket_id = 'frango-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy frango_media_update on storage.objects for update to authenticated
  using (bucket_id = 'frango-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy frango_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'frango-media' and (storage.foldername(name))[1] = auth.uid()::text);