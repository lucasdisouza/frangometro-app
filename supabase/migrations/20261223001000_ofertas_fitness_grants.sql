-- Loja do Frango vazia no aparelho (23/12/2026): a policy de leitura
-- pública existia, mas faltava o GRANT — anon/authenticated recebiam
-- 42501 permission denied e a aba mostrava "Não consegui buscar".
-- Leitura pública continua filtrada pela RLS (ativa, conferida há ≤7
-- dias, não vencida); escrita segue só do serviço/caçada.
revoke all on table public.fitness_offers from anon, authenticated;
grant select on table public.fitness_offers to anon, authenticated;
grant all on table public.fitness_offers to service_role;
