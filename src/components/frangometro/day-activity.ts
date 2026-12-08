// Exercícios de um dia: atividades (Strava/manuais, ficam no diário) + treinos de academia.
import type { JournalRecord } from './journal-data';
import type { Workout } from './complete-data';
import { dateKey } from './training-plan';
import { uniqueWorkouts } from './workout-analysis';
import { isHidden } from './activity-edit-rules';
import { fallbackKcal } from './activity-rules';

export type DayExercise = { id: string; name: string; minutes: number; kcal: number | null; km: number | null; sport?: string | undefined; source: string; at: number; kind: 'activity' | 'workout' };

const KCAL_PER_MIN = 5; // mesma estimativa do balanço do dia quando o Strava não manda calorias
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
  const acts = records.filter(r => r.kind === 'activity' && !isHidden(r) && dateKey(r.at) === date).map<DayExercise>(r => {
    const d = parse(r.details);
    return { id: r.id, name: r.name, minutes: Math.round(r.value), kcal: num(d.kcal), km: num(d.distance ?? d.km), sport: d.sport, source: d.provider ?? 'Manual', at: new Date(r.at).getTime(), kind: 'activity' };
  });
  const seen = new Set<string>();
  const workouts = uniqueWorkouts(history).filter(w => w.origin !== 'Painel' && dateKey(w.start) === date && !seen.has(w.id) && (seen.add(w.id), true)).map<DayExercise>(w => {
    const minutes = Math.max(0, Math.round(((w.end ?? w.start) - w.start) / 60000));
    return { id: w.id, name: w.name, minutes, kcal: null, km: null, source: w.origin, at: w.start, kind: 'workout' };
  });
  return [...acts, ...workouts].sort((a, b) => a.at - b.at);
}
/** kcal mostradas: as do Strava; senão estimativa (MET do esporte × peso × tempo), marcada como estimada. */
export function shownKcal(e: DayExercise, weightKg?: number | null): { value: number; estimated: boolean } | null {
  if (e.kcal !== null) return { value: Math.round(e.kcal), estimated: false };
  return e.minutes > 0 ? { value: e.kind === 'activity' ? fallbackKcal({ sport: e.sport, name: e.name, minutes: e.minutes, weightKg }) : e.minutes * KCAL_PER_MIN, estimated: true } : null;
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
