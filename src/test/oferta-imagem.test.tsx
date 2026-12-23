import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessOffer } from '@/lib/ofertas-fitness';

// Regressão 23/12: ofertas Magalu/KaBuM entraram sem image_url e o card
// ficava sem foto (buraco na grade). Sem foto ou com URL quebrada, o card
// mostra o bloco reserva do mesmo tamanho.
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { OfertaImagem } from '@/components/frangometro/ofertas-fitness';

const offer = (patch: Partial<FitnessOffer> = {}): FitnessOffer => ({
  id: '1', slug: 'creatina-x', title: 'Creatina X 300g', store: 'Magalu',
  category: 'creatina', priceCents: 3999, oldPriceCents: null, priceNote: null,
  couponCode: null, couponRule: null,
  affiliateUrl: 'https://www.magazineluiza.com.br/x/p/abc/?partner_id=3440&promoter_id=5839932',
  imageUrl: null, checkedAt: '2026-12-23T01:45:00-03:00', expiresAt: null,
  sort: 0, ...patch,
});

afterEach(cleanup);

describe('foto da oferta na Loja do Frango', () => {
  it('sem image_url mostra o bloco reserva, sem img quebrada', () => {
    const { container } = render(<OfertaImagem offer={offer()} />);
    expect(screen.getByText('Foto na loja')).toBeTruthy();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.oferta-img-fallback')).toBeTruthy();
  });

  it('URL que falha ao carregar cai no bloco reserva', () => {
    const { container } = render(
      <OfertaImagem offer={offer({ imageUrl: 'https://exemplo.invalid/foto.jpg' })} />,
    );
    const img = container.querySelector('img');
    expect(img).toBeTruthy();
    fireEvent.error(img!);
    expect(screen.getByText('Foto na loja')).toBeTruthy();
    expect(container.querySelector('img')).toBeNull();
  });

  it('com image_url válida mostra a foto', () => {
    const { container } = render(
      <OfertaImagem offer={offer({ imageUrl: 'https://images.kabum.com.br/foto.jpg' })} />,
    );
    expect(container.querySelector('img')?.getAttribute('src'))
      .toBe('https://images.kabum.com.br/foto.jpg');
    expect(screen.queryByText('Foto na loja')).toBeNull();
  });
});
