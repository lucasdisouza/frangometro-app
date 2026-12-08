import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Check, ChevronRight, Flag, Pencil, Plus, Sparkles, Target, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { Sheet, SectionTitle } from './electric-parts';
import { exerciseNames } from './exercise-match';
import { decimalValue, profileMeasureFields, profileMeasureLabel } from './personal-target-rules';
import { deviceGemini } from './gemini-device';
import { useGeminiKey } from './gemini-settings';
import type { Metric } from './journal-data';
import {
  activeGoals, focusGoal, goalRingText, addDays, addMonths, bestLift, bestReps, countLabels, currentValue, dayCountTarget, daysBetween, deadlinePresets, defaultPlan, goalPace,
  goalSentence, goalView, isBodyKind, isCumulative, kindInfo, newGoalGroups, newGoalProblem, normalizeGoal, planFromAi, planPrompt, sessionsIn, sports, sportOf, unitFor,
  type CountMode, type CustomMode, type DeadlineKind, type Goal, type GoalData, type GoalView, type SportId,
} from './goal-rules';

type NewKind = DeadlineKind | 'custom';
const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const br = (key: string) => key.split('-').reverse().join('/');
const isDayCountKind = (k: NewKind) => k === 'protein_count' || k === 'calories_count' || k === 'water_count' || k === 'sleep_count';
/** Metas no formato novo (com prazo e plano). As antigas continuam aparecendo como estavam. */
export const isNewGoal = (g: Goal) => g.kind === 'custom' ? !!g.mode : !!g.kind && g.kind in kindInfo && (g.plan !== undefined || !(g.kind === 'weight' || g.kind === 'fat' || g.kind === 'lift'));

function Ring({ view, size }: { view: GoalView; size?: number }) {
  const r = 26, circ = 2 * Math.PI * r; const pct = Math.round(view.fraction * 100);
  return <svg className="goal-ring" style={size ? { width: size, height: size } : undefined} viewBox="0 0 64 64" role="img" aria-label={`${pct}% concluído`}><circle cx="32" cy="32" r={r} className="goal-ring-track" /><circle cx="32" cy="32" r={r} className="goal-ring-fill" strokeDasharray={`${circ * view.fraction} ${circ}`} transform="rotate(-90 32 32)" /><text x="32" y="37" textAnchor="middle">{pct}%</text></svg>;
}

/** Dados que as metas leem do app (peso, medidas, treinos, atividades, refeições, água, sono). */
export function useGoalData(): GoalData {
  const c = useComplete(); const s = useFrango(); const j = useJournal();
  const names = useMemo(() => exerciseNames(c.customExercises), [c.customExercises]);
  const metricNames = useMemo(() => new Map(j.metrics.map(m => [m.id, profileMeasureLabel(m)])), [j.metrics]);
  return useMemo(() => ({ records: j.records, workouts: c.history, meals: s.allMeals.filter(m => !m.id?.startsWith('demo-')), profile: c.profile, weightNow: s.weight || c.baseData.weight || null, exerciseNames: names, metricNames }), [j.records, c.history, s.allMeals, c.profile, s.weight, c.baseData.weight, names, metricNames]);
}
const sentenceOf = (g: Goal, d: GoalData) => goalSentence({ ...g, kind: g.kind ?? 'custom' }, d) || g.name;

function GoalCard({ g, v, d, onOpen }: { g: Goal; v: GoalView; d: GoalData; onOpen: () => void }) {
  const sentence = sentenceOf(g, d);
  return <button type="button" className="goal-card" data-status={v.status} onClick={onOpen} aria-label={`${sentence}. ${v.valueText}, ${v.statusLabel}. Abrir`}>
    <Ring view={v} />
    <div className="goal-main">
      <div className="goal-top"><strong>{v.title}</strong><span className="goal-pill" data-status={v.status}>{v.status === 'done' && <Check size={12} />}{v.statusLabel}</span></div>
      {sentence !== v.title && <p className="goal-sentence">{sentence}</p>}
      <p className="goal-value">{v.valueText}{v.period === 'week' && g.kind !== 'custom' ? ` ${v.unit}` : ''}</p>
      <p className="goal-left">{v.leftText}{v.periodText ? ` · ${v.periodText}` : ''}</p>
      {v.dots && <div className="goal-dots" aria-hidden="true">{v.dots.map((x, i) => <i key={i} data-hit={x.hit} data-today={x.today}>{x.label}</i>)}</div>}
    </div><ChevronRight className="goal-go" aria-hidden="true" />
  </button>;
}

// ── Formulário: o quê, quanto, até quando ──
type Form = {
  id: string | null; kind: NewKind; dir: 'down' | 'up'; amount: string; target: string; today: string; end: string; preset: string;
  exerciseId: string; metricKey: string; sport: SportId; count: CountMode; perWeek: number; hours: string; name: string; unit: string; mode: CustomMode;
};
const blank = (kind: NewKind): Form => ({ id: null, kind, dir: kind === 'weight' ? 'down' : 'up', amount: '', target: '', today: '', end: '', preset: '', exerciseId: '', metricKey: '', sport: 'treino', count: 'vezes', perWeek: 5, hours: '7', name: '', unit: '', mode: 'soma' });
const usesAmount = (k: NewKind) => k === 'weight' || k === 'lean' || k === 'measure';

function formFrom(g: Goal): Form {
  const k = (g.kind ?? 'custom') as NewKind; const start = g.startValue ?? null;
  return { ...blank(k), id: g.id, end: g.end, preset: g.end ? 'date' : '', today: start !== null ? String(start) : '', name: g.name, unit: g.unit, mode: g.mode ?? 'valor',
    dir: start !== null && g.target < start ? 'down' : 'up', amount: start !== null ? String(Math.round(Math.abs(g.target - start) * 10) / 10) : '', target: String(g.target),
    exerciseId: g.exerciseId ?? '', metricKey: g.metricId ? `id:${g.metricId}` : '', sport: g.sport ?? 'qualquer', count: g.count ?? 'vezes', perWeek: g.perWeek ?? 5, hours: String(g.hours ?? 7) };
}

function GoalForm({ initial, d, onSaved, onCancel }: { initial: Form; d: GoalData; onSaved: (g: Goal) => void; onCancel: () => void }) {
  const c = useComplete(); const j = useJournal();
  const [f, setF] = useState(initial); const [error, setError] = useState('');
  const set = (patch: Partial<Form>) => { setError(''); setF(v => ({ ...v, ...patch })); };
  const k = f.kind; const info = kindInfo[k]; const editing = !!f.id;
  const exerciseOptions = useMemo(() => { const ids = new Set<string>(); for (const w of c.history) for (const e of w.exercises) if (e.sets.some(x => x.done)) ids.add(e.id); return [...ids].map(id => ({ id, name: d.exerciseNames.get(id) ?? id })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); }, [c.history, d.exerciseNames]);
  // Medidas: as que você já acompanha + as do corpo que ainda não têm (viram acompanhamento ao salvar).
  const metricOptions = useMemo(() => [
    ...j.metrics.filter(m => !m.unit || m.unit === 'cm').map(m => ({ key: `id:${m.id}`, label: profileMeasureLabel(m) })),
    ...profileMeasureFields.filter(x => !j.metrics.some(m => m.name === x.name && m.side === x.side)).map(x => ({ key: `new:${x.name}:${x.side}`, label: profileMeasureLabel(x) })),
  ], [j.metrics]);
  const metricId = f.metricKey.startsWith('id:') ? f.metricKey.slice(3) : '';
  const unit = unitFor({ kind: k, count: f.count, unit: f.unit.trim() });
  // Ponto de partida: no editar é o salvo; no novo vem do seu registro quando existe.
  const probe: Goal = { id: 'x', name: '', target: 1, current: 0, unit, start: c.today, end: '', kind: k, metricId, exerciseId: f.exerciseId };
  const auto = !editing && (isBodyKind(k) || k === 'lift' || k === 'reps') && (k !== 'measure' || metricId) ? currentValue(probe, d, c.today) : null;
  const autoStart = auto !== null && (k === 'lift' || k === 'reps' ? auto > 0 : true) ? auto : null;
  const needsStart = isBodyKind(k) || k === 'lift' || k === 'reps' || (k === 'custom' && f.mode === 'valor');
  const startValue = !needsStart ? null : editing ? decimalValue(initial.today) : autoStart ?? decimalValue(f.today);
  const amount = decimalValue(f.amount);
  const target = usesAmount(k) ? (startValue !== null && amount !== null ? Math.round((startValue + (f.dir === 'down' ? -amount : amount)) * 10) / 10 : NaN)
    : isDayCountKind(k) ? (f.end ? dayCountTarget(f.perWeek, c.today, f.end) : NaN) : decimalValue(f.target) ?? NaN;
  const prev = c.goals.find(x => x.id === f.id);
  const draft: Goal & { kind: NewKind } = {
    id: f.id ?? 'novo', kind: k, name: k === 'custom' ? f.name.trim() : info.label, target, current: 0, unit, start: prev?.start ?? c.today, end: f.end,
    ...(startValue !== null ? { startValue } : {}),
    ...(k === 'lift' || k === 'reps' ? { exerciseId: f.exerciseId } : {}), ...(k === 'measure' ? { metricId: metricId || f.metricKey } : {}),
    ...(k === 'activity' ? { sport: f.sport, count: f.count } : {}), ...(isDayCountKind(k) ? { perWeek: f.perWeek } : {}),
    ...(k === 'sleep_count' ? { hours: decimalValue(f.hours) ?? NaN } : {}), ...(k === 'custom' ? { mode: f.mode } : {}),
  };
  const names = { exerciseNames: d.exerciseNames, metricNames: new Map([...(d.metricNames ?? []), ...metricOptions.map(o => [o.key, o.label] as [string, string])]) };
  const ready = Number.isFinite(target) && !!f.end;
  const sentence = ready ? goalSentence(draft, names) : '';
  const pace = ready ? goalPace(k, needsStart ? startValue : 0, target, prev?.start ?? c.today, f.end, unit) : null;
  const sp = sportOf(f.sport);
  const modes: CountMode[] = sp.distance ? ['vezes', 'km', 'min', 'km_once'] : ['vezes', 'min'];
  const showStart = needsStart && (k !== 'measure' || f.metricKey) && ((k !== 'lift' && k !== 'reps') || f.exerciseId);

  function save() {
    if (needsStart && startValue === null) return setError('Informe o valor de hoje.');
    const problem = newGoalProblem(draft, c.today);
    if (problem) return setError(problem);
    let g: Goal = draft;
    if (k === 'measure' && f.metricKey.startsWith('new:')) {
      // Medida nova: vira acompanhamento em Evolução › Medidas, e o valor de hoje vira o primeiro registro.
      const [, name = '', side = 'Sem lado'] = f.metricKey.split(':') as [string, string, Metric['side']];
      const m: Metric = { id: crypto.randomUUID(), name, side, unit: 'cm', period: 'Quinzenal', reminder: true };
      j.setMetrics([...j.metrics, m]);
      if (startValue !== null) j.record('metric', profileMeasureLabel(m), startValue, 'cm', { details: m.id });
      g = { ...g, metricId: m.id };
    }
    g = prev ? { ...g, id: prev.id, start: prev.start, ...(prev.log ? { log: prev.log } : {}), plan: prev.plan ?? [] } : { ...g, id: crypto.randomUUID(), plan: defaultPlan(g, pace?.text ?? '') };
    c.setGoals(prev ? c.goals.map(x => x.id === prev.id ? g : x) : [...c.goals, g]);
    onSaved(g);
  }

  return <form className="goal-form" onSubmit={e => { e.preventDefault(); save(); }}>
    <p className="goal-intro">{info.hint}.</p>

    <fieldset className="goal-step"><legend>O quê</legend>
      {k === 'measure' && <label className="e-field">Medida<select value={f.metricKey} disabled={editing} onChange={e => set({ metricKey: e.target.value, today: '' })}><option value="">Escolher…</option>{metricOptions.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</select></label>}
      {(k === 'lift' || k === 'reps') && <label className="e-field">Exercício<select value={f.exerciseId} disabled={editing} onChange={e => set({ exerciseId: e.target.value, today: '' })}><option value="">Escolher…</option>{exerciseOptions.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>{!exerciseOptions.length && <small>Termine um treino para o exercício aparecer aqui.</small>}</label>}
      {k === 'activity' && <>
        <div className="e-chips goal-chips" role="radiogroup" aria-label="Atividade">{sports.map(x => <button type="button" role="radio" aria-checked={f.sport === x.id} data-active={f.sport === x.id} key={x.id} disabled={editing} onClick={() => set({ sport: x.id, count: !x.distance && (f.count === 'km' || f.count === 'km_once') ? 'vezes' : f.count })}>{x.label}</button>)}</div>
        <div className="e-chips goal-chips" role="radiogroup" aria-label="Contar por">{modes.map(m => <button type="button" role="radio" aria-checked={f.count === m} data-active={f.count === m} key={m} disabled={editing} onClick={() => set({ count: m })}>{countLabels[m]}</button>)}</div></>}
      {k === 'custom' && <>
        <label className="e-field">O que você quer alcançar<input value={f.name} maxLength={40} placeholder="Ex.: Ler livros, Meditar, Prancha" onChange={e => set({ name: e.target.value })} /></label>
        <label className="e-field">Como mede<input value={f.unit} maxLength={14} placeholder="Ex.: livros, sessões, segundos" onChange={e => set({ unit: e.target.value })} /></label>
        <div className="e-chips goal-chips" role="radiogroup" aria-label="Como registra">{([['soma', 'Vou somando'], ['valor', 'Vale o último']] as const).map(([m, l]) => <button type="button" role="radio" aria-checked={f.mode === m} data-active={f.mode === m} key={m} disabled={editing} onClick={() => set({ mode: m })}>{l}</button>)}</div>
        <small className="goal-auto">{f.mode === 'soma' ? 'Cada registro soma. Ex.: +1 livro, +30 páginas.' : 'Vale o último valor registrado. Ex.: prancha em segundos.'}</small></>}
      {showStart && (editing || autoStart !== null
        ? <p className="goal-auto">{editing ? 'Ponto de partida' : 'Hoje'}: <strong>{fmt(startValue ?? 0)} {unit}</strong>{editing ? '' : ' · do seu registro'}</p>
        : <label className="e-field">Valor de hoje ({unit || 'número'})<input inputMode="decimal" value={f.today} onChange={e => set({ today: e.target.value })} /><small>É daqui que o progresso parte.</small></label>)}
    </fieldset>

    <fieldset className="goal-step"><legend>Quanto</legend>
      {usesAmount(k) ? <>
        <div className="e-chips goal-chips" role="radiogroup" aria-label="Sentido">{(['down', 'up'] as const).map(x => <button type="button" role="radio" aria-checked={f.dir === x} data-active={f.dir === x} key={x} onClick={() => set({ dir: x })}>{x === 'down' ? 'Perder' : 'Ganhar'}</button>)}</div>
        <label className="e-field">Quantos {unit}<input inputMode="decimal" value={f.amount} placeholder={k === 'measure' ? 'Ex.: 2' : 'Ex.: 5'} onChange={e => set({ amount: e.target.value })} /></label></>
      : isDayCountKind(k) ? <>
        {k === 'sleep_count' && <label className="e-field">Horas por noite<input inputMode="decimal" value={f.hours} onChange={e => set({ hours: e.target.value })} /></label>}
        <span className="e-label">{k === 'sleep_count' ? 'Noites por semana' : 'Dias por semana'}</span>
        <div className="e-chips goal-chips goal-days" role="radiogroup" aria-label="Dias por semana">{[1, 2, 3, 4, 5, 6, 7].map(n => <button type="button" role="radio" aria-checked={f.perWeek === n} data-active={f.perWeek === n} key={n} onClick={() => set({ perWeek: n })}>{n}</button>)}</div></>
      : <label className="e-field">{k === 'activity' ? (f.count === 'vezes' ? 'Quantas vezes até o prazo' : f.count === 'min' ? 'Quantos minutos no total' : f.count === 'km_once' ? 'Quantos km de uma vez' : 'Quantos km no total') : k === 'fat' ? 'Chegar a quantos %' : k === 'reps' ? 'Quantas repetições seguidas' : k === 'lift' ? 'Chegar a quantos kg' : `Chegar a quanto (${unit || 'número'})`}<input inputMode="decimal" value={f.target} onChange={e => set({ target: e.target.value })} /></label>}
    </fieldset>

    <fieldset className="goal-step"><legend>Até quando</legend>
      <div className="e-chips goal-chips">{deadlinePresets.map(p => { const end = 'days' in p ? addDays(c.today, p.days) : addMonths(c.today, p.months); return <button type="button" key={p.label} data-active={f.preset === p.label} onClick={() => set({ preset: p.label, end })}>{p.label}</button>; })}<button type="button" data-active={f.preset === 'date'} onClick={() => set({ preset: 'date', end: f.end || addMonths(c.today, 3) })}>Escolher data</button></div>
      {f.preset === 'date' && <input type="date" aria-label="Prazo" min={addDays(c.today, 1)} value={f.end} onChange={e => set({ end: e.target.value })} />}
    </fieldset>

    <section className="goal-preview" aria-live="polite">
      <span className="e-label">Sua meta</span>
      <strong>{sentence || 'Preencha quanto e até quando.'}</strong>
      {pace && <p>Ritmo: {pace.text} · {daysBetween(c.today, f.end)} dias</p>}
      {pace?.warning && <p className="goal-warning">{pace.warning}</p>}
      <small>Como acompanho: {info.source}.</small>
    </section>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    <Button variant="app" size="touch" type="submit" className="e-wide"><Check />{editing ? 'Salvar mudanças' : 'Criar objetivo'}</Button>
    <Button variant="tool" size="touch" type="button" className="e-wide" onClick={onCancel}>Cancelar</Button>
  </form>;
}

// ── Detalhe: progresso, ritmo, registro (meta livre) e plano de ação ──
function GoalDetail({ g, d, onEdit, onClose }: { g: Goal; d: GoalData; onEdit: () => void; onClose: () => void }) {
  const c = useComplete(); const key = useGeminiKey();
  const v = goalView(g, d, c.today); const fresh = isNewGoal(g);
  const [entry, setEntry] = useState(''); const [step, setStep] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [confirm, setConfirm] = useState(false);
  const update = (patch: Partial<Goal>) => c.setGoals(c.goals.map(x => x.id === g.id ? { ...x, ...patch } : x));
  const plan = g.plan ?? [];
  const cumulative = fresh && isCumulative(g);
  async function askRael() {
    setBusy(true); setError('');
    try {
      const recent = g.kind === 'activity' ? `${sessionsIn(d, g.sport ?? 'qualquer', addDays(c.today, -28), c.today).length} sessões de ${sportOf(g.sport).label.toLowerCase()} nas últimas 4 semanas`
        : g.kind === 'lift' ? `melhor carga: ${bestLift(d.workouts, g.exerciseId ?? '')} kg` : g.kind === 'reps' ? `melhor série: ${bestReps(d.workouts, g.exerciseId ?? '')} repetições` : `agora: ${v.valueText}`;
      const steps = planFromAi(await deviceGemini(planPrompt(sentenceOf(g, d), { pace: v.paceText ?? '', daysLeft: g.end ? daysBetween(c.today, g.end) : 0, recent })));
      if (steps) update({ plan: steps }); else setError('Não consegui montar o plano agora. Tente de novo.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Não deu agora.'); }
    setBusy(false);
  }
  function addLog(value: number | null) {
    if (value === null || value < 0 || value > 100000) return setError('Digite um número válido.');
    update({ log: [...(g.log ?? []), { at: new Date().toISOString(), value }] }); setEntry(''); setError('');
  }
  return <div className="goal-detail">
    <div className="goal-detail-head"><Ring view={v} size={88} /><div><strong>{sentenceOf(g, d)}</strong><span className="goal-pill" data-status={v.status}>{v.statusLabel}</span></div></div>
    {fresh && <div className="goal-numbers">
      {cumulative ? <><span>Feito<strong>{fmt(v.current ?? 0)}</strong></span><span>Meta<strong>{fmt(v.target)}</strong></span><span>Em<strong>{v.unit}</strong></span></>
        : <><span>Início<strong>{v.start != null ? fmt(v.start) : '—'}</strong></span><span>Agora<strong>{v.current != null ? fmt(v.current) : '—'}</strong></span><span>Meta<strong>{fmt(v.target)}</strong></span></>}
    </div>}
    {!fresh && <p className="goal-value">{v.valueText}</p>}
    <p className="goal-left">{v.leftText}{v.periodText ? ` · ${v.periodText}` : ''}</p>
    {v.warning && <p className="goal-warning">{v.warning}</p>}
    <p className="goal-auto">Como acompanho: {v.source}.</p>

    {g.kind === 'custom' && g.mode && <section className="goal-log"><span className="e-label">{g.mode === 'soma' ? 'Somar progresso' : 'Registrar valor de hoje'}</span>
      <form className="goal-log-row" onSubmit={e => { e.preventDefault(); addLog(decimalValue(entry)); }}><input inputMode="decimal" aria-label={`Valor em ${g.unit}`} placeholder={g.unit} value={entry} onChange={e => setEntry(e.target.value)} /><Button variant="app" size="touch" type="submit"><Plus />{g.mode === 'soma' ? 'Somar' : 'Registrar'}</Button>{g.mode === 'soma' && <Button variant="tool" size="touch" type="button" className="e-outline" onClick={() => addLog(1)}>+1</Button>}</form>
      {(g.log ?? []).slice(-4).reverse().map((x, i) => <p className="goal-log-item" key={i}>{br(x.at.slice(0, 10))}<span>{g.mode === 'soma' ? '+' : ''}{fmt(x.value)} {g.unit}</span></p>)}
    </section>}

    {fresh ? <section className="goal-plan"><div className="goal-plan-head"><span className="e-label"><Flag size={14} /> Plano de ação</span>{key && <Button variant="tool" size="touch" className="e-outline" disabled={busy} onClick={askRael}><Sparkles />{busy ? 'Montando…' : 'Montar com o Rael'}</Button>}</div>
      {!plan.length && <p className="goal-auto">Sem passos ainda. Adicione os seus{key ? ' ou peça ao Rael' : ''}.</p>}
      <ol>{plan.map((p, i) => <li key={i}><span>{p}</span><button type="button" aria-label={`Tirar o passo ${i + 1}`} onClick={() => update({ plan: plan.filter((_, n) => n !== i) })}><X size={14} /></button></li>)}</ol>
      <form className="goal-log-row" onSubmit={e => { e.preventDefault(); if (step.trim()) { update({ plan: [...plan, step.trim().slice(0, 120)] }); setStep(''); } }}><input value={step} maxLength={120} aria-label="Novo passo" placeholder="Novo passo, ex.: correr terça e quinta" onChange={e => setStep(e.target.value)} /><Button variant="tool" size="touch" type="submit" className="e-outline" aria-label="Adicionar passo"><Plus /></Button></form>
      {!key && <small className="goal-auto">Com a IA ligada em Perfil › IA, o Rael monta o plano pra você.</small>}
    </section>
    : <p className="goal-auto">Objetivo do formato antigo. Para ter prazo e plano de ação, crie um novo e exclua este.</p>}
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    <div className="action-row">{fresh && <Button variant="tool" size="touch" className="e-outline" onClick={onEdit}><Pencil />Editar</Button>}
      <Button variant="tool" size="touch" className="e-outline goal-delete" onClick={() => { if (!confirm) return setConfirm(true); c.setGoals(c.goals.filter(x => x.id !== g.id)); onClose(); }}><Trash2 />{confirm ? 'Toque de novo para excluir' : 'Excluir'}</Button></div>
  </div>;
}

export function Goals() {
  const c = useComplete(); const d = useGoalData();
  const [picking, setPicking] = useState(false); const [form, setForm] = useState<Form | null>(null); const [openId, setOpenId] = useState<string | null>(null);
  const goals = c.goals.map(normalizeGoal);
  const rows = goals.map(g => ({ g, v: goalView(g, d, c.today) }));
  const isActive = (x: { g: Goal; v: GoalView }) => x.v.status !== 'done' && !(x.g.end && x.g.end < c.today);
  const active = rows.filter(isActive); const closed = rows.filter(x => !isActive(x));
  const open = goals.find(g => g.id === openId) ?? null;
  return <section className="objectives-screen" id="objetivos"><SectionTitle number="01" title="Seus objetivos"><Button variant="tool" size="touch" aria-label="Novo objetivo" onClick={() => setPicking(true)}><Plus /></Button></SectionTitle>
    <div className="objectives-list">
      {!goals.length && <div className="goal-empty"><Target aria-hidden="true" /><p><strong>Meta boa tem número, prazo e plano.</strong> Ex.: perder 5 kg até março, correr 50 km este mês, treinar 40 vezes até junho, ganhar 2 cm de braço. O app acompanha pelo que você já registra.</p><Button variant="app" size="touch" className="e-wide" onClick={() => setPicking(true)}><Plus />Criar objetivo</Button></div>}
      {active.map(({ g, v }) => <GoalCard key={g.id} g={g} v={v} d={d} onOpen={() => setOpenId(g.id)} />)}
      {goals.length > 0 && <Button variant="tool" size="touch" className="e-wide e-outline goal-new" onClick={() => setPicking(true)}><Plus />Novo objetivo</Button>}
      {closed.length > 0 && <details className="goal-closed"><summary>Concluídos e vencidos · {closed.length}</summary>{closed.map(({ g, v }) => <GoalCard key={g.id} g={g} v={v} d={d} onOpen={() => setOpenId(g.id)} />)}</details>}
    </div>

    <Sheet title="Novo objetivo" className="objective-picker-sheet" open={picking} close={() => setPicking(false)}>
      <p className="goal-intro">Escolha o tipo. Depois você diz quanto e até quando, e o app monta o plano.</p>
      {newGoalGroups.map(grp => <div className="goal-group" key={grp.title}><span className="e-label">{grp.title}</span><div className="goal-kinds">{grp.kinds.map(k => <button type="button" key={k} onClick={() => { setPicking(false); setForm(blank(k)); }}><strong>{kindInfo[k].label}</strong><span>{kindInfo[k].hint}</span></button>)}</div></div>)}
    </Sheet>
    <Sheet title={form?.id ? 'Editar objetivo' : form ? kindInfo[form.kind].label : 'Objetivo'} className="objective-editor-sheet" open={!!form} close={() => setForm(null)}>
      {form && <GoalForm key={form.id ?? form.kind} initial={form} d={d} onCancel={() => setForm(null)} onSaved={g => { setForm(null); setOpenId(g.id); }} />}
    </Sheet>
    <Sheet title="Objetivo" className="objective-detail-sheet" open={!!open} close={() => setOpenId(null)}>
      {open && <GoalDetail key={open.id} g={open} d={d} onClose={() => setOpenId(null)} onEdit={() => { setOpenId(null); setForm(formFrom(open)); }} />}
    </Sheet>
  </section>;
}

/** Destaque na tela Hoje: as metas ativas com progresso; um toque leva para Objetivos. */
/** Meta em foco para a tela Hoje (anel e fala do Rael). */
export function useGoalFocus() {
  const c = useComplete(); const d = useGoalData();
  const f = useMemo(() => focusGoal(c.goals, d, c.today), [c.goals, d, c.today]);
  return { focus: f, sentence: f ? sentenceOf(f.g, d) : '', hasGoals: c.goals.length > 0 };
}
/** 6º anel da fileira da Hoje: a meta que mais precisa de você, ou um + para criar a primeira. */
export function GoalPart() {
  const { focus, sentence } = useGoalFocus();
  if (!focus) return <Link to="/evolucao" hash="objetivos" className="part-ring goal-part" data-empty="true" aria-label="Meta: criar sua primeira meta"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="21" className="part-bg goal-part-empty" /><text x="26" y="31" textAnchor="middle" className="goal-part-plus">+</text></svg><span>Meta</span></Link>;
  const pct = Math.round(focus.v.fraction * 100);
  return <Link to="/evolucao" hash="objetivos" className="part-ring goal-part" aria-label={`Meta: ${sentence}. ${focus.v.leftText}. ${focus.v.statusLabel}${focus.others ? `. Mais ${focus.others}` : ''}`}>
    <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="21" className="part-bg" /><circle cx="26" cy="26" r="21" className="part-fg" pathLength="100" strokeDasharray={`${pct} 100`} transform="rotate(-90 26 26)" /><text x="26" y="30" textAnchor="middle">{goalRingText(focus.v)}</text></svg>
    {focus.others > 0 && <b className="goal-part-more">+{focus.others}</b>}<span>Meta</span>
  </Link>;
}
export { PersonalTaf as Taf } from './personal-taf';
