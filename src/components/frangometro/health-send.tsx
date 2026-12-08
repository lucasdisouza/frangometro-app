import { useEffect, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Workout } from './complete-data';
import { useLocalState } from './local-state';
import { usePrivateAccess } from './use-private-access';
import { HEALTH_SHORTCUT_NAME, healthKcal, healthMinutes, healthReturn, healthShortcutUrl } from '@/lib/health-shortcut-rules';

// DESLIGADO por padrão (26/11): o Atalho do iOS falhou no aparelho do Lucas e não dá para provar que grava no Saúde.
// Para religar em testes: localStorage 'frangometro:health-shortcut' = 'on'.
export function healthShortcutEnabled(): boolean {
  try { return localStorage.getItem('frangometro:health-shortcut') === 'on'; } catch { return false; }
}

// Envia o treino ao app Saúde do iPhone (aparece no Fitness) pelo Atalho "Frangometro Saude". O app não sabe se o Atalho rodou:
// guarda só que abriu o Atalho e avisa antes de repetir, para não duplicar.
export function HealthSend({ workout }: { workout: Workout }) {
  const [sent, setSent] = useLocalState<Record<string, number>>('health-sync', {});
  const allowed = usePrivateAccess() && healthShortcutEnabled();
  const [failed] = useState<Record<string, true>>(() => {
    try { return JSON.parse(sessionStorage.getItem('frangometro:health-failed') ?? '{}'); } catch { return {}; }
  });
  const url = healthShortcutUrl(workout, { origin: typeof window === 'undefined' ? '' : window.location.origin });
  if (!allowed || !url) return null;
  const done = sent[workout.id];
  const open = () => {
    if (done && !window.confirm('Você já enviou este treino ao Saúde. Enviar de novo pode duplicar no Fitness. Enviar mesmo assim?')) return;
    window.location.href = url;
  };
  return <div className="health-send">
    <Button variant="tool" size="touch" className="e-wide e-outline" onClick={open}><HeartPulse />{done ? 'Enviar ao Saúde de novo' : 'Enviar ao Saúde'}</Button>
    <p className="strava-sent">{done ? 'Gravado no Saúde (o Atalho avisou que terminou). ' : failed[workout.id] ? 'Não consegui gravar no Saúde. Seu treino continua salvo no Strava. Veja "Deu erro?" abaixo. ' : ''}{healthMinutes(workout)} min · ~{healthKcal(workout)} kcal (estimativa)</p>
    <details className="health-guide">
      <summary>Primeira vez? Crie o Atalho (1 minuto)</summary>
      <ol>
        <li>App Atalhos &gt; <b>+</b>. Nome: <b>{HEALTH_SHORTCUT_NAME}</b> (sem acento).</li>
        <li>Ações, nesta ordem: <b>Obter números da Entrada</b>, <b>Calcular</b> (Números × 5), <b>Registrar Treino</b>: tipo Treino de força tradicional, Duração = <b>Números</b> (minutos), Calorias = <b>Resultado do cálculo</b>, Distância vazia.</li>
        <li>Toque em Enviar ao Saúde aqui e, quando o iPhone pedir, <b>permita</b> gravar no Saúde.</li>
      </ol>
      <small>O treino entra com o horário de agora. Se vai contar nos anéis do Fitness depende das calorias ativas: não confirmado.</small>
    </details>
    <details className="health-guide">
      <summary>Deu erro?</summary>
      <ol>
        <li>Duração tem que ser a variável <b>Números</b> (número), não "Entrada do Atalho" (texto).</li>
        <li>Permissão: Ajustes &gt; Saúde &gt; Acesso a Dados &gt; Atalhos, ligue Exercício e Energia Ativa.</li>
      </ol>
    </details>
  </div>;
}

// Montado no app inteiro: quando o Atalho volta (?health=ok|erro), guarda o resultado e avisa com sinceridade.
export function HealthReturn({ notify }: { notify: (text: string) => void }) {
  const [, setSent] = useLocalState<Record<string, number>>('health-sync', {});
  useEffect(() => {
    const back = healthReturn(window.location.search);
    if (!back) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (back.status === 'ok') { setSent(cur => ({ ...cur, [back.id]: Date.now() })); notify('Treino gravado no Saúde.'); return; }
    try { const cur = JSON.parse(sessionStorage.getItem('frangometro:health-failed') ?? '{}'); sessionStorage.setItem('frangometro:health-failed', JSON.stringify({ ...cur, [back.id]: true })); } catch { /* sem armazenamento */ }
    notify('Não consegui gravar no Saúde. O treino continua salvo no Strava.');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
