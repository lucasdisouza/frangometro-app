-- Reações do Rael ampliadas: memes e incentivo sem comparar corpo nem carga.
alter table public.social_reactions
  drop constraint if exists social_reactions_kind_check;
alter table public.social_reactions
  add constraint social_reactions_kind_check
  check (kind in (
    'frango', 'respeito', 'sofa-chorou', 'galo', 'constancia',
    'orgulho', 'voltei', 'descanso-conta', 'sem-pressa'
  ));
