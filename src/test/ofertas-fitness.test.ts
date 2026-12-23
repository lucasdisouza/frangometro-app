import { describe, expect, it } from 'vitest';
import {
  checkedLabel, discountPercent, formatPrice, freshOffers, isLucasAffiliateUrl,
  type FitnessOffer,
} from '@/lib/ofertas-fitness';

const NOW = Date.parse('2026-12-23T12:00:00-03:00');
const offer = (patch: Partial<FitnessOffer> = {}): FitnessOffer => ({
  id: '1', slug: 'whey-x', title: 'Whey X 900g', store: 'Amazon', category: 'whey',
  priceCents: 9990, oldPriceCents: 14990, priceNote: null, couponCode: null,
  couponRule: null, affiliateUrl: 'https://www.amazon.com.br/dp/B000?tag=lootdourso-20',
  imageUrl: null, checkedAt: '2026-12-23T08:00:00-03:00', expiresAt: null, sort: 0,
  ...patch,
});

describe('ofertas fitness', () => {
  it('só link de afiliado do Lucas entra', () => {
    expect(isLucasAffiliateUrl('https://www.amazon.com.br/dp/B000?tag=lootdourso-20')).toBe(true);
    expect(isLucasAffiliateUrl('https://s.shopee.com.br/an_redir?affiliate_id=18358611319&sub_id=lootdourso')).toBe(true);
    expect(isLucasAffiliateUrl('https://meli.la/abc')).toBe(true);
    expect(isLucasAffiliateUrl('https://www.amazon.com.br/dp/B000?tag=outrocanal-20')).toBe(false);
    expect(isLucasAffiliateUrl('http://www.amazon.com.br/dp/B000?tag=lootdourso-20')).toBe(false);
  });

  it('oferta velha ou vencida some da vitrine', () => {
    const fresh = offer();
    const stale = offer({ id: '2', slug: 'velha', checkedAt: '2026-12-10T08:00:00-03:00' });
    const expired = offer({ id: '3', slug: 'vencida', expiresAt: '2026-12-23T11:00:00-03:00' });
    const foreign = offer({ id: '4', slug: 'alheia', affiliateUrl: 'https://loja.exemplo/produto' });
    expect(freshOffers([stale, expired, foreign, fresh], NOW).map(o => o.id)).toEqual(['1']);
  });

  it('preço, desconto e selo de conferência', () => {
    expect(formatPrice(9990)).toContain('99,90');
    expect(discountPercent(offer())).toBe(33);
    expect(discountPercent(offer({ oldPriceCents: null }))).toBeNull();
    expect(checkedLabel('2026-12-23T08:12:00-03:00', NOW)).toContain('hoje');
    expect(checkedLabel('2026-12-22T08:12:00-03:00', NOW)).toContain('ontem');
    expect(checkedLabel('2026-12-20T08:12:00-03:00', NOW)).toContain('3 dias');
  });
});
