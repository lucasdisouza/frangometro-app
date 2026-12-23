-- Aba Ofertas fitness: whey, suplemento e acessório com preço conferido
-- nas caçadas do Loot e link de afiliado do Lucas. Leitura pública (a aba
-- abre sem conta); escrita só pelo serviço (caçada via Management API),
-- nenhuma policy de insert/update/delete para anon/authenticated.
create table if not exists public.fitness_offers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 160),
  store text not null check (char_length(store) between 2 and 40),
  category text not null check (char_length(category) between 2 and 40),
  price_cents integer not null check (price_cents > 0 and price_cents < 10000000),
  old_price_cents integer check (old_price_cents is null or old_price_cents > price_cents),
  price_note text check (price_note is null or char_length(price_note) <= 80),
  coupon_code text check (coupon_code is null or char_length(coupon_code) between 2 and 40),
  coupon_rule text check (coupon_rule is null or char_length(coupon_rule) <= 160),
  affiliate_url text not null check (
    affiliate_url like 'https://%'
    and (
      affiliate_url like '%lootdourso%'
      or affiliate_url like '%an_18358611319%'
      or affiliate_url like '%meli.la/%'
      or affiliate_url like '%partner_id=3440%'
      or affiliate_url like '%awinaffid=3181634%'
    )
  ),
  image_url text check (image_url is null or image_url like 'https://%'),
  checked_at timestamptz not null,
  expires_at timestamptz,
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.fitness_offers enable row level security;

drop policy if exists fitness_offers_public_read on public.fitness_offers;
create policy fitness_offers_public_read
  on public.fitness_offers
  for select
  to anon, authenticated
  using (
    active
    and checked_at > now() - interval '7 days'
    and (expires_at is null or expires_at > now())
  );

create index if not exists fitness_offers_fresh_idx
  on public.fitness_offers (active, checked_at desc);
