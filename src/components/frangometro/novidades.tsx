import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { useJournal } from './journal-state';
import { useLocalState } from './local-state';
import { getRaelImage } from './rael-images';
import { NOVIDADES_VERSAO, novidadesNovas, novidadesState, novidadesUltimas, type Novidade } from './novidades-data';
import { TelaNovidade } from './novidades-tela';
import { printNovidadeUrl } from './novidades-prints';

// Print da tela de exemplo no tema atual do aparelho (claro/escuro, conforme o
// data-mode que o app aplica); se a imagem falhar, mostra a tela viva no lugar.
function useTemaAtual(): 'light' | 'dark' {
  const [tema, setTema] = useState<'light' | 'dark'>(() => (typeof document !== 'undefined' && document.documentElement.dataset['mode'] === 'dark' ? 'dark' : 'light'));
  useEffect(() => {
    const sync = () => setTema(document.documentElement.dataset['mode'] === 'dark' ? 'dark' : 'light');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    return () => obs.disconnect();
  }, []);
  return tema;
}
function PrintNovidade({ item, proxima }: { item: Novidade; proxima?: Novidade | undefined }) {
  const tema = useTemaAtual();
  const [falhou, setFalhou] = useState(false);
  useEffect(() => { setFalhou(false); }, [item.id, tema]);
  // Pré-carrega o print do próximo slide no ocioso: avançar não espera rede.
  useEffect(() => {
    if (!proxima) return;
    const img = new Image(); img.src = printNovidadeUrl(tema, proxima.id);
  }, [proxima, tema]);
  if (falhou) return <div className="nv-screen" aria-hidden><TelaNovidade id={item.id} /></div>;
  return <div className="nv-screen nv-print-wrap"><img key={tema} className="nv-print" src={printNovidadeUrl(tema, item.id)} alt={`Tela de exemplo: ${item.titulo}`} decoding="async" onError={() => setFalhou(true)} /></div>;
}

export function Novidades() {
  const c = useComplete(); const j = useJournal();
  const [seen, setSeen, ready] = useLocalState('novidades-vista', '');
  const startedOnboarded = useRef<boolean | null>(null);
  if (ready && c.onboardingReady && startedOnboarded.current === null) startedOnboarded.current = c.onboarded;
  const raw = ready && c.onboardingReady && startedOnboarded.current !== null ? novidadesState(seen, startedOnboarded.current, c.onboarded, j.consent) : 'nada';
  // Não interrompe um treino em andamento: espera ele acabar.
  const state = raw === 'mostrar' && c.session ? 'nada' : raw;
  useEffect(() => { if (state === 'marcar') setSeen(NOVIDADES_VERSAO); }, [state, setSeen]);
  const [step, setStep] = useState(-1);
  // Reabertura manual (Perfil › Novidades do Rael): mostra as últimas mesmo já vistas,
  // mesmo com treino em andamento — quem pediu foi a pessoa.
  const [manual, setManual] = useState(false);
  useEffect(() => {
    const abrir = () => { setStep(-1); setManual(true); };
    window.addEventListener('frango-novidades-abrir', abrir);
    return () => window.removeEventListener('frango-novidades-abrir', abrir);
  }, []);
  const close = () => { setManual(false); setStep(-1); setSeen(NOVIDADES_VERSAO); };
  const novidades = manual ? novidadesUltimas() : novidadesNovas(seen);
  const item = step >= 0 ? novidades[step] : undefined;
  const rael = getRaelImage(item ? 'feliz' : 'acenando');
  return <Dialog.Root open={manual || state === 'mostrar'} onOpenChange={v => { if (!v) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="e-overlay" />
      <Dialog.Content className="e-pop novidades" aria-describedby="novidades-texto">
        <div className="e-pop-head"><span className="nv-count">{item ? `Novidade ${step + 1} de ${novidades.length}` : 'Novidades'}</span><Dialog.Close className="e-pop-x" aria-label="Fechar novidades"><X /></Dialog.Close></div>
        {!item ? <div className="nv-intro">
          <img src={rael.src} alt="Rael acenando" width={140} height={140} />
          <Dialog.Title>{manual ? 'Últimas novidades do Rael' : 'Tem coisa nova no Frangômetro'}</Dialog.Title>
          <p id="novidades-texto">{manual ? `Fala! Estas são as ${novidades.length} últimas novidades, pra rever quando quiser.` : `Fala! Dei uma turbinada aqui: ${novidades.length === 1 ? 'tem 1 novidade' : `são ${novidades.length} novidades`}. Te mostro rapidinho?`}</p>
          <Button variant="app" size="touch" className="e-wide" onClick={() => setStep(0)}>Bora ver</Button>
          <Button variant="tool" size="touch" className="e-wide" onClick={close}>Agora não</Button>
        </div> : <div className="nv-slide" key={item.id}>
          <PrintNovidade item={item} proxima={novidades[step + 1]} />
          <Dialog.Title>{item.titulo}</Dialog.Title>
          <p id="novidades-texto">{item.texto}</p>
          <p className="nv-where">Onde: {item.onde}</p>
          <div className="nv-dots" aria-hidden>{novidades.map((n, i) => <span key={n.id} data-on={i === step} />)}</div>
          <div className="nv-nav">
            <Button variant="tool" size="touch" className="e-outline" onClick={() => setStep(step - 1)}>Voltar</Button>
            {step < novidades.length - 1 ? <Button variant="app" size="touch" onClick={() => setStep(step + 1)}>Próximo</Button> : <Button variant="app" size="touch" onClick={close}><Check />Bora</Button>}
          </div>
          {step < novidades.length - 1 && <button type="button" className="nv-skip" onClick={close}>Pular</button>}
        </div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
