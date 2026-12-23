import { useState } from 'react';
import { Camera, Trophy, UserPlus, Users } from 'lucide-react';
import { SocialPanel } from './social';
import { FRANGADA_VIEWS, type FrangadaView } from './frangada-rules';

const VIEW_ICONS: Record<FrangadaView, typeof Camera> = {
  feed: Camera, grupos: Users, ranking: Trophy, amigos: UserPlus,
};

// Aba própria da Frangada (estilo GymRats): feed com foto de check-in,
// grupos privados, ranking de constância e amigos — sem ficar escondida
// dentro do Perfil.
export function FrangadaPage() {
  const [view, setView] = useState<FrangadaView>('feed');
  return <div className="frangada">
    <section className="frangada-hero" aria-label="Frangada">
      <span className="frangada-hero-tag">SÓ AMIGOS · SEM PLATEIA</span>
      <h2>Frangada</h2>
      <p>Check-in com foto, grupo com a galera e ranking de constância. O sofá que lute.</p>
    </section>
    <div className="frangada-tabs" role="tablist" aria-label="Frangada">
      {FRANGADA_VIEWS.map(({ view: v, label }) => {
        const Icon = VIEW_ICONS[v];
        return <button key={v} role="tab" aria-selected={view === v} data-active={view === v}
          onClick={() => setView(v)}><Icon aria-hidden="true" />{label}</button>;
      })}
    </div>
    <SocialPanel view={view} />
  </div>;
}
