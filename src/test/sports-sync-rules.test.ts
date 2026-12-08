import { describe, expect, it } from 'vitest';
import type { Routine, Workout } from '@/components/frangometro/complete-data';
import {
  freshActivities,
  hevyCustomExercise,
  hevyRoutinePayload,
  hevyRoutines,
  hevyWorkoutPayload,
  matchingHevyTemplateId,
  mergeNewRoutines,
  newRoutinesForHevy,
  newWorkoutsForProvider,
  stravaActivityPayload,
  type SportExerciseInfo,
  stravaActivities,
  stravaToImport,
} from '@/lib/sports-rules';

const info: SportExerciseInfo = { title: 'Supino reto com barra', kind: 'carga', equipment: 'Barra', muscle: 'Peito' };
const routine: Routine = {
  id: 'local-routine', name: 'Peito A', exercises: [{
    id: 'supino-reto-barra', rest: 120, min: 8, max: 12, note: '', superset: false,
    sets: [{ kg: 60, reps: 10, done: false, type: '', rpe: 8 }],
  }],
};
const workout: Workout = {
  ...routine, origin: 'App', start: Date.parse('2026-11-17T12:00:00Z'), end: Date.parse('2026-11-17T13:00:00Z'), note: '',
  exercises: routine.exercises.map(exercise => ({ ...exercise, sets: exercise.sets.map(set => ({ ...set, done: true })) })),
};

describe('Hevy routine equivalence', () => {
  it('imports a routine with stable identity, target range and rest', () => {
    const [imported] = hevyRoutines([{ id: 'r1', title: 'Upper', exercises: [{ title: 'Bench', exercise_template_id: 'ABC', rest_seconds: 75, sets: [{ type: 'normal', weight_kg: 50, rep_range: { start: 6, end: 10 } }] }] }]);
    expect(imported).toMatchObject({ id: 'hevy-routine:r1', externalIds: { hevy: 'r1' }, name: 'Upper' });
    expect(imported?.exercises[0]).toMatchObject({ id: 'hevy-ex:ABC', rest: 75, min: 6, max: 10 });
    expect(imported?.exercises[0]?.sets[0]).toMatchObject({ kg: 50, reps: 6, done: false });
  });

  it('adds only new routines and never overwrites a local edit', () => {
    const [imported] = hevyRoutines([{ id: 'r1', title: 'Original', exercises: [] }]);
    if (!imported) throw new Error('missing fixture');
    const edited = { ...imported, name: 'Minha edição' };
    expect(mergeNewRoutines([edited], [imported])).toEqual([edited]);
    expect(mergeNewRoutines([edited], [{ ...imported, id: 'hevy-routine:r2', externalIds: { hevy: 'r2' } }])).toHaveLength(2);
  });

  it('exports only unsent routines with exercises', () => {
    expect(newRoutinesForHevy([routine, { ...routine, id: 'sent', externalIds: { hevy: 'r1' } }, { ...routine, id: 'empty', exercises: [] }])).toEqual([routine]);
  });

  it('exports target range, load and rest using the resolved template', () => {
    const payload = hevyRoutinePayload(routine, { [routine.exercises[0]!.id]: info }, () => 'TEMPLATE');
    expect(payload.routine.exercises[0]).toMatchObject({ exercise_template_id: 'TEMPLATE', rest_seconds: 120 });
    expect(payload.routine.exercises[0]?.sets[0]).toMatchObject({ type: 'normal', weight_kg: 60, rep_range: { start: 8, end: 12 }, rpe: 8 });
  });
});

describe('Completed workout export', () => {
  it('does not export demo, unfinished or already sent workouts', () => {
    expect(newWorkoutsForProvider([workout, { ...workout, id: 'demo', origin: 'Painel' }, { ...workout, id: 'active', end: workout.start }, { ...workout, id: 'sent', externalIds: { hevy: 'w1' } }], 'hevy')).toEqual([workout]);
    expect(newWorkoutsForProvider([{ ...workout, externalIds: { hevy: 'w1' } }], 'strava')).toHaveLength(1);
  });

  it('exports only completed sets and marks Hevy workout private', () => {
    const withPending = { ...workout, exercises: workout.exercises.map(exercise => ({ ...exercise, sets: [...exercise.sets, { kg: 70, reps: 5, done: false, type: '' as const, rpe: 9 }] })) };
    const payload = hevyWorkoutPayload(withPending, { [routine.exercises[0]!.id]: info }, () => 'TEMPLATE');
    expect(payload.workout.is_private).toBe(true);
    expect(payload.workout.exercises[0]?.sets).toHaveLength(1);
    expect(payload.workout.exercises[0]?.sets[0]).toMatchObject({ weight_kg: 60, reps: 10 });
  });

  it('creates a private Strava weight-training activity with the supplied local time', () => {
    const payload = stravaActivityPayload(workout, '2026-11-17T09:00:00', { [routine.exercises[0]!.id]: info });
    expect(payload).toMatchObject({ sport_type: 'WeightTraining', start_date_local: '2026-11-17T09:00:00', elapsed_time: 3600, visibility: 'only_me' });
    expect(payload.description).toContain('Supino reto com barra');
    expect(payload.description).toContain(workout.id);
  });
});

describe('Exercise template resolution', () => {
  it('reuses the imported Hevy template before comparing titles', () => {
    expect(matchingHevyTemplateId({ ...routine.exercises[0]!, id: 'hevy-ex:DIRECT' }, info, [])).toBe('DIRECT');
    expect(matchingHevyTemplateId(routine.exercises[0]!, info, [{ id: 'MATCH', title: 'Supino reto com barra' }])).toBe('MATCH');
  });

  it('maps an unmatched local exercise to a valid custom Hevy template', () => {
    expect(hevyCustomExercise(info)).toEqual({ title: 'Supino reto com barra', exercise_type: 'weight_reps', equipment_category: 'barbell', muscle_group: 'chest', other_muscles: [] });
    expect(hevyCustomExercise({ ...info, kind: 'tempo', equipment: 'Peso corporal', muscle: 'Abdômen' })).toMatchObject({ exercise_type: 'duration', equipment_category: 'none', muscle_group: 'abdominals' });
  });
});

it('keeps activity import deduplication unchanged', () => {
  expect(freshActivities([{ legacyId: 'strava:1' }], [{ id: 'strava:1', name: 'Corrida', at: '2026-11-17T12:00:00Z', minutes: 30, distanceKm: null, kcal: null, source: 'Strava' }])).toEqual([]);
});

describe('stravaActivities tolerante', () => {
  it('importa patinação inline e ignora linha inválida sem derrubar a lista', () => {
    const rows = [
      { id: 21175250822, name: 'Patinação inline matinal', sport_type: 'InlineSkate', start_date: '2026-11-30T09:53:35Z', moving_time: 1505, elapsed_time: 2334, distance: 2650 },
      { id: 1, name: null, start_date: 'x' },
    ];
    const out = stravaActivities(rows);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'strava:21175250822', minutes: 38.9, distanceKm: 2.65 });
    expect(stravaToImport([], out, [])).toHaveLength(1);
  });
});
