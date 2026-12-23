import { useEffect, useState, type MutableRefObject } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { REST, REST_NAME, scheduleDirty, sequencePlan, weekFromPlan, weekdayNames, weeklyPlan } from './onboarding-schedule-rules';

type Mode = 'semana' | 'sequencia';
/** Montar a semana: um caminho só (Treino e primeiros passos). Duas abas: dias da semana ou sequência que se repete. */
export function ScheduleEditor({ secondary = false, commitRef }: { secondary?: boolean; commitRef?: MutableRefObject<(() => boolean) | null> }) {
  const c = useComplete(); const s = useFrango();
  const plan = secondary ? c.secondaryPlan : c.plan;
  const setPlan = secondary ? c.setSecondaryPlan : c.setPlan;
  const isSequence = plan.days.length > 0 && plan.days.length !== 7;
  const [mode, setMode] = useState<Mode>(isSequence ? 'sequencia' : 'semana');
  const [week, setWeek] = useState<string[]>(() => weekFromPlan(plan));
  const [seq, setSeq] = useState<string[]>(() => isSequence ? plan.days.map(v => v || REST) : []);
  const [error, setError] = useState(''); const [saved, setSaved] = useState(false);
  if (!c.routines.length) return <p className="ob-sub">Crie ao menos uma rotina primeiro (Treino &gt; Rotinas). Depois volte aqui para dizer em que dias treina.</p>;
  const touch = () => { setSaved(false); setError(''); };
  const options = (withRest: boolean) => <>{withRest && <option value="">{REST_NAME}</option>}{c.routines.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}{!withRest && <option value={REST}>{REST_NAME}</option>}</>;
  const commit = () => {
    const next = mode === 'semana' ? weeklyPlan(plan, c.today, week) : sequencePlan(plan, c.today, seq);
    if (!next) { setError(mode === 'semana' ? 'Escolha um treino em pelo menos um dia.' : 'Adicione pelo menos um dia de treino.'); return false; }
    setPlan(next); setSaved(true); setError(''); s.setNotice('Semana salva. O calendário já mudou.');
    return true;
  };
  // Quem avança de tela (onboarding) salva a agenda mexida em vez de perder em silêncio.
  // Sem nada mexido, ou sem nenhum treino escolhido, avançar é pular de propósito: libera.
  useEffect(() => {
    if (!commitRef) return;
    commitRef.current = () => {
      if (!scheduleDirty(plan, c.today, mode, week, seq)) return true;
      const hasTraining = mode === 'semana' ? week.some(Boolean) : seq.some(id => id && id !== REST);
      return hasTraining ? commit() : true;
    };
    return () => { commitRef.current = null; };
  });
  return <div className="ob-schedule sched">
    <div className="ob-modes" role="tablist" aria-label="Como montar">{([['semana', 'Dias da semana'], ['sequencia', 'Sequência']] as [Mode, string][]).map(([m, l]) =>
      <button key={m} type="button" role="tab" aria-selected={mode === m} className="ob-mode" data-active={mode === m} onClick={() => { setMode(m); touch(); }}>{l}</button>)}</div>
    {mode === 'semana' && <>
      <p className="e-muted sched-help">Escolha o treino de cada dia. Deixe em Descanso os dias sem treino: descanso não penaliza. Repete toda semana.</p>
      <div className="ob-week">{weekdayNames.map((d, i) => <label key={d} className="ob-week-row"><span>{d}</span>
        <select aria-label={d} value={week[i] ?? ''} onChange={e => { setWeek(week.map((v, j) => j === i ? e.target.value : v)); touch(); }}>{options(true)}</select></label>)}</div>
    </>}
    {mode === 'sequencia' && <>
      <p className="e-muted sched-help">Monte a ordem, como Push, Pull, Legs, Descanso. Ela se repete sozinha e recomeça hoje.</p>
      <ol className="sched-seq">{seq.map((id, i) => <li key={i}><span className="sched-n">Dia {i + 1}</span>
        <select aria-label={`Dia ${i + 1}`} value={id} onChange={e => { setSeq(seq.map((v, j) => j === i ? e.target.value : v)); touch(); }}>{options(false)}</select>
        <Button variant="tool" size="touch" aria-label={`Tirar o dia ${i + 1}`} onClick={() => { setSeq(seq.filter((_, j) => j !== i)); touch(); }}><Trash2 /></Button></li>)}</ol>
      <div className="sched-add">
        <Button variant="tool" size="touch" className="e-outline keep-text" onClick={() => { setSeq([...seq, c.routines[0]!.id]); touch(); }}><Plus />Adicionar dia</Button>
        <Button variant="tool" size="touch" className="e-outline" onClick={() => { setSeq([...c.routines.map(r => r.id), REST]); touch(); }}>Usar minhas rotinas em ordem</Button>
      </div>
    </>}
    <p className="e-muted sched-help">Para mudar só um dia, toque nele no calendário.</p>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    {saved && <p role="status" className="e-auth-ok">Salvo.</p>}
    <Button variant="app" size="touch" className="e-wide sched-save" onClick={() => commit()}>Salvar</Button>
  </div>;
}
