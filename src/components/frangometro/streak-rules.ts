// Sequências e conquistas: tudo calculado do que o app já registra. Nada é guardado à parte.
import { addDays, sessionsIn, weekDates, type GoalData } from './goal-rules';
import { dateKey } from './training-plan';

export type Streak = { id: 'registro' | 'proteina' | 'agua' | 'treino'; label: string; unit: string; current: number; best: number; hint: string };

/** Dias seguidos que passam no teste. Hoje só conta se já passou; se ainda não, a sequência vem até ontem (o dia não acabou). */
function dayRun(hit: (day: string) => boolean, today: string, lookback = 400) {
  let current = 0; let day = hit(today) ? today : addDays(today, -1);
  while (current < lookback && hit(day)) { current++; day = addDays(day, -1); }
  let best = 0, run = 0;
  for (let i = lookback; i >= 0; i--) { const d = addDays(today, -i); if (hit(d)) { run++; best = Math.max(best, run); } else if (d !== today) run = 0; }
  return { current, best: Math.max(best, current) };
}
const trainingDays = (d: GoalData, from: string, to: string) => new Set(sessionsIn(d, 'treino', from, to).map(s => dateKey(s.at)));
/** Semanas seguidas (seg a dom) com pelo menos `min` dias de treino. A semana atual conta assim que bate. */
function weekRun(d: GoalData, today: string, min = 3, lookback = 60) {
  const monday = weekDates(today)[0]!;
  const hit = (start: string) => trainingDays(d, start, addDays(start, 6)).size >= min;
  let current = 0; let start = hit(monday) ? monday : addDays(monday, -7);
  while (current < lookback && hit(start)) { current++; start = addDays(start, -7); }
  let best = 0, run = 0;
  for (let i = lookback; i >= 0; i--) { const s = addDays(monday, -7 * i); if (hit(s)) { run++; best = Math.max(best, run); } else if (s !== monday) run = 0; }
  return { current, best: Math.max(best, current) };
}

export function streaks(d: GoalData, today: string): Streak[] {
  const logged = new Set([...d.records.map(r => dateKey(r.at)), ...d.meals.filter(m => m.at).map(m => dateKey(m.at!)), ...d.workouts.map(w => dateKey(w.start))]);
  const reg = dayRun(day => logged.has(day), today);
  // Somas por dia uma vez só (o diário pode ter milhares de registros).
  const protein = new Map<string, number>(); const water = new Map<string, number>();
  for (const m of d.meals) { const k = m.at ? dateKey(m.at) : today; protein.set(k, (protein.get(k) ?? 0) + (m.protein ?? 0)); }
  for (const r of d.records) if (r.kind === 'water' && Number.isFinite(r.value)) { const k = dateKey(r.at); water.set(k, (water.get(k) ?? 0) + r.value); }
  const prot = dayRun(day => d.profile.protein > 0 && (protein.get(day) ?? 0) >= d.profile.protein, today);
  const wat = dayRun(day => d.profile.water > 0 && (water.get(day) ?? 0) >= d.profile.water, today);
  const train = weekRun(d, today);
  return [
    { id: 'treino', label: 'Treino', unit: 'semanas', ...train, hint: 'Semanas seguidas com 3 ou mais dias de treino ou atividade' },
    { id: 'proteina', label: 'Proteína', unit: 'dias', ...prot, hint: 'Dias seguidos batendo a meta de proteína' },
    { id: 'agua', label: 'Água', unit: 'dias', ...wat, hint: 'Dias seguidos batendo a meta de água' },
    { id: 'registro', label: 'Registro', unit: 'dias', ...reg, hint: 'Dias seguidos registrando algo no app' },
  ];
}

export type Achievement = { id: string; label: string; detail: string; value: number; target: number; done: boolean };
export function achievements(d: GoalData, today: string, extra: { goalsDone: number }): Achievement[] {
  const all = sessionsIn(d, 'treino', '2000-01-01', today).length;
  const km = Math.round(sessionsIn(d, 'qualquer', '2000-01-01', today).reduce((n, s) => n + s.km, 0));
  const mealDays = new Set(d.meals.filter(m => m.at).map(m => dateKey(m.at!))).size;
  const s = streaks(d, today); const best = (id: Streak['id']) => s.find(x => x.id === id)?.best ?? 0;
  const list: Omit<Achievement, 'done'>[] = [
    { id: 'treino-1', label: 'Primeiro treino', detail: 'Registrar 1 treino', value: all, target: 1 },
    { id: 'treino-10', label: '10 treinos', detail: 'Somar 10 treinos ou atividades', value: all, target: 10 },
    { id: 'treino-50', label: '50 treinos', detail: 'Somar 50 treinos ou atividades', value: all, target: 50 },
    { id: 'treino-100', label: '100 treinos', detail: 'Somar 100 treinos ou atividades', value: all, target: 100 },
    { id: 'semanas-4', label: 'Um mês firme', detail: '4 semanas seguidas com 3+ treinos', value: best('treino'), target: 4 },
    { id: 'proteina-7', label: 'Semana de proteína', detail: '7 dias seguidos na meta de proteína', value: best('proteina'), target: 7 },
    { id: 'proteina-30', label: 'Mês de proteína', detail: '30 dias seguidos na meta de proteína', value: best('proteina'), target: 30 },
    { id: 'agua-7', label: 'Semana hidratada', detail: '7 dias seguidos na meta de água', value: best('agua'), target: 7 },
    { id: 'refeicoes-30', label: '30 dias de diário', detail: 'Registrar refeições em 30 dias', value: mealDays, target: 30 },
    { id: 'km-100', label: '100 km', detail: '100 km somados em corrida, caminhada, patins, bike…', value: km, target: 100 },
    { id: 'objetivo-1', label: 'Objetivo batido', detail: 'Concluir 1 objetivo', value: extra.goalsDone, target: 1 },
  ];
  return list.map(a => ({ ...a, value: Math.min(a.value, a.target), done: a.value >= a.target }));
}
