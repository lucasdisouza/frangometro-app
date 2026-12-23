// Ofertas fitness: whey, suplemento e acessório caçados junto com o Loot,
// preço conferido na loja e link de afiliado do Lucas. Regras puras aqui;
// a tela só renderiza o que passar nestas travas.

export interface FitnessOffer {
  id: string;
  slug: string;
  title: string;
  store: string;
  category: string;
  priceCents: number;
  oldPriceCents: number | null;
  priceNote: string | null;
  couponCode: string | null;
  couponRule: string | null;
  affiliateUrl: string;
  imageUrl: string | null;
  checkedAt: string;
  expiresAt: string | null;
  sort: number;
}

export const OFFER_CATEGORIES = [
  { id: 'tudo', label: 'Tudo' },
  { id: 'whey', label: 'Whey' },
  { id: 'creatina', label: 'Creatina' },
  { id: 'pre-treino', label: 'Pré-treino' },
  { id: 'proteina', label: 'Proteína' },
  { id: 'vitamina', label: 'Vitaminas' },
  { id: 'acessorio', label: 'Acessórios' },
] as const;

const AFFILIATE_MARKERS = [
  'lootdourso',
  'an_18358611319',
  'meli.la/',
  'partner_id=3440',
  'awinaffid=3181634',
];

/** Só link de afiliado do Lucas entra na aba; link de outro canal, nunca. */
export const isLucasAffiliateUrl = (url: string): boolean =>
  url.startsWith('https://') && AFFILIATE_MARKERS.some(m => url.includes(m));

/** Oferta velha não posa de promoção: some depois de 7 dias sem reconferir. */
export const OFFER_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function isFreshOffer(offer: FitnessOffer, now: number): boolean {
  const checked = Date.parse(offer.checkedAt);
  if (!Number.isFinite(checked) || now - checked > OFFER_MAX_AGE_MS) return false;
  if (offer.expiresAt && Date.parse(offer.expiresAt) <= now) return false;
  return offer.priceCents > 0 && isLucasAffiliateUrl(offer.affiliateUrl);
}

export const freshOffers = (offers: FitnessOffer[], now: number): FitnessOffer[] =>
  offers
    .filter(o => isFreshOffer(o, now))
    .sort((a, b) => a.sort - b.sort || Date.parse(b.checkedAt) - Date.parse(a.checkedAt));

export const formatPrice = (cents: number): string =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function discountPercent(offer: FitnessOffer): number | null {
  if (!offer.oldPriceCents || offer.oldPriceCents <= offer.priceCents) return null;
  return Math.round((1 - offer.priceCents / offer.oldPriceCents) * 100);
}

/** "conferido hoje às 08:12" / "conferido ontem" / "conferido há 3 dias". */
export function checkedLabel(checkedAt: string, now: number): string {
  const t = Date.parse(checkedAt);
  if (!Number.isFinite(t)) return 'conferido na loja';
  const day = (d: number) => {
    const x = new Date(d);
    return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  };
  const days = Math.round((day(now) - day(t)) / 86400000);
  const hhmm = new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (days <= 0) return `conferido hoje às ${hhmm}`;
  if (days === 1) return `conferido ontem às ${hhmm}`;
  return `conferido há ${days} dias`;
}
