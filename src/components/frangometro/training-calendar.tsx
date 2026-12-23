import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { calendarSummary, dateKey, monthDates, plannedRoutine, workoutDay } from './training-plan';
import { planWorkouts } from './plan-progress-rules';
import { Sheet } from './electric-parts';
import { dayLabel } from './day-labels';
import { useJournal } from './journal-state';
import { activitiesOn, activityDays, exerciseLine } from './day-activity';

/** Texto de cada estado: o mesmo na legenda, no resumo e na leitura de tela. */
export const CALENDAR_WORDS = { trained: 'Treinou', planned: 'Planejado', missed: 'Não fez', rest: 'Descanso', none: '' } as const;
const short = (name: string) => name.length > 8 ? `${name.slice(0, 7)}…` : name;

/** Desenho de cada estado (igual na legenda e nas casas do mês). */
function Swatch({ k }: { k: 'trained' | 'planned' | 'missed' | 'activity' | 'today' }) {
  return <i className="tcal-swatch" data-k={k} aria-hidden="true">{k === 'trained' ? <Check /> : k === 'missed' ? <X /> : null}</i>;
}

/** Calendário único de treinos: Treino > Plano. Semana começa na segunda. */
export function TrainingCalendar() {
  const c = useComplete(); const j = useJournal();
  const acts = activityDays(j.records); const activeSet = new Set(Object.keys(acts));
  const [month, setMonth] = useState(() => c.today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<'primary' | 'secondary'>('primary');
  const plan = view === 'secondary' ? c.secondaryPlan : c.plan;
  const setPlan = view === 'secondary' ? c.setSecondaryPlan : c.setPlan;
  const history = planWorkouts(c.history, view);
  const dates = monthDates(month);
  const first = new Date(`${month}-01T12:00:00`);
  const offset = (first.getDay() + 6) % 7;
  const summary = calendarSummary(plan, history, c.routines, dates, c.today, activeSet);
  const shift = (delta: number) => { const d = new Date(`${month}-01T12:00:00`); d.setMonth(d.getMonth() + delta); setMonth(dateKey(d).slice(0, 7)); };
  const sel = selected ? workoutDay(plan, history, c.routines, selected, c.today, activeSet) : null;
  const active = selected ? plannedRoutine(plan, selected) : '';
  const custom = selected ? Object.hasOwn(plan.exceptions, selected) : false;
  const choose = (id: string | null) => {
    if (!selected) return;
    const exceptions = { ...plan.exceptions };
    if (id === null) delete exceptions[selected]; else exceptions[selected] = id;
    setPlan({ ...plan, exceptions });
  };
  return <section className="tcal" aria-label="Calendário de treinos">
    <header className="tcal-head">
      <Button variant="tool" size="touch" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft /></Button>
      <strong>{first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</strong>
      <Button variant="tool" size="touch" aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight /></Button>
    </header>
    {c.profile.taf && <div className="tcal-plans" role="group" aria-label="Qual plano">
      <Button variant="tool" size="touch" aria-pressed={view === 'primary'} onClick={() => setView('primary')}>Principal</Button>
      <Button variant="tool" size="touch" aria-pressed={view === 'secondary'} onClick={() => setView('secondary')}>Complementar</Button>
    </div>}
    <ul className="tcal-legend" aria-label="Legenda">
      <li><Swatch k="trained" />Treinou <b>{summary.trained}</b></li>
      <li><Swatch k="planned" />Planejado <b>{summary.planned}</b></li>
      <li><Swatch k="missed" />Não fez <b>{summary.missed}</b></li>
      <li><Swatch k="activity" />Atividade</li>
      <li><Swatch k="today" />Hoje</li>
    </ul>
    <div className="tcal-grid" role="grid">
      {['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].map(d => <span key={d} className="tcal-dow">{d}</span>)}
      {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
      {dates.map(date => {
        const d = workoutDay(plan, history, c.routines, date, c.today, activeSet);
        const act = acts[date];
        // Treino feito > treino planejado do dia > atividade avulsa (ponto já marca a atividade).
        const name = d.done.length ? d.done.map(w => w.name).join(' + ') : (d.status === 'planned' || d.status === 'missed') ? d.routine?.name ?? '' : act?.[0]?.name ?? d.routine?.name ?? '';
        const label = d.status === 'rest' && !act ? 'descanso' : name;
        const spoken = [CALENDAR_WORDS[d.status], name, act ? 'atividade' : ''].filter(Boolean).join(' · ');
        return <button type="button" key={date} className="tcal-day" data-status={d.status} data-today={date === c.today} data-act={!!act}
          aria-label={`${dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long' }, c.today)}${spoken ? ` · ${spoken}` : ''}`} onClick={() => setSelected(date)}>
          <span className="tcal-top">{d.status === 'trained' && <Check className="tcal-mark" aria-hidden="true" />}{d.status === 'missed' && <X className="tcal-mark" aria-hidden="true" />}<span className="tcal-n">{Number(date.slice(8))}</span></span>
          <small>{short(label)}</small>
          {act && <i className="tcal-dot" aria-hidden="true" />}
        </button>;
      })}
    </div>
    <p className="tcal-hint">Toque num dia para ver o que rolou ou mudar o treino dele.</p>
    <Sheet title={selected ? dayLabel(selected, { weekday: 'short', day: 'numeric', month: 'short' }, c.today) : ''} open={!!selected} close={() => setSelected(null)}>
      {sel && selected && <div className="tcal-sheet">
        <h3>O que rolou</h3>
        {(() => { const list = activitiesOn(j.records, c.history, selected); return list.length
          ? <ul className="part-detail-list">{list.map(e => <li key={e.id}><span><strong>{e.name}</strong><small>{exerciseLine(e, c.baseData.weight)}</small></span><b>{e.source}</b></li>)}</ul>
          : <p className="e-muted">Nada registrado neste dia.</p>; })()}
        <h3>Treino deste dia</h3>
        <div className="tcal-choices" role="group" aria-label="Treino deste dia">
          {c.routines.map(r => <Button key={r.id} variant="tool" size="touch" aria-pressed={active === r.id} onClick={() => choose(r.id)}>{r.name}</Button>)}
          <Button variant="tool" size="touch" aria-pressed={active === 'rest'} onClick={() => choose('rest')}>Descanso</Button>
        </div>
        {custom && <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => choose(null)}>Voltar ao normal da semana</Button>}
      </div>}
    </Sheet>
  </section>;
}
