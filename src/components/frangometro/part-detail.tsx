import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useStravaImport, useStravaRestore } from './strava-auto-import';
import { ActivityTools } from './activity-manage';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { useComplete } from './complete-state';
import { dateKey } from './training-plan';
import { activeMealSlots, belongsToSlot } from './meal-schedule';
import { activitiesOn, exerciseLine, activityStatus, ACTIVITY_GOAL_MIN } from './day-activity';
import { effectiveCalorieGoal, scorePartGoals, TRAINING_CREDIT_LABEL } from './meter-levels';
import { burnedKcal } from './daily-balance-rules';
import { uniqueWorkouts } from './workout-analysis';
import { hiddenStravaRecords } from './activity-edit-rules';
import { pl } from '@/lib/plural';
import { RaelEmpty } from './rael-empty';
import type { suppliedRaelImages } from './rael-images';

const EMPTY_IMAGE: Record<PartName, keyof typeof suppliedRaelImages> = { Calorias: 'comendo', Proteína: 'comendo', Água: 'bebendo-agua', Refeições: 'comendo', Atividade: 'correndo' };

// O que foi registrado em cada ponto do anel (no dia selecionado) + botão para adicionar.
export type PartName = keyof typeof scorePartGoals;
export const PART_ADD: Record<PartName, { open: string; label: string }> = {
  Calorias: { open: 'Refeição rápida', label: 'Adicionar novo' },
  Proteína: { open: 'Refeição rápida', label: 'Adicionar novo' },
  Atividade: { open: 'Atividade', label: 'Adicionar novo' },
  Água: { open: 'Água', label: 'Adicionar novo' },
  Refeições: { open: 'Refeição rápida', label: 'Adicionar novo' },
};
const hour = (iso?: string) => iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function PartDetail({ part, onAdd }: { part: PartName; onAdd: (open: string) => void }) {
  const s = useFrango(); const j = useJournal(); const c = useComplete();
  const date = s.selectedDate;
  const add = PART_ADD[part];
  let summary = ''; let rows: { key: string; title: string; meta: string; side?: string; tools?: string | undefined }[] = []; let empty = 'Nada registrado neste dia ainda.';
  if (part === 'Calorias' || part === 'Proteína') {
    const key = part === 'Calorias' ? 'calories' : 'protein';
    const total = s.meals.reduce((n, m) => n + (m[key] ?? 0), 0);
    const burned = part === 'Calorias' ? burnedKcal(j.records, uniqueWorkouts(c.history), at => dateKey(at), date, c.baseData.weight) : 0;
    const goal = part === 'Calorias' ? effectiveCalorieGoal(c.profile.calories, burned) : c.profile.protein; const unit = part === 'Calorias' ? 'kcal' : 'g';
    summary = `${fmt(total)} de ${fmt(goal)} ${unit}${burned > 0 ? ` · meta ${fmt(c.profile.calories)} + ${TRAINING_CREDIT_LABEL} do treino (${fmt(burned)} kcal líquidas)` : ''}`;
    rows = s.meals.filter(m => key === 'calories' || (m.protein ?? 0) > 0).map((m, i) => ({ key: m.id ?? String(i), title: m.name, meta: [m.time, m.detail].filter(Boolean).join(' · '), side: `${fmt(m[key] ?? 0)} ${unit}` }));
    empty = 'Nenhuma refeição neste dia ainda.';
  } else if (part === 'Água') {
    const list = j.records.filter(r => r.kind === 'water' && dateKey(r.at) === date).sort((a, b) => a.at.localeCompare(b.at));
    summary = `${fmt(s.water / 1000)} de ${fmt(c.profile.water / 1000)} L`;
    rows = list.map(r => ({ key: r.id, title: 'Água', meta: hour(r.at), side: `${fmt(r.value)} ${r.unit}` }));
    empty = 'Nenhum copo registrado neste dia.';
  } else if (part === 'Refeições') {
    const slots = activeMealSlots(j.slots);
    summary = `${slots.filter(sl => s.meals.some(m => belongsToSlot(m, sl))).length} de ${pl(slots.length,'refeição','refeições')}`;
    rows = slots.map(sl => { const meals = s.meals.filter(m => belongsToSlot(m, sl)); return { key: sl.id, title: sl.name, meta: meals.length ? meals.map(m => m.name).join(', ') : `sem registro · ${sl.time}`, side: meals.length ? `${fmt(meals.reduce((n, m) => n + m.calories, 0))} kcal` : '—' }; });
  } else {
    const list = activitiesOn(j.records, c.history, date);
    const minutes = list.reduce((n, e) => n + e.minutes, 0);
    const st = activityStatus(minutes, !c.plannedFor(date) || c.plannedFor(date) === 'rest');
    summary = st.reason === 'rest' && minutes < ACTIVITY_GOAL_MIN ? `Dia de descanso · conta cheio (${scorePartGoals.Atividade}/${scorePartGoals.Atividade}) · ${fmt(minutes)} min` : `${fmt(minutes)} min · meta ${ACTIVITY_GOAL_MIN} min`;
    rows = list.map(e => ({ key: e.id, title: e.name, meta: `${exerciseLine(e, c.baseData.weight)}`, side: e.source, tools: e.kind === 'activity' ? e.id : undefined }));
    empty = st.reason === 'rest' ? 'Hoje é descanso no seu plano: a atividade conta cheio mesmo sem registro. Se você se mexer, aparece aqui.' : 'Nenhuma atividade ou treino neste dia ainda.';
  }
  return <div className="part-detail">
    <p className="part-detail-sum"><strong>{summary}</strong></p>
    {rows.length ? <ul className="part-detail-list">{rows.map(r => <li key={r.key}><span><strong>{r.title}</strong>{r.meta && <small>{r.meta}</small>}</span>{r.side && <b>{r.side}</b>}{r.tools && <ActivityTools id={r.tools} name={r.title} />}</li>)}</ul> : <RaelEmpty image={EMPTY_IMAGE[part]}><p>{empty}</p></RaelEmpty>}
    {part === 'Atividade' && <StravaRefresh />}
    <Button asChild variant="app" size="touch" className="e-wide part-detail-add"><button type="button" onClick={() => onAdd(add.open)}><Plus aria-hidden="true" />{add.label}</button></Button>
  </div>;
}

/** Puxa agora as atividades do Strava e diz o resultado (ou o motivo real da falha), em vez de falhar em silêncio. */
function StravaRefresh() {
  const run = useStravaImport(); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setMsg('');
    const r = await run({ manual: true });
    setMsg(r.error ?? (r.added ? `${pl(r.added, 'atividade trazida', 'atividades trazidas')} do Strava.` : 'Strava em dia: nada novo para trazer.'));
    setBusy(false);
  }
  const j = useJournal(); const restore = useStravaRestore(); const hidden = hiddenStravaRecords(j.records as (typeof j.records[number] & { legacyId?: string })[]).slice(0, 5);
  async function back(id: string) { setBusy(true); setMsg(await restore(id)); setBusy(false); }
  return <>
    {hidden.length > 0 && <div className="part-detail-hidden"><p className="c-empty"><strong>Ocultas</strong> (o Strava não foi alterado)</p><ul className="part-detail-list">{hidden.map(r => <li key={r.id}><span><strong>{r.name}</strong><small>{new Date(r.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small></span><Button variant="tool" size="touch" disabled={busy} onClick={() => void back(r.id)}>Mostrar de novo</Button></li>)}</ul></div>}
    <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy} onClick={() => void go()}><RefreshCw aria-hidden="true" />{busy ? 'Buscando…' : 'Atualizar do Strava'}</Button>
    {msg && <p role="status" className="c-empty">{msg}</p>}
  </>;
}
