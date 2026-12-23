-- Cutucada do Rael: amigo lembra amigo de aparecer hoje (treino ou descanso
-- planejado, os dois contam). No máximo 1 por remetente -> destinatário por
-- dia (America/Bahia), garantido pela chave primária. Quem recebe pode
-- desligar em social_profiles.nudges_enabled. Sem dado de saúde: a linha só
-- guarda quem cutucou quem e em que dia.

alter table public.social_profiles
  add column if not exists nudges_enabled boolean not null default true;

create table if not exists public.social_nudges (
  sender_id uuid not null references auth.users(id) on delete cascade,
  target_id uuid not null references auth.users(id) on delete cascade,
  nudge_date date not null default (now() at time zone 'America/Bahia')::date,
  created_at timestamptz not null default now(),
  primary key (sender_id, target_id, nudge_date),
  check (sender_id <> target_id)
);
create index if not exists social_nudges_target_date_idx
  on public.social_nudges (target_id, nudge_date desc);

alter table public.social_nudges enable row level security;
revoke all on public.social_nudges from anon;
grant select, insert on public.social_nudges to authenticated;
grant all on public.social_nudges to service_role;

drop policy if exists social_nudges_select on public.social_nudges;
create policy social_nudges_select on public.social_nudges for select to authenticated
  using (auth.uid() in (sender_id, target_id));

-- Só amigo mútuo, os dois com social ativo, sem bloqueio e com as cutucadas
-- ligadas do lado de quem recebe. Data é sempre hoje (Bahia): nada de
-- pré-agendar cutucada futura nem reescrever o passado.
drop policy if exists social_nudges_insert on public.social_nudges;
create policy social_nudges_insert on public.social_nudges for insert to authenticated
  with check (sender_id = auth.uid()
    and nudge_date = (now() at time zone 'America/Bahia')::date
    and public.social_are_friends(sender_id, target_id)
    and not public.social_blocked_either(sender_id, target_id)
    and public.social_profile_active(sender_id)
    and exists (select 1 from public.social_profiles p
                where p.user_id = target_id and not p.paused and p.nudges_enabled));
