import { z } from 'zod';
import { activityDuplicatesWorkout, strengthKcal, type WorkoutWindow } from '@/components/frangometro/activity-rules';
import type { Routine, SetEntry, Workout, WorkoutExercise } from '@/components/frangometro/complete-data';

export const sportProvider = z.enum(['strava', 'hevy']);

export type SportActivity = {
  id: string;
  name: string;
  at: string;
  minutes: number;
  distanceKm: number | null;
  kcal: number | null;
  source: 'Strava' | 'adidas Running' | 'GPX';
  sport?: string | undefined;
};

export type SportExerciseInfo = {
  title: string;
  kind: 'carga' | 'corpo' | 'tempo' | 'cardio';
  equipment: string;
  muscle: string;
};

const stravaRow = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  start_date: z.string().datetime(),
  moving_time: z.number().nonnegative(),
  elapsed_time: z.number().nonnegative().optional(),
  distance: z.number().nonnegative().optional(),
  calories: z.number().nonnegative().optional(),
  sport_type: z.string().optional(),
  type: z.string().optional(),
});

/** Patinação: o Strava marca como parado o tempo de deslizar e as pausas (25 min parecia pouco para 38 min na rua), então conta o tempo total. Outros esportes seguem o tempo em movimento. */
const ELAPSED_SPORTS = new Set(['InlineSkate', 'RollerSki', 'Skateboard']);
function activeSeconds(row: { moving_time: number; elapsed_time?: number | undefined; sport_type?: string | undefined; type?: string | undefined }) {
  const sport = row.sport_type ?? row.type ?? '';
  return ELAPSED_SPORTS.has(sport) && row.elapsed_time && row.elapsed_time > row.moving_time ? row.elapsed_time : row.moving_time;
}

/** Calorias do detalhe da atividade do Strava (a lista não traz). null se ausente ou zerada. */
export function stravaCalories(input: unknown): number | null {
  const parsed = z.object({ calories: z.number().finite().positive() }).safeParse(input);
  return parsed.success ? Math.round(parsed.data.calories) : null;
}

/** O escopo do Strava pode vir separado por vírgula ou por espaço. */
export function hasStravaScope(scope: string | undefined | null, wanted: string): boolean {
  return (scope ?? '').split(/[\s,]+/).includes(wanted);
}

/** Tolerante: uma linha estranha (esporte novo, campo faltando) não derruba a lista inteira. */
export function stravaActivities(input: unknown): SportActivity[] {
  if (!Array.isArray(input)) throw new Error('Resposta inesperada do Strava.');
  return input.flatMap(item => { const row = stravaRow.safeParse(item); return row.success ? [row.data] : []; }).map(row => ({
    id: `strava:${row.id}`,
    name: row.name,
    at: row.start_date,
    minutes: Math.round(activeSeconds(row) / 60 * 100) / 100,
    distanceKm: row.distance === undefined ? null : row.distance / 1000,
    kcal: row.calories ?? null,
    source: 'Strava',
    sport: row.sport_type ?? row.type,
  }));
}

const hevySet = z.object({
  type: z.string().optional(),
  weight_kg: z.number().nonnegative().nullable().optional(),
  reps: z.number().nonnegative().nullable().optional(),
  duration_seconds: z.number().nonnegative().nullable().optional(),
  distance_meters: z.number().nonnegative().nullable().optional(),
  rpe: z.number().min(6).max(10).nullable().optional(),
  rep_range: z.object({ start: z.number().int().nonnegative(), end: z.number().int().nonnegative() }).nullable().optional(),
});

const hevyExercise = z.object({
  title: z.string(),
  exercise_template_id: z.string(),
  notes: z.string().nullable().optional(),
  rest_seconds: z.number().int().nonnegative().nullable().optional(),
  sets: z.array(hevySet),
});

const hevyWorkout = z.object({
  id: z.string().min(1),
  title: z.string(),
  start_time: z.string().datetime(),
  end_time: z.string().datetime(),
  description: z.string().nullable().optional(),
  exercises: z.array(hevyExercise),
});

const hevyRoutine = z.object({
  id: z.string().min(1),
  title: z.string(),
  exercises: z.array(hevyExercise),
});

function localSetType(type?: string): SetEntry['type'] {
  if (type === 'warmup') return 'W';
  if (type === 'dropset') return 'D';
  if (type === 'failure') return 'F';
  return '';
}

function importedExercise(exercise: z.infer<typeof hevyExercise>, done: boolean): WorkoutExercise {
  const firstRange = exercise.sets.find(set => set.rep_range)?.rep_range;
  return {
    id: `hevy-ex:${exercise.exercise_template_id}`,
    note: exercise.notes ?? exercise.title,
    title: exercise.title,
    rest: exercise.rest_seconds ?? 90,
    min: firstRange?.start ?? 0,
    max: firstRange?.end ?? 0,
    sets: exercise.sets.map(set => ({
      kg: set.weight_kg ?? 0,
      reps: set.reps ?? set.rep_range?.start ?? set.duration_seconds ?? 0,
      done,
      rpe: set.rpe ?? 0,
      type: localSetType(set.type),
    })),
  };
}

export function hevyWorkouts(input: unknown): Workout[] {
  return z.array(hevyWorkout).parse(input).map(workout => ({
    id: `hevy-api:${workout.id}`,
    legacyId: `hevy:${workout.id}`,
    externalIds: { hevy: workout.id },
    name: workout.title,
    start: Date.parse(workout.start_time),
    end: Date.parse(workout.end_time),
    origin: 'Hevy',
    planId: 'primary',
    note: workout.description ?? '',
    exercises: workout.exercises.map(exercise => importedExercise(exercise, true)),
  }));
}

export function hevyRoutines(input: unknown): Routine[] {
  return z.array(hevyRoutine).parse(input).map(routine => ({
    id: `hevy-routine:${routine.id}`,
    externalIds: { hevy: routine.id },
    name: routine.title,
    exercises: routine.exercises.map(exercise => importedExercise(exercise, false)),
  }));
}

function routineHevyId(routine: Routine): string | null {
  if (routine.externalIds?.hevy) return routine.externalIds.hevy;
  if (routine.id.startsWith('hevy-routine:')) return routine.id.slice('hevy-routine:'.length);
  return null;
}

/** Adds only genuinely new external routines and never overwrites a local edit. */
export function mergeNewRoutines(current: Routine[], incoming: Routine[]): Routine[] {
  const ids = new Set(current.map(routine => routine.id));
  const externalIds = new Set(current.map(routineHevyId).filter((id): id is string => !!id));
  const additions = incoming.filter(routine => {
    const externalId = routineHevyId(routine);
    if (ids.has(routine.id) || (externalId && externalIds.has(externalId))) return false;
    ids.add(routine.id);
    if (externalId) externalIds.add(externalId);
    return true;
  });
  return additions.length ? [...current, ...additions] : current;
}

export function newRoutinesForHevy(routines: Routine[]): Routine[] {
  return routines.filter(routine => !routineHevyId(routine) && routine.exercises.length > 0);
}

export function newWorkoutsForProvider(workouts: Workout[], provider: 'hevy' | 'strava'): Workout[] {
  return workouts
    .filter(workout => workout.origin === 'App')
    .filter(workout => Number.isFinite(workout.start) && Number.isFinite(workout.end) && (workout.end ?? 0) > workout.start)
    .filter(workout => workout.exercises.some(exercise => exercise.sets.some(set => set.done)))
    .filter(workout => !workout.externalIds?.[provider])
    .sort((a, b) => b.start - a.start);
}

function normalizeTitle(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function matchingHevyTemplateId(exercise: WorkoutExercise, info: SportExerciseInfo | undefined, templates: { id: string; title: string }[]): string | null {
  if (exercise.id.startsWith('hevy-ex:')) return exercise.id.slice('hevy-ex:'.length);
  if (!info) return null;
  const wanted = normalizeTitle(info.title);
  return templates.find(template => normalizeTitle(template.title) === wanted)?.id ?? null;
}

const muscleGroups: Record<string, string> = {
  'Abdômen': 'abdominals', Antebraço: 'forearms', Bíceps: 'biceps', Cardio: 'cardio',
  'Corpo inteiro': 'full_body', Costas: 'lats', Glúteos: 'glutes', Ombros: 'shoulders',
  Panturrilha: 'calves', Peito: 'chest', Posteriores: 'hamstrings', Quadríceps: 'quadriceps', Tríceps: 'triceps',
};

const equipmentCategories: Record<string, string> = {
  Anilha: 'plate', Barra: 'barbell', 'Barra W': 'barbell', Elástico: 'resistance_band',
  'Equipamento cardio': 'other', Halter: 'dumbbell', Kettlebell: 'kettlebell', Máquina: 'machine',
  'Peso corporal': 'none', Polia: 'machine', Smith: 'machine',
};

export function hevyCustomExercise(info: SportExerciseInfo) {
  const exerciseType = info.kind === 'carga' ? 'weight_reps' : info.kind === 'corpo' ? 'bodyweight_reps' : 'duration';
  return {
    title: info.title.slice(0, 100),
    exercise_type: exerciseType,
    equipment_category: equipmentCategories[info.equipment] ?? 'other',
    muscle_group: muscleGroups[info.muscle] ?? 'other',
    other_muscles: [],
  };
}

function hevySetType(type: SetEntry['type']): string {
  if (type === 'W') return 'warmup';
  if (type === 'D') return 'dropset';
  if (type === 'F') return 'failure';
  return 'normal';
}

function validRpe(rpe: number): number | undefined {
  if (!Number.isFinite(rpe) || rpe < 6 || rpe > 10) return undefined;
  return Math.round(rpe * 2) / 2;
}

function exportSet(set: SetEntry, info: SportExerciseInfo | undefined, repRange?: { start: number; end: number }) {
  const kind = info?.kind ?? 'carga';
  const output: Record<string, string | number | { start: number; end: number } | undefined> = {
    type: hevySetType(set.type),
    rpe: validRpe(set.rpe),
  };
  if (kind === 'cardio') output['duration_seconds'] = Math.max(1, Math.round(set.reps * 60));
  else if (kind === 'tempo') output['duration_seconds'] = Math.max(1, Math.round(set.kg || set.reps));
  else {
    output['reps'] = Math.max(0, Math.round(set.reps));
    if (kind === 'carga') output['weight_kg'] = Math.max(0, set.kg);
    if (repRange && repRange.start !== repRange.end) {
      output['rep_range'] = repRange;
      delete output['reps'];
    }
  }
  return output;
}

function supersetIds(exercises: WorkoutExercise[]): (number | null)[] {
  let nextGroup = 0;
  let activeGroup: number | null = null;
  return exercises.map((exercise, index) => {
    if (activeGroup === null && exercise.superset && index < exercises.length - 1) activeGroup = ++nextGroup;
    const current = activeGroup;
    if (!exercise.superset) activeGroup = null;
    return current;
  });
}

type TemplateResolver = (exercise: WorkoutExercise) => string | null;

export function hevyRoutinePayload(routine: Routine, info: Record<string, SportExerciseInfo>, resolveTemplate: TemplateResolver) {
  if (!routine.exercises.length) throw new Error('A rotina precisa de exercícios.');
  const supersets = supersetIds(routine.exercises);
  return {
    routine: {
      title: routine.name,
      exercises: routine.exercises.map((exercise, index) => {
        const templateId = resolveTemplate(exercise);
        if (!templateId) throw new Error(`Exercício sem equivalente no Hevy: ${info[exercise.id]?.title ?? exercise.note ?? exercise.id}`);
        return {
          exercise_template_id: templateId,
          superset_id: supersets[index],
          notes: exercise.note || null,
          rest_seconds: Math.max(0, Math.round(exercise.rest)),
          sets: exercise.sets.map(set => exportSet(set, info[exercise.id], { start: exercise.min, end: exercise.max })),
        };
      }),
    },
  };
}

export function hevyWorkoutPayload(workout: Workout, info: Record<string, SportExerciseInfo>, resolveTemplate: TemplateResolver) {
  if (!workout.end || workout.end <= workout.start) throw new Error('O treino precisa estar concluído.');
  const supersets = supersetIds(workout.exercises);
  const exercises = workout.exercises.flatMap((exercise, index) => {
    const sets = exercise.sets.filter(set => set.done);
    if (!sets.length) return [];
    const templateId = resolveTemplate(exercise);
    if (!templateId) throw new Error(`Exercício sem equivalente no Hevy: ${info[exercise.id]?.title ?? exercise.note ?? exercise.id}`);
    return [{
      exercise_template_id: templateId,
      superset_id: supersets[index],
      notes: exercise.note || null,
      sets: sets.map(set => exportSet(set, info[exercise.id])),
    }];
  });
  if (!exercises.length) throw new Error('O treino não tem séries concluídas.');
  return {
    workout: {
      title: workout.name,
      description: `${workout.note ? `${workout.note}\n\n` : ''}Frangômetro · ${workout.id}`.slice(0, 4096),
      start_time: new Date(workout.start).toISOString(),
      end_time: new Date(workout.end).toISOString(),
      is_private: true,
      exercises,
    },
  };
}

export function localDateTimeForStrava(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const fmtNum = (n: number) => (Math.round(n * 100) / 100).toLocaleString('pt-BR');
const SET_TAG: Record<string, string> = { W: ' [Warm-up]', D: ' [Drop set]', F: ' [Falha]' };

/**
 * Descrição no mesmo formato que o Hevy manda ao Strava: "Registrado com ...", depois cada exercício com
 * "Série N: kg x reps [Warm-up]" (o número conta o aquecimento) e, no fim, o resumo.
 * A API pública do Strava não aceita exercícios estruturados, volume, séries, repetições nem calorias como campos:
 * isso só existe como texto aqui. O tempo vai no campo nativo (elapsed_time).
 */
export function stravaActivityDescription(workout: Workout, info: Record<string, SportExerciseInfo>, weightKg?: number | null): string {
  const done = workout.exercises.map(exercise => ({ exercise, sets: exercise.sets.filter(set => set.done) })).filter(item => item.sets.length);
  const work = done.flatMap(item => item.sets.filter(set => set.type !== 'W'));
  const minutes = workout.end && workout.end > workout.start ? Math.round((workout.end - workout.start) / 60000) : 0;
  const volume = work.reduce((total, set) => total + set.kg * set.reps, 0);
  const reps = work.reduce((total, set) => total + set.reps, 0);
  const body = done.flatMap(({ exercise, sets }) => {
    const title = info[exercise.id]?.title ?? exercise.note ?? exercise.id;
    const lines = sets.map((set, index) => `Série ${index + 1}: ${set.kg > 0 ? `${fmtNum(set.kg)} kg x ${set.reps}` : `${set.reps} reps`}${SET_TAG[set.type] ?? ''}`);
    return ['', title, ...lines];
  });
  const summary = ['', `Volume: ${fmtNum(volume)} kg · Séries: ${work.length} · Repetições: ${reps}`, `Calorias (estimativa): ~${strengthKcal({ minutes, workSets: work.length, weightKg })} kcal`, `Frangômetro · ${workout.id}`];
  const head = 'Registrado com Frangômetro';
  const text = [head, ...body, ...summary].join('\n');
  if (text.length <= 4000) return text;
  // Passou do limite do Strava: corta os exercícios, nunca o resumo.
  const tail = summary.join('\n');
  return `${[head, ...body].join('\n').slice(0, 4000 - tail.length - 2)}\n…\n${tail}`;
}

export function stravaActivityPayload(workout: Workout, startDateLocal: string, info: Record<string, SportExerciseInfo>, weightKg?: number | null) {
  if (!workout.end || workout.end <= workout.start) throw new Error('O treino precisa estar concluído.');
  return {
    name: workout.name,
    type: 'WeightTraining',
    sport_type: 'WeightTraining',
    start_date_local: startDateLocal,
    elapsed_time: Math.max(1, Math.round((workout.end - workout.start) / 1000)),
    description: stravaActivityDescription(workout, info, weightKg),
    visibility: 'only_me',
  };
}

export function freshActivities<T extends { id?: string; legacyId?: string }>(records: T[], activities: SportActivity[]): SportActivity[] {
  const ids = new Set(records.flatMap(record => [record.id, record.legacyId].filter((id): id is string => typeof id === 'string')));
  return activities.filter(activity => {
    if (ids.has(activity.id)) return false;
    ids.add(activity.id);
    return true;
  });
}

export function safeSportsOrigin(value: string): string {
  const url = new URL(value);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('Endereço inválido.');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) throw new Error('Endereço inválido.');
  return url.origin;
}

export function excludesStravaFromAI(record: { legacyId?: string; details?: string }): boolean {
  if (record.legacyId?.startsWith('strava:')) return true;
  try { return JSON.parse(record.details ?? '{}').provider === 'Strava'; } catch { return false; }
}

/** Atividades do Strava que ainda não viraram registro e não repetem treino do histórico. Só força no horário do treino é repetição; esporte legítimo perto do treino entra. Vale para importação automática e manual. */
export function stravaToImport<T extends { id?: string; legacyId?: string }>(records: T[], activities: SportActivity[], workouts: WorkoutWindow[]): SportActivity[] {
  return freshActivities(records, activities).filter(a => !activityDuplicatesWorkout({ sport: a.sport, name: a.name, at: a.at, minutes: a.minutes }, workouts));
}
