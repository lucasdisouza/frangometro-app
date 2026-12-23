import { useState } from 'react';
import { Camera, Trophy, UserPlus, Users } from 'lucide-react';
import { SocialPanel, prefetchSocial } from './social';
import { prefetchCompetition } from './competition';
import './frangada.css';
import { FRANGADA_VIEWS, type FrangadaView } from './frangada-rules';

const VIEW_ICONS: Record<FrangadaView, typeof Camera> = {
  feed: Camera, grupos: Users, ranking: Trophy, amigos: UserPlus,
};

// Aba própria da Granja (estilo GymRats): feed com foto de check-in,
// grupos privados, ranking de constância e amigos — sem ficar escondida
// dentro do Perfil. Granja é o lugar; Frangada é a competição dentro dela.
export function FrangadaPage() {
  const [view, setView] = useState<FrangadaView>('feed');
  return <div className="frangada">
    <section className="frangada-hero" aria-label="Granja">
      <span className="frangada-hero-tag">SÓ AMIGOS · SEM PLATEIA</span>
      <h2>Granja</h2>
      <p>Feed da galera, grupos e desafios. Dentro da Granja mora a Frangada, a competição de constância. O sofá que lute.</p>
    </section>
    <div className="frangada-tabs" role="tablist" aria-label="Granja">
      {FRANGADA_VIEWS.map(({ view: v, label }) => {
        const Icon = VIEW_ICONS[v];
        return <button key={v} role="tab" aria-selected={view === v} data-active={view === v}
          onClick={() => setView(v)}><Icon aria-hidden="true" />{label}</button>;
      })}
    </div>
    <SocialPanel view={view} />
  </div>;
}

/** Aquece consultas da Granja no ocioso/toque na aba, sem segurar a tela. */
export function prefetchGranja(userId: string, today: string) {
  prefetchSocial(userId, today);
  prefetchCompetition(userId);
}
