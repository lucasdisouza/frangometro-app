import type { Workout, WorkoutExercise } from './complete-data';

// Regras puras de finalizar e editar treino (como o Hevy: série não marcada não entra no histórico).

/** Séries ainda sem marcar (todas as que não estão feitas, inclusive aquecimento). */
export function pendingSetCount(exercises: WorkoutExercise[]): number {
  return exercises.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
}

export function doneSetCount(exercises: WorkoutExercise[]): number {
  return exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
}

/** Séries feitas que contam como treino: aquecimento (W) sozinho não conta. */
export function doneWorkingSetCount(exercises: WorkoutExercise[]): number {
  return exercises.reduce((n, e) => n + e.sets.filter(s => s.done && s.type !== 'W').length, 0);
}

/**
 * Este registro conta como treino feito? Treino rápido manual (sem
 * exercícios, com duração) conta; treino com exercícios só conta com pelo
 * menos uma série feita que não seja aquecimento.
 */
export function countsAsWorkout(w: Pick<Workout, 'exercises'>): boolean {
  if (!w.exercises?.length) return true;
  return doneWorkingSetCount(w.exercises) > 0;
}

/** Descarta as séries não feitas e os exercícios que ficaram sem série. */
export function dropPendingSets(exercises: WorkoutExercise[]): WorkoutExercise[] {
  const kept = exercises.map(e => ({ ...e, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length > 0);
  // Um superset não pode apontar para um exercício que saiu: o último da lista nunca une com o próximo.
  return kept.map((e, i) => (i === kept.length - 1 && e.superset ? { ...e, superset: false } : e));
}

// Finalizar nunca marca série que a pessoa não tocou: não existe modo "marcar todas".
export type FinishMode = 'discard-pending';

export function finishWorkout(workout: Workout, mode: FinishMode, now: number): Workout {
  void mode;
  const exercises = dropPendingSets(workout.exercises);
  return { ...workout, exercises, end: Math.max(now, workout.start + 1000) };
}

export const MAX_WORKOUT_MINUTES = 24 * 60;

export function workoutMinutes(w: Pick<Workout, 'start' | 'end'>): number {
  return Math.max(0, Math.round(((w.end ?? w.start) - w.start) / 60000));
}

/** Novo início mantendo a duração. */
export function moveWorkoutStart(w: Workout, start: number): Workout {
  if (!Number.isFinite(start)) return w;
  const duration = (w.end ?? w.start) - w.start;
  return { ...w, start, end: start + Math.max(duration, 0) };
}

/** Nova duração em minutos, mantendo o início. Limita entre 1 min e 24 h. */
export function setWorkoutMinutes(w: Workout, minutes: number): Workout {
  if (!Number.isFinite(minutes)) return w;
  const m = Math.min(MAX_WORKOUT_MINUTES, Math.max(1, Math.round(minutes)));
  return { ...w, end: w.start + m * 60000 };
}

/** yyyy-MM-ddTHH:mm no horário local, para campos datetime-local. */
export function toLocalInput(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(text: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return null;
  const t = new Date(text).getTime();
  return Number.isFinite(t) ? t : null;
}
