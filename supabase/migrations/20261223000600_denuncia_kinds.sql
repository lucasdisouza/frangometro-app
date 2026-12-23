-- Denúncia: reunir todos os target_kind (a foto sobrescreveu e derrubou
-- checkin/comentario-checkin, quebrando denúncia de comentário de check-in).
alter table public.social_reports drop constraint if exists social_reports_target_kind_check;
alter table public.social_reports add constraint social_reports_target_kind_check
  check (target_kind in ('perfil','post','comentario','pedido','grupo','desafio',
    'checkin','comentario-checkin','checkin_foto'));
