// Esqueletos de carregamento da Granja e da Loja: a tela já nasce com o
// formato do conteúdo (hero, abas, cartões) em vez de texto solto, então a
// espera parece curta e nada pula quando o dado chega.
export function GranjaSkeleton() {
  return (
    <div className="frangada page-skeleton" role="status" aria-label="Abrindo a Granja">
      <div className="skeleton-hero">
        <span className="skeleton-line skeleton-tag" />
        <span className="skeleton-line skeleton-title" />
        <span className="skeleton-line skeleton-sub" />
      </div>
      <div className="skeleton-tabs" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <div className="skeleton-card" aria-hidden="true">
        <span className="skeleton-avatar" />
        <span className="skeleton-lines"><i /><i /></span>
      </div>
      <div className="skeleton-card skeleton-card-tall" aria-hidden="true">
        <span className="skeleton-lines"><i /><i /><i /></span>
      </div>
      <span className="sr-only">Abrindo a Granja…</span>
    </div>
  );
}

export function LojaSkeleton() {
  return (
    <section className="ofertas page-skeleton" role="status" aria-label="Abrindo a Loja do Frango">
      <div className="skeleton-hero">
        <span className="skeleton-line skeleton-tag" />
        <span className="skeleton-line skeleton-title" />
        <span className="skeleton-line skeleton-sub" />
      </div>
      <div className="skeleton-tabs" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <div className="skeleton-grid" aria-hidden="true">
        {[0, 1, 2, 3].map(i => (
          <div className="skeleton-offer" key={i}>
            <span className="skeleton-offer-img" />
            <span className="skeleton-lines"><i /><i /><i /></span>
          </div>
        ))}
      </div>
      <span className="sr-only">Farejando promoção boa…</span>
    </section>
  );
}
