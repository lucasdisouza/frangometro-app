import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AtSign, Award, Barcode, Bell, BookOpen, Camera, Check, Flag, Flame, GripVertical, Hand, House, Laugh, Link2, Mic, ScanText, Search, Sparkles, Target, Timer, TrendingUp, Trophy, Undo2, User, Users, Utensils, Dumbbell, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { useJournal } from './journal-state';
import { useLocalState } from './local-state';
import { exercises } from './complete-data';
import { ExerciseThumb } from './exercise-library';
import { getRaelImage } from './rael-images';
import { NOVIDADES_VERSAO, novidadesNovas, novidadesState, type Novidade } from './novidades-data';

const ex = (id: string) => exercises.find(e => e.id === id);
// Desenho de cada tela: miniatura feita com os mesmos elementos do app (não é interativa).
function Tela({ id }: { id: Novidade['id'] }) {
  switch (id) {
    case 'falar': return <><div className="nv-field">arroz, feijão e um filé de frango</div><div className="nv-row2"><span className="nv-btn nv-on"><Mic />Gravando 0:04</span><span className="nv-btn">Parar</span></div><div className="nv-item"><b>Arroz branco</b><span>120 g</span></div><div className="nv-item"><b>Filé de frango</b><span>100 g</span></div></>;
    case 'rotulo': return <><div className="nv-label"><b>INFORMAÇÃO NUTRICIONAL</b><span>Porção 40 g</span><i>Valor energético</i><i>Carboidratos</i><i>Proteínas</i><i>Gorduras totais</i></div><div className="nv-item"><ScanText /><b>Granola</b><span>do rótulo</span></div></>;
    case 'codigo': return <><div className="nv-bars" aria-hidden /><div className="nv-field nv-mono">7891234567895</div><div className="nv-item"><Barcode /><b>Iogurte natural</b><span>Open Food Facts</span></div></>;
    case 'taco': return <><div className="nv-field"><Search />frango coxa</div><div className="nv-item"><b>Frango, coxa, sem pele, crua</b><span>TACO, aprox.</span></div><div className="nv-item"><b>Frango, coxa, com pele, assada</b><span>TACO, aprox.</span></div><div className="nv-item"><b>Frango, coxa, sem pele, cozida</b><span>TACO, aprox.</span></div></>;
    case 'trocar': return <><p className="nv-small">No lugar de Supino reto, estes trabalham o mesmo músculo:</p>{['supino-reto-halter', 'supino-maquina', 'supino-halter-neutro'].map(i => <div className="nv-item" key={i}><ExerciseThumb exercise={ex(i)} /><b>{ex(i)?.nome ?? i}</b></div>)}</>;
    case 'arrastar': return <>{['Agachamento livre', 'Leg press', 'Cadeira extensora', 'Panturrilha em pé'].map((n, i) => <div className={`nv-item nv-drag${i === 1 ? ' nv-lift' : ''}`} key={n}><GripVertical /><b>{n}</b></div>)}</>;
    case 'plato': return <><div className="nv-head"><ExerciseThumb exercise={ex('supino-reto-barra')} /><b>{ex('supino-reto-barra')?.nome}</b></div><div className="nv-hint">Travou aqui: 3 treinos sem passar de 60 kg × 8. Uma semana mais leve costuma destravar.<div className="nv-row2"><span className="nv-btn nv-main">Usar 54 kg</span><span className="nv-btn">Ignorar</span></div></div></>;
    case 'carga-padrao': return <><div className="nv-head"><ExerciseThumb exercise={ex('supino-reto-barra')} /><b>{ex('supino-reto-barra')?.nome}</b></div><div className="nv-hint">Bateu 12 reps em todas as séries nos últimos 2 treinos com 40 kg. Que tal 42,5 kg × 8?<div className="nv-row2"><span className="nv-btn nv-main">Aceitar</span><span className="nv-btn">Ignorar</span></div></div></>;
    case 'prontos': return <>{[['Iniciante', '3x por semana, corpo todo'], ['ABC', 'Peito, costas, pernas'], ['Em casa', 'Sem aparelho']].map(([t, d]) => <div className="nv-item nv-card" key={t}><b>{t}</b><span>{d}</span></div>)}</>;
    case 'fotos': return <div className="nv-photos">{['supino-halter-neutro', 'flexao-diamante', 'puxada-neutra', 'step-up', 'remada-invertida', 'kb-clean'].map(i => <ExerciseThumb key={i} exercise={ex(i)} />)}</div>;
    case 'semana': return <><div className="nv-grid">{[['Treinos', '4'], ['Proteína', '132 g'], ['Água', '2,1 L'], ['Sono', '7h10']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-hint"><Sparkles /> Semana boa de treino! Pra próxima: um copo d'água a mais à tarde.</div></>;
    case 'objetivos': return <><div className="nv-item nv-card"><Target /><b>Perder 5 kg até 01/03</b><span>40%</span></div><div className="nv-hint">Faltam 3 kg · ≈0,4 kg por semana</div><div className="nv-item"><Flag /><b>Treinar 3 vezes por semana</b></div><div className="nv-item"><Flag /><b>Bater a proteína</b></div></>;
    case 'fotos-prato': return <><div className="nv-row2"><span className="nv-btn"><Camera />Prato</span><span className="nv-btn"><Camera />Sobremesa</span></div><div className="nv-row2"><span className="nv-btn nv-main">Analisar 2 fotos</span></div><div className="nv-item"><b>Arroz, feijão, frango</b><span>540 kcal</span></div><div className="nv-item"><b>Pudim</b><span>210 kcal</span></div></>;
    case 'sequencias': return <><div className="nv-grid">{[['Treino', '3 sem.'], ['Proteína', '6 dias'], ['Água', '4 dias'], ['Registro', '12 dias']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-item"><Award /><b>Semana de proteína</b><span>6/7</span></div><div className="nv-item"><Flame /><b>Um mês firme</b><span>3/4</span></div></>;
    case 'comparar': return <><div className="nv-grid">{[['Antes · 01/10', '85 kg'], ['Depois · 01/12', '81 kg']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-item"><b>Peso</b><span>−4 kg</span></div><div className="nv-item"><b>Cintura</b><span>−4 cm</span></div></>;
    case 'compras': return <>{[['Frango grelhado', '≈1,2 kg na semana'], ['Arroz', '≈900 g na semana'], ['Banana', '5 vezes na semana']].map(([t, d], i) => <div className="nv-item" key={t}>{i === 1 ? <Check /> : <span className="nv-box" />}<b>{t}</b><span>{d}</span></div>)}</>;
    case 'credito-treino': return <><div className="nv-grid">{[['Meta', '2.000'], ['Treino', '400'], ['Crédito 50%', '+200'], ['Meta do dia', '2.200']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-hint"><Flame /> Comer até o equilíbrio não tira ponto do anel.</div></>;
    case 'lembretes-unicos': return <><div className="nv-item"><Bell /><b>Água</b><span>ligado · 10:00</span></div><div className="nv-item"><Bell /><b>Refeições</b><span>no seu almoço · 12:30</span></div><div className="nv-item"><Bell /><b>Treino</b><span>seg · qua · sex</span></div></>;
    case 'micronutrientes': return <><div className="nv-grid">{[['Ferro', '8,2 mg'], ['Cálcio', '640 mg'], ['Potássio', '2.100 mg'], ['Vitamina C', '72 mg']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-hint">Dados de 5 de 6 itens lançados. Sem dado, sem número inventado.</div></>;
    case 'taf-plano': return <><div className="nv-item nv-card"><Timer /><b>Corrida 12 min</b><span>meta 2.400 m</span></div><div className="nv-item nv-card"><Flag /><b>Barra fixa</b><span>meta 8 reps</span></div></>;
    case 'onboarding-retoma': return <><div className="nv-item"><Check /><b>Objetivo</b><span>guardado</span></div><div className="nv-item"><Check /><b>Peso e altura</b><span>guardado</span></div><div className="nv-hint">Fechou no meio? Volta de onde parou.</div></>;
    case 'meme-checkin': return <><div className="nv-item nv-card"><Laugh /><b>Treinei. O sofá ficou ofendido.</b><span>meme do check-in</span></div><div className="nv-row2"><span className="nv-btn nv-on">Clássico</span><span className="nv-btn">Provocação</span><span className="nv-btn">O sofá chorou</span></div></>;
    case 'desfazer': return <><div className="nv-item"><b>Arroz branco</b><span>apagado</span></div><div className="nv-hint"><span>Item apagado.</span><div className="nv-row2"><span className="nv-btn nv-main"><Undo2 />Desfazer</span></div></div></>;
    case 'conexoes': return <><div className="nv-item"><Link2 /><b>Strava</b><span>conectado</span></div><div className="nv-item"><Link2 /><b>Hevy</b><span>conectado</span></div><div className="nv-row2"><span className="nv-btn">Sincronizar agora</span></div></>;
    case 'animacoes': return <><div className="nv-tabbar"><span><House />Hoje</span><span><Utensils />Comer</span><span data-on><Dumbbell />Treino</span><span><Users />Frangada</span><span><TrendingUp />Evolução</span><span><User />Perfil</span></div><div className="nv-hint"><Sparkles /> A pílula desliza pra aba que você tocou.</div></>;
    case 'segurar-confirmar': return <><div className="nv-item"><b>Treino de hoje</b><span>em andamento</span></div><div className="nv-hold"><span /><b><Hand /> Segure pra descartar</b></div><p className="nv-small">Soltou antes de encher? Cancelou, nada se perde.</p></>;
    case 'salvar-rotina': return <><div className="nv-item"><b>Supino na máquina</b><span>trocou no treino</span></div><div className="nv-hint"><span>Guardar essa mudança na rotina?</span><div className="nv-row2"><span className="nv-btn nv-main">Salvar na rotina</span><span className="nv-btn">Só hoje</span></div></div></>;
    case 'catalogo-completo': return <><div className="nv-field"><Search />voador</div><div className="nv-item"><ExerciseThumb exercise={ex('supino-reto-barra')} /><b>Voador (pec deck)</b><span>foto + passo a passo</span></div><div className="nv-item"><BookOpen /><b>Mais de 980 exercícios</b><span>todos com imagem</span></div></>;
    case 'amigos': return <><div className="nv-item"><AtSign /><b>@seuapelido</b><span>seu perfil social</span></div><div className="nv-item"><Users /><b>Pedido de amizade</b><span>você aceita ou não</span></div><div className="nv-hint">Só amigo aceito vê seu feed. Peso e dieta nunca aparecem.</div></>;
    case 'frangada': return <><div className="nv-item"><Trophy /><b>Desafio 21 dias</b><span>grupo por código</span></div><div className="nv-grid">{[['Você', '75% da meta'], ['Amigo', '50% da meta']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-row2"><span className="nv-btn nv-main">Check-in de hoje</span><span className="nv-btn">Descanso conta</span></div></>;
    case 'frases-rael': return <><div className="nv-item nv-card"><Laugh /><b>Check-in feito, desculpa desempregada.</b><span>frase do Rael</span></div><div className="nv-row2"><span className="nv-btn">Frango!</span><span className="nv-btn">Respeito</span><span className="nv-btn">O sofá chorou</span></div></>;
    case 'frangada-ritmo': return <><div className="nv-grid">{[['Ritmo', 'recuperável'], ['Faltam', '2 treinos em 4 dias']].map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><div className="nv-item"><Award /><b>Conquista: metade da meta</b><span>selinho no ranking</span></div></>;
    case 'foto-prova': return <><div className="nv-row2"><span className="nv-btn"><Camera />Foto de prova</span><span className="nv-btn nv-main">+2 pts</span></div><div className="nv-item"><Check /><b>Check-in de treino feito</b><span>só o grupo vê</span></div><p className="nv-small">Sem GPS, sem metadados: a foto é refeita no aparelho.</p></>;
    case 'desafio-rael': return <><div className="nv-item nv-card"><Sparkles /><b>Desafio do Rael desta semana</b><span>pronto em um toque</span></div><div className="nv-row2"><span className="nv-btn nv-main">Criar desafio</span><span className="nv-btn">Mandar convite</span></div></>;
    case 'frangada-aba': return <><div className="nv-tabbar"><span><House />Hoje</span><span><Utensils />Comer</span><span><Dumbbell />Treino</span><span data-on><Users />Frangada</span><span><TrendingUp />Evolução</span><span><User />Perfil</span></div><div className="nv-row2"><span className="nv-btn nv-on">Feed</span><span className="nv-btn">Grupos</span><span className="nv-btn">Ranking</span><span className="nv-btn">Amigos</span></div></>;
    default: return <div className="nv-item nv-card"><Sparkles /><b>Novidade do Rael</b></div>;
  }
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
  const close = () => setSeen(NOVIDADES_VERSAO);
  const novidades = novidadesNovas(seen);
  const item = step >= 0 ? novidades[step] : undefined;
  const rael = getRaelImage(item ? 'feliz' : 'acenando');
  return <Dialog.Root open={state === 'mostrar'} onOpenChange={v => { if (!v) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="e-overlay" />
      <Dialog.Content className="e-pop novidades" aria-describedby="novidades-texto">
        <div className="e-pop-head"><span className="nv-count">{item ? `Novidade ${step + 1} de ${novidades.length}` : 'Novidades'}</span><Dialog.Close className="e-pop-x" aria-label="Fechar novidades"><X /></Dialog.Close></div>
        {!item ? <div className="nv-intro">
          <img src={rael.src} alt="Rael acenando" width={140} height={140} />
          <Dialog.Title>Tem coisa nova no Frangômetro</Dialog.Title>
          <p id="novidades-texto">Fala! Dei uma turbinada aqui: {novidades.length === 1 ? 'tem 1 novidade' : `são ${novidades.length} novidades`}. Te mostro rapidinho?</p>
          <Button variant="app" size="touch" className="e-wide" onClick={() => setStep(0)}>Bora ver</Button>
          <Button variant="tool" size="touch" className="e-wide" onClick={close}>Agora não</Button>
        </div> : <div className="nv-slide" key={item.id}>
          <div className="nv-screen" aria-hidden><Tela id={item.id} /></div>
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
