import type { TrainingPlan } from './training-plan';
import { dateKey } from './training-plan';

export const weekdayNames = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
export const REST = 'rest';
/** Nome travado do dia de descanso: padrão para todo usuário, não é rotina e não se edita. */
export const REST_NAME = 'Descanso';
const norm = (name: string) => name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** "Descanso" (e o nome antigo "Folga") é do dia de descanso: rotina não pode usar. */
export const isReservedRoutineName = (name: string) => ['descanso', 'folga'].includes(norm(name));
export const RESERVED_ROUTINE_NAME_ERROR = '“Descanso” é o nome travado do dia de descanso. Escolha outro nome para a rotina.';

/**
 * Migração do nome antigo: rotina chamada Folga/Descanso sem exercícios era o dia de
 * descanso disfarçado — some da lista e o plano passa a apontar para REST.
 * Com exercícios é treino de verdade: renomeia para não colidir com o nome travado.
 * Idempotente: rodar de novo não muda nada.
 */
export function migrateRestRoutines<R extends { id: string; name: string; exercises?: unknown[] }>(
  routines: R[], plans: TrainingPlan[],
): { routines: R[]; plans: TrainingPlan[]; changed: boolean } {
  const restIds = new Set(routines.filter(r => isReservedRoutineName(r.name) && !r.exercises?.length).map(r => r.id));
  const nextRoutines = routines
    .filter(r => !restIds.has(r.id))
    .map(r => isReservedRoutineName(r.name) ? { ...r, name: `${r.name.trim()} (treino)` } : r);
  const fixId = (id: string) => restIds.has(id) ? REST : id;
  const nextPlans = plans.map(plan => ({
    ...plan,
    days: plan.days.map(fixId),
    exceptions: Object.fromEntries(Object.entries(plan.exceptions).map(([d, id]) => [d, id ? fixId(id) : id])),
  }));
  const changed = JSON.stringify([nextRoutines, nextPlans]) !== JSON.stringify([routines, plans]);
  return { routines: nextRoutines, plans: nextPlans, changed };
}

/** Segunda-feira na data ou antes dela (chave AAAA-MM-DD). */
export function mondayOnOrBefore(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  const back = (d.getDay() + 6) % 7;
  return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12));
}
const hasTraining = (ids: string[]) => ids.some(id => id && id !== REST);

/** Dias da semana: 7 posições começando na segunda; vazio vira descanso. */
export function weeklyPlan(plan: TrainingPlan, today: string, byDay: string[]): TrainingPlan | null {
  const days = Array.from({ length: 7 }, (_, i) => byDay[i] || REST);
  // Semana toda de descanso (férias, lesão) é plano válido, sem penalidade.
  return { ...plan, start: mondayOnOrBefore(today), days };
}
/** Sequência rotativa que recomeça hoje. */
export function sequencePlan(plan: TrainingPlan, today: string, sequence: string[]): TrainingPlan | null {
  return sequence.length ? { ...plan, start: today, days: sequence.map(id => id || REST) } : null;
}
/** Datas avulsas: troca as exceções de hoje em diante, sem mexer na rotação nem nas datas passadas. */
export function datePlan(plan: TrainingPlan, entries: { date: string; routineId: string }[], today: string): TrainingPlan | null {
  if (entries.some(e => !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !e.routineId)) return null;
  const exceptions = Object.fromEntries(Object.entries(plan.exceptions).filter(([date]) => date < today));
  for (const e of entries) exceptions[e.date] = e.routineId;
  return { ...plan, exceptions };
}
/** Semana atual do plano guardado, para preencher o modo "Dias da semana". */
export function weekFromPlan(plan: TrainingPlan): string[] {
  const out = Array<string>(7).fill('');
  if (plan.days.length !== 7) return out;
  const offset = (new Date(`${plan.start}T12:00:00`).getDay() + 6) % 7;
  plan.days.forEach((id, i) => { out[(offset + i) % 7] = id === REST ? '' : id; });
  return out;
}

/** Agenda mexida e ainda não salva? Compara o rascunho da tela com o plano guardado. */
export function scheduleDirty(plan: TrainingPlan, today: string, mode: 'semana' | 'sequencia', week: string[], seq: string[]): boolean {
  const next = mode === 'semana' ? weeklyPlan(plan, today, week) : sequencePlan(plan, today, seq);
  if (!next) return mode === 'semana' ? week.some(Boolean) : seq.some(id => id && id !== REST);
  return next.start !== plan.start || next.days.length !== plan.days.length || next.days.some((id, i) => id !== plan.days[i]);
}
