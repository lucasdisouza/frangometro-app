import { useEffect, useState } from 'react';
import { BadgePercent, Copy, Dumbbell, ExternalLink, TicketPercent } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import {
  OFFER_CATEGORIES, checkedLabel, discountPercent, formatPrice, freshOffers,
  type FitnessOffer,
} from '@/lib/ofertas-fitness';
import { lojaAvisoDoDia } from '@/lib/loja-avisos';
import { LOJA_CACHE_MS, cachedLoad, peekCache, putCache } from '@/lib/granja-loja-cache';
import { LojaSkeleton } from './page-skeletons';
import './ofertas.css';

// Aba Ofertas: vitrine fitness do Lucas. As caçadas do Loot gravam em
// fitness_offers (preço conferido + link de afiliado dele); aqui só leitura
// pública via RLS. Comprar pelo link não custa mais pra pessoa e mantém o
// Frangômetro vivo — dito na tela, sem letra miúda escondida.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

const COLS = 'id, slug, title, store, category, price_cents, old_price_cents, price_note, coupon_code, coupon_rule, affiliate_url, image_url, checked_at, expires_at, sort';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toOffer = (r: any): FitnessOffer => ({
  id: r.id, slug: r.slug, title: r.title, store: r.store, category: r.category,
  priceCents: r.price_cents, oldPriceCents: r.old_price_cents ?? null,
  priceNote: r.price_note ?? null, couponCode: r.coupon_code ?? null,
  couponRule: r.coupon_rule ?? null, affiliateUrl: r.affiliate_url,
  imageUrl: r.image_url ?? null, checkedAt: r.checked_at,
  expiresAt: r.expires_at ?? null, sort: r.sort ?? 0,
});

// Foto da oferta com reserva: sem image_url (Magalu/KaBuM entraram assim em
// 23/12) ou com URL quebrada/hotlink bloqueado, o card mostra um bloco do
// mesmo tamanho em vez de buraco — grade alinhada e nada de imagem quebrada.
export function OfertaImagem({ offer, priority = false }: { offer: FitnessOffer; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!offer.imageUrl || failed) {
    return (
      <div className="oferta-img oferta-img-fallback" aria-hidden="true">
        <Dumbbell />
        <span>Foto na loja</span>
      </div>
    );
  }
  return (
    <img
      className="oferta-img"
      src={offer.imageUrl}
      alt=""
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      width={640}
      height={640}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

const LOJA_CACHE_KEY = 'loja:ofertas';
const LOJA_STORAGE_KEY = 'frangometro:loja-ofertas:v1';
// Vitrine pública: a última lista conferida fica no aparelho e aparece na
// hora ao reabrir; a rede confirma em segundo plano. Preço vencido continua
// fora porque freshOffers filtra pela conferência/validade na leitura.
function readStoredOffers(): { offers: FitnessOffer[]; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(LOJA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; offers?: FitnessOffer[] };
    if (!Array.isArray(parsed.offers) || !parsed.savedAt) return null;
    if (Date.now() - parsed.savedAt > 24 * 3600_000) return null;
    const fresh = freshOffers(parsed.offers, Date.now());
    return fresh.length ? { offers: fresh, savedAt: parsed.savedAt } : null;
  } catch { return null; }
}

async function fetchOffers(): Promise<FitnessOffer[]> {
  const { data, error } = await (supabase as Db)
    .from('fitness_offers')
    .select(COLS)
    .eq('active', true)
    .order('sort', { ascending: true })
    .order('checked_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  const offers = freshOffers((data ?? []).map(toOffer), Date.now());
  try {
    localStorage.setItem(LOJA_STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), offers }));
  } catch { /* sem storage: cache em memória segura a sessão */ }
  return offers;
}

/** Chamado no ocioso/toque na aba: quando a pessoa entrar, já está pronto. */
export function prefetchLoja() {
  const stored = readStoredOffers();
  if (stored && !peekCache(LOJA_CACHE_KEY)) putCache(LOJA_CACHE_KEY, stored.offers, stored.savedAt);
  void cachedLoad(LOJA_CACHE_KEY, LOJA_CACHE_MS, fetchOffers).catch(() => undefined);
}

export function OfertasFitnessPage() {
  const [offers, setOffers] = useState<FitnessOffer[] | null>(() => {
    const cached = peekCache<FitnessOffer[]>(LOJA_CACHE_KEY);
    if (cached) return cached;
    const stored = readStoredOffers();
    if (stored) putCache(LOJA_CACHE_KEY, stored.offers, stored.savedAt);
    return stored?.offers ?? null;
  });
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState<string>('tudo');
  const [copied, setCopied] = useState<string>('');

  useEffect(() => {
    let alive = true;
    cachedLoad(LOJA_CACHE_KEY, LOJA_CACHE_MS, fetchOffers)
      .then(fresh => { if (alive) { setOffers(fresh); setFailed(false); } })
      .catch(() => { if (alive && !offers) { setFailed(true); setOffers([]); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = (offers ?? []).filter(o => category === 'tudo' || o.category === category);
  const now = Date.now();

  const copyCoupon = async (offer: FitnessOffer) => {
    if (!offer.couponCode) return;
    try {
      await navigator.clipboard.writeText(offer.couponCode);
      setCopied(offer.id);
      setTimeout(() => setCopied(''), 2000);
    } catch { /* sem clipboard: o código está visível na tela */ }
  };

  return (
    <section className="ofertas" aria-label="Ofertas fitness">
      <header className="ofertas-hero">
        <span className="ofertas-hero-tag">WHEY · SUPLEMENTO · ACESSÓRIO</span>
        <h2>Loja do Frango</h2>
        <p>{lojaAvisoDoDia(Date.now())}</p>
      </header>

      <div className="ofertas-cats" role="tablist" aria-label="Categorias">
        {OFFER_CATEGORIES.map(c => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={category === c.id}
            data-active={category === c.id}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {offers === null && <LojaSkeleton />}

      {offers !== null && visible.length === 0 && (
        <div className="ofertas-state">
          <BadgePercent aria-hidden="true" />
          <p>{failed
            ? 'Não consegui buscar as ofertas agora. Tenta de novo daqui a pouco.'
            : 'Nenhuma oferta conferida nesta categoria agora. Preço velho eu não mostro: volta depois da próxima caçada.'}</p>
        </div>
      )}

      <div className="ofertas-grid">
        {visible.map((offer, index) => {
          const off = discountPercent(offer);
          return (
            <article className="oferta-card" key={offer.id}>
              <OfertaImagem offer={offer} priority={index < 2} />
              <div className="oferta-body">
                <div className="oferta-meta">
                  <span className="oferta-store">{offer.store}</span>
                  {off !== null && <span className="oferta-off">-{off}%</span>}
                </div>
                <h3>{offer.title}</h3>
                {offer.oldPriceCents !== null && (
                  <span className="oferta-old">{formatPrice(offer.oldPriceCents)}</span>
                )}
                <strong className="oferta-price">{formatPrice(offer.priceCents)}</strong>
                {offer.priceNote && <span className="oferta-note">{offer.priceNote}</span>}
                {offer.couponCode && (
                  <button
                    type="button"
                    className="oferta-coupon"
                    onClick={() => copyCoupon(offer)}
                    aria-label={`Copiar cupom ${offer.couponCode}`}
                  >
                    <TicketPercent aria-hidden="true" />
                    <span>
                      <b>{offer.couponCode}</b>
                      {offer.couponRule && <small>{offer.couponRule}</small>}
                    </span>
                    <Copy aria-hidden="true" />
                    {copied === offer.id && <em>Copiado!</em>}
                  </button>
                )}
                <span className="oferta-checked">{checkedLabel(offer.checkedAt, now)} · preço pode mudar na loja</span>
                <a
                  className="oferta-buy"
                  href={offer.affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                >
                  Comprar pelo meu link <ExternalLink aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <p className="ofertas-foot">
        Links de afiliado do Lucas: comprando por eles, a loja me paga uma comissão, o preço pra você é o mesmo e isso ajuda a manter o Frangômetro. Oferta sem preço conferido não entra aqui.
      </p>
    </section>
  );
}
