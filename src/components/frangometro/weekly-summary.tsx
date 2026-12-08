import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { deviceGemini } from './gemini-device';
import { useGeminiKey } from './gemini-settings';
import { getRaelImage } from './rael-images';
import { hasWeek, weekPrompt, weekSchema, weekStats } from './weekly-summary-rules';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const hours = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;

export function WeeklySummary() {
  const c = useComplete(); const s = useFrango(); const j = useJournal(); const key = useGeminiKey();
  const stats = weekStats(c.history, s.allMeals, j.records, c.profile);
  const [text, setText] = useState<{ linhas: string[]; ajuste: string } | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function ask() {
    setBusy(true); setError('');
    try { const p = weekSchema.safeParse(await deviceGemini(weekPrompt(stats, c.profile.name || 'você'))); if (p.success) setText(p.data); else setError('Não consegui montar o resumo agora. Tente de novo.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não deu agora.'); }
    setBusy(false);
  }
  const rael = getRaelImage('pensando');
  const rows: [string, string][] = [
    ['Treinos', `${stats.treinos}${stats.treinosAntes || stats.treinos ? ` (semana passada: ${stats.treinosAntes})` : ''}`],
    ['Volume', stats.volume ? `${fmt(stats.volume)} kg` : '—'],
    ['Calorias por dia', stats.kcalMedia !== null ? `${fmt(stats.kcalMedia)} de ${fmt(stats.kcalMeta)} kcal` : '—'],
    ['Proteína por dia', stats.protMedia !== null ? `${stats.protMedia} de ${stats.protMeta} g` : '—'],
    ['Água por dia', stats.aguaMedia !== null ? `${fmt(stats.aguaMedia)} de ${fmt(stats.aguaMeta)} ml` : '—'],
    ['Sono médio', stats.sonoMedio !== null ? hours(stats.sonoMedio) : '—'],
    ['Peso', stats.pesoDelta !== null ? `${stats.pesoDelta > 0 ? '+' : ''}${stats.pesoDelta.toLocaleString('pt-BR')} kg` : '—'],
  ];
  return <section className="weekly-summary" aria-label="Resumo da semana">
    <header><img src={rael.src} alt="" width={56} height={56} /><div><h2>Resumo da semana</h2><small>Últimos 7 dias</small></div></header>
    {!hasWeek(stats) ? <p className="e-muted">Ainda não tem registro nesta semana. Lança um treino ou uma refeição e eu te conto como foi.</p> : <>
      <dl className="weekly-numbers">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="e-muted weekly-note">Calorias e proteína contam só os dias com 2 ou mais refeições lançadas.</p>
      {text && <div className="weekly-rael" role="status">{text.linhas.map((l, i) => <p key={i}>{l}</p>)}<p className="weekly-tip"><strong>Pra próxima semana:</strong> {text.ajuste}</p></div>}
      {error && <p role="alert">{error}</p>}
      {key ? <Button variant="tool" size="touch" className="e-outline e-wide" disabled={busy} onClick={ask}><Sparkles />{busy ? 'O Rael está lendo sua semana…' : text ? 'Pedir outro resumo' : 'Rael, como foi minha semana?'}</Button>
        : <p className="e-muted">Ligue a IA em Perfil para o Rael comentar a semana e sugerir um ajuste.</p>}
    </>}
  </section>;
}
