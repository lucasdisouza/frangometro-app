import type { ReactNode } from 'react';
import { Rael } from './rael-art';
import { suppliedRaelImages } from './rael-images';
import './rael-empty.css';

/**
 * Pose do Rael (chave de rael-images, as 26 imagens aprovadas) ao lado de uma mensagem curta (estado vazio, erro, confirmação).
 * Uma pose por contexto; o Rael é decorativo (alt vazio) porque o texto já diz tudo.
 * `size="lg"` é para páginas inteiras (404, erro); o padrão cabe dentro de cartões e folhas.
 */
export function RaelEmpty({ image, children, size = 'md', className = '' }: { image: keyof typeof suppliedRaelImages; children: ReactNode; size?: 'md' | 'lg'; className?: string }) {
  return (
    <div className={`rael-empty ${className}`.trim()} data-size={size} data-image={image}>
      <div className="rael-empty-art" aria-hidden="true">
        <Rael src={suppliedRaelImages[image]} />
      </div>
      <div className="rael-empty-text">{children}</div>
    </div>
  );
}
