// Exercícios de um dia: atividades (Strava/manuais, ficam no diário) + treinos de academia.
import type { JournalRecord } from './journal-data';
import type { Workout } from './complete-data';
import { dateKey } from './training-plan';
import { uniqueWorkouts } from './workout-analysis';
import { isHidden } from './activity-edit-rules';
import { activityDuplicatesWorkout, fallbackKcal, netKcal, strengthNetKcal } from './activity-rules';
import { countsAsWorkout } from './workout-finish-rules';

export type DayExercise = { id: string; name: string; minutes: number; kcal: number | null; km: number | null; sport?: string | undefined; source: string; at: number; kind: 'activity' | 'workout'; workSets?: number };

function parse(details?: string): { kcal?: number; distance?: number; km?: number; provider?: string; sport?: string } {
  try { const v = JSON.parse(details ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

/** Atividades fora da musculação (Strava ou manuais), mais recentes primeiro. */
export function recentActivities(records: JournalRecord[], limit: number): DayExercise[] {
  return records.filter(r => r.kind === 'activity' && !isHidden(r)).map<DayExercise>(r => {
    const d = parse(r.details);
    return { id: r.id, name: r.name, minutes: Math.round(r.value), kcal: num(d.kcal), km: num(d.distance ?? d.km), sport: d.sport, source: d.provider ?? 'Manual', at: new Date(r.at).getTime(), kind: 'activity' };
  }).sort((a, b) => b.at - a.at).slice(0, limit);
}
export function activitiesOn(records: JournalRecord[], history: Workout[], date: string): DayExercise[] {
  const dayWorkouts = uniqueWorkouts(history).filter(w => w.origin !== 'Painel' && countsAsWorkout(w) && dateKey(w.start) === date);
  const acts = records.filter(r => r.kind === 'activity' && !isHidden(r) && dateKey(r.at) === date && !activityDuplicatesWorkout({ sport: parse(r.details).sport, name: r.name, at: r.at, minutes: r.value }, dayWorkouts)).map<DayExercise>(r => {
    const d = parse(r.details);
    return { id: r.id, name: r.name, minutes: Math.round(r.value), kcal: num(d.kcal), km: num(d.distance ?? d.km), sport: d.sport, source: d.provider ?? 'Manual', at: new Date(r.at).getTime(), kind: 'activity' };
  });
  const seen = new Set<string>();
  const workouts = dayWorkouts.filter(w => !seen.has(w.id) && (seen.add(w.id), true)).map<DayExercise>(w => {
    const minutes = Math.max(0, Math.round(((w.end ?? w.start) - w.start) / 60000));
    const workSets = (w.exercises ?? []).reduce((n, e) => n + e.sets.filter(s => s.done && s.type !== 'W').length, 0);
    return { id: w.id, name: w.name, minutes, kcal: null, km: null, source: w.origin, at: w.start, kind: 'workout', workSets };
  });
  return [...acts, ...workouts].sort((a, b) => a.at - b.at);
}
/** kcal LÍQUIDAS mostradas — a mesma conta do balanço: bruta do Strava menos repouso; senão (MET − 1) × peso × tempo, estimada. */
export function shownKcal(e: DayExercise, weightKg?: number | null): { value: number; estimated: boolean } | null {
  if (e.kcal !== null) return { value: netKcal(e.kcal, e.minutes, weightKg), estimated: false };
  return e.minutes > 0 ? { value: e.kind === 'activity' ? fallbackKcal({ sport: e.sport, name: e.name, minutes: e.minutes, weightKg }) : strengthNetKcal({ minutes: e.minutes, workSets: e.workSets ?? 0, weightKg }), estimated: true } : null;
}
export function exerciseLine(e: DayExercise, weightKg?: number | null): string {
  const k = shownKcal(e, weightKg);
  return [e.minutes ? `${e.minutes} min` : null, k ? `${k.estimated ? '~' : ''}${k.value.toLocaleString('pt-BR')} kcal` : null, e.km ? `${e.km.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km` : null].filter(Boolean).join(' · ');
}
/** Datas (yyyy-mm-dd) → quantidade de atividades, para marcar no calendário. */
export function activityDays(records: JournalRecord[]): Record<string, DayExercise[]> {
  const out: Record<string, DayExercise[]> = {};
  for (const date of new Set(records.filter(r => r.kind === 'activity' && !isHidden(r)).map(r => dateKey(r.at)))) out[date] = activitiesOn(records, [], date);
  return out;
}

/** Por que o ponto de Atividade do anel vale o que vale: a mesma conta para o anel e para a tela Atividade. */
export const ACTIVITY_GOAL_MIN = 20;
export function activityStatus(minutes: number, rest: boolean): { full: boolean; reason: 'minutes' | 'rest' | 'none' } {
  if (minutes >= ACTIVITY_GOAL_MIN) return { full: true, reason: 'minutes' };
  if (rest) return { full: true, reason: 'rest' };
  return { full: false, reason: 'none' };
}
