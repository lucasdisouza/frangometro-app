import { useState } from 'react';
import { Tabs } from './electric-parts';
import { Check, Dumbbell, Percent, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InfoText } from './info-text';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { bodyGoalProgress, bodyMetricConfigs, bodySeries, bodyValueProblem, type BodyGoalsDoc, type BodyMetricKey } from './body-goal-rules';
import { calculateTargets, decimalValue, estimateDisclaimer, syncTargets, targetKeys, type Targets } from './personal-target-rules';
import { useDayBalance } from './use-day-balance';
import { mealsForDate } from './meal-record-rules';
import { dayLabel } from './day-labels';

const icons = { weight: Scale, fat: Percent, lean: Dumbbell } as const;
const keys: BodyMetricKey[] = ['weight', 'fat', 'lean'];
const format = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

type PendingWeight = {
 current: number;
 target: number;
 nextDoc: BodyGoalsDoc;
 before: number | null;
 after: number | null;
};

export function BodyGoals() {
 const c = useComplete();
 const s = useFrango();
 const j = useJournal();
 const [editing, setEditing] = useState<BodyMetricKey | null>(null);
 const [selected, setSelected] = useState<BodyMetricKey>('weight');
 const [currentText, setCurrentText] = useState('');
 const [targetText, setTargetText] = useState('');
 const [error, setError] = useState('');
 const [pending, setPending] = useState<PendingWeight | null>(null);

 const meals = mealsForDate(s.allMeals.filter(meal => !meal.id?.startsWith('demo-')), s.selectedDate, c.today);
 const balance = useDayBalance();

 function targetFor(kind: BodyMetricKey) {
  if (kind === 'weight') return c.baseData.targetWeight;
  return kind === 'fat' ? c.bodyGoals.fatTarget : c.bodyGoals.leanTarget;
 }

 function seriesFor(kind: BodyMetricKey) {
  return bodySeries(j.records, kind);
 }

 function latestFor(kind: BodyMetricKey) {
  const series = seriesFor(kind);
  return series.at(-1) ?? (kind === 'weight' && s.weight > 0 ? { value: s.weight, at: '' } : null);
 }

 function begin(kind: BodyMetricKey) {
  const latest = latestFor(kind);
  const target = targetFor(kind);
  setEditing(kind);
  setCurrentText(latest ? String(latest.value).replace('.', ',') : '');
  setTargetText(target === null ? '' : String(target).replace('.', ','));
  setError('');
  setPending(null);
 }

 function spentWith(weight: number) {
  try { return Math.round(calculateTargets({ ...c.baseData, weight }).total); } catch { return null; }
 }

 function commit(kind: BodyMetricKey, current: number, target: number, nextDoc: BodyGoalsDoc, recordCurrent: boolean) {
  c.setBodyGoals(nextDoc);
  if (kind === 'weight') {
   c.setBaseData({ ...c.baseData, targetWeight: target, ...(recordCurrent ? { weight: current } : {}) });
   if (recordCurrent) {
    s.setWeight(current, new Date().toISOString());
    // Mesmo toque confirma o peso nos dados base e recalcula as metas (manuais preservadas).
    try { const calc = calculateTargets({ ...c.baseData, targetWeight: target, weight: current }); const profileNow = Object.fromEntries(targetKeys.map(k => [k, c.profile[k]])) as Targets; const targets = syncTargets(calc.targets, profileNow, c.targetManual); c.setProfile({ ...c.profile, ...targets }); c.setTargetHistory(v => [...v, { at: new Date().toISOString(), targets, source: 'Peso atualizado · Metas do corpo' }]); } catch { /* dados base incompletos: metas ficam como estão */ }
   }
  } else if (recordCurrent) {
   j.record('metric', bodyMetricConfigs[kind].label, current, bodyMetricConfigs[kind].unit, { details: kind === 'fat' ? 'body-fat' : 'lean-mass' });
  }
  setPending(null);
  setEditing(null);
  setError('');
  s.setNotice(`${bodyMetricConfigs[kind].label} atualizado. Seu progresso continua guardado.`);
 }

 function save() {
  if (!editing) return;
  const current = decimalValue(currentText);
  const target = decimalValue(targetText);
  if (current === null || target === null) { setError('Preencha o valor atual e o objetivo.'); return; }
  const currentProblem = bodyValueProblem(editing, current);
  const targetProblem = bodyValueProblem(editing, target);
  if (currentProblem || targetProblem) { setError(currentProblem ?? targetProblem ?? ''); return; }
  if (editing === 'lean') {
   const weight = latestFor('weight')?.value;
   if (weight && current > weight) { setError('Massa magra não pode ser maior que o peso corporal.'); return; }
  }

  const series = seriesFor(editing);
  const latest = latestFor(editing);
  const recordCurrent = latest?.value !== current;
  const previousTarget = targetFor(editing);
  const existingStart = c.bodyGoals.starts[editing];
  const start = existingStart ?? (previousTarget !== null && series[0]
   ? series[0]
   : { value: current, at: recordCurrent || !latest?.at ? new Date().toISOString() : latest.at });
  const nextDoc: BodyGoalsDoc = { ...c.bodyGoals, starts: { ...c.bodyGoals.starts, [editing]: start } };
  if (editing === 'fat') nextDoc.fatTarget = target;
  if (editing === 'lean') nextDoc.leanTarget = target;

  if (editing === 'weight' && recordCurrent) {
   setPending({ current, target, nextDoc, before: c.baseData.weight === null ? null : spentWith(c.baseData.weight), after: spentWith(current) });
   return;
  }
  commit(editing, current, target, nextDoc, recordCurrent);
 }

 return <div className="body-goals-screen">
  <p className="e-muted">Acompanhe seu caminho sem transformar o corpo em cobrança. Os registros são seus; nenhum valor é estimado ou inventado.</p>
  <section className="body-goals-balance" aria-label="Balanço de hoje">
   <span>Ingerido<strong>{format(balance.ingested)} <small>kcal</small></strong></span>
   <span>Gasto (basal + treino)<strong>{balance.spent === null ? '—' : format(balance.spent)} <small>kcal</small></strong></span>
   <span>Saldo<strong>{balance.balance === null ? '—' : `${balance.balance > 0 ? '+' : ''}${format(balance.balance)}`} <small>kcal</small></strong></span>
  </section>
  <InfoText>O peso confirmado atualiza dados base, gasto do balanço e metas calculadas. Meta ajustada à mão continua valendo.</InfoText>
  <Tabs options={keys.map(kind => bodyMetricConfigs[kind].label)} value={bodyMetricConfigs[selected].label} change={label => { const kind = keys.find(key => bodyMetricConfigs[key].label === label); if (kind) { setSelected(kind); setEditing(null); setPending(null); setError(''); } }}/>
  <div className="body-goal-list">
   {[selected].map(kind => {
    const config = bodyMetricConfigs[kind];
    const Icon = icons[kind];
    const series = seriesFor(kind);
    const latest = latestFor(kind);
    const target = targetFor(kind);
    const start = c.bodyGoals.starts[kind] ?? series[0] ?? null;
    const progress = bodyGoalProgress(start?.value ?? null, latest?.value ?? null, target);
    return <section className="body-goal-card" key={kind} data-metric={kind}>
     <div className="body-goal-head"><Icon/><h3>{config.label}</h3><Button variant="tool" size="touch" className="e-outline" onClick={() => begin(kind)}>{latest || target !== null ? 'Editar' : 'Definir'}</Button></div>
     <div className="body-goal-values">
      <span>Atual<strong>{latest ? `${format(latest.value)} ${config.unit}` : '—'}</strong></span>
      <span>Objetivo<strong>{target === null ? '—' : `${format(target)} ${config.unit}`}</strong></span>
     </div>
     <progress className="body-goal-progress" max={100} value={progress?.percent ?? 0} aria-label={`Progresso de ${config.label}`}/>
     <p className="body-goal-progress-label">{progress ? `${progress.percent}% do caminho · faltam ${format(progress.remaining)} ${config.unit}` : 'Defina valor atual e objetivo para começar.'}</p>
     {editing === kind && !pending && <div className="body-goal-editor">
      <div className="c-form-grid">
       <label className="e-field">Atual · {config.unit}<input aria-label={`${config.label} atual`} inputMode="decimal" value={currentText} onChange={event => setCurrentText(event.target.value)}/></label>
       <label className="e-field">Objetivo · {config.unit}<input aria-label={`Objetivo de ${config.label.toLowerCase()}`} inputMode="decimal" value={targetText} onChange={event => setTargetText(event.target.value)}/></label>
      </div>
      {error && <p className="e-auth-error" role="alert">{error}</p>}
      <Button variant="app" size="touch" className="e-wide" onClick={save}><Check/>Revisar e salvar</Button>
      <Button variant="tool" size="touch" className="e-wide" onClick={() => { setEditing(null); setError(''); }}>Cancelar</Button>
     </div>}
     {editing === 'weight' && kind === 'weight' && pending && <div className="body-goal-confirmation">
      <h4>Confirmar novo peso?</h4>
      <p>Peso: {format(latest?.value ?? pending.current)} → {format(pending.current)} kg</p>
      <p>Gasto estimado: {pending.before === null || pending.after === null ? 'complete os dados base para calcular' : `${format(pending.before)} → ${format(pending.after)} kcal/dia`}</p>
      <p>Balanço e metas calculadas serão atualizados com esse peso. Meta ajustada à mão continua valendo.</p>
      <Button variant="app" size="touch" className="e-wide" onClick={() => commit('weight', pending.current, pending.target, pending.nextDoc, true)}>Confirmar e atualizar tudo</Button>
      <Button variant="tool" size="touch" className="e-wide" onClick={() => setPending(null)}>Voltar</Button>
     </div>}
     {series.length > 0 && <details className="body-goal-history"><summary>Últimos registros</summary>{series.slice(-3).reverse().map((entry, index) => <p key={`${entry.at}-${index}`}><strong>{format(entry.value)} {config.unit}</strong><span>{dayLabel(entry.at)}</span></p>)}</details>}
    </section>;
   })}
  </div>
  <InfoText>{estimateDisclaimer} Gordura e massa magra dependem do método de medição; compare medidas feitas nas mesmas condições.</InfoText>
 </div>;
}
