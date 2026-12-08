import { expect, it } from 'vitest';
import {
  buildSuggestionContext,
  hasEnoughHistory,
  keepKnownExercises,
  suggestionToRoutine,
  type Suggestion,
} from '@/components/frangometro/workout-suggestion-rules';
import type { Exercise, Routine, Workout } from '@/components/frangometro/complete-data';

const now = new Date('2026-11-17T12:00:00').getTime();
const DAY = 86400000;

const library = [
  { id: 'supino-reto-barra', nome: 'Supino reto com barra', grupo_muscular: 'Peito' },
  { id: 'agachamento-livre', nome: 'Agachamento livre', grupo_muscular: 'Pernas' },
  { id: 'remada-curvada', nome: 'Remada curvada', grupo_muscular: 'Costas' },
] as unknown as Exercise[];

const workout = (id: string, start: number, exId: string, kg: number, reps: number): Workout => ({
  id,
  name: 'Treino',
  start,
  origin: 'App',
  note: '',
  exercises: [{ id: exId, sets: [{ kg, reps, done: true, type: '', rpe: 8 }], rest: 120, min: 8, max: 12, note: '' }],
});

const history: Workout[] = [
  workout('a', now - DAY, 'supino-reto-barra', 60, 10),
  workout('b', now - 2 * DAY, 'agachamento-livre', 100, 8),
  workout('c', now - 3 * DAY, 'remada-curvada', 40, 12),
];

it('needs two finished workouts before suggesting', () => {
  expect(hasEnoughHistory(history)).toBe(true);
  expect(hasEnoughHistory([workout('a', now - DAY, 'supino-reto-barra', 60, 10)])).toBe(false);
  expect(hasEnoughHistory([])).toBe(false);
});

it('ignores the fictional Painel records when building the context', () => {
  const withDemo: Workout[] = [
    ...history,
    { ...workout('demo', now - 4 * DAY, 'supino-reto-barra', 999, 99), origin: 'Painel' },
  ];
  const context = buildSuggestionContext(withDemo, library, [], now);
  const supino = context.exercicios.find((e) => e.id === 'supino-reto-barra');
  expect(supino?.vezes).toBe(1);
  expect(supino?.ultimo).toEqual([{ kg: 60, reps: 10 }]);
});

it('reports the rest actually used and the days since the last session', () => {
  const context = buildSuggestionContext(history, library, [], now);
  const agachamento = context.exercicios.find((e) => e.id === 'agachamento-livre');
  expect(agachamento?.descanso).toBe(120);
  expect(agachamento?.diasDesde).toBe(2);
  expect(context.grupos48h).toEqual(['Peito', 'Pernas']);
});

it('turns a suggestion into a routine using only exercises that exist', () => {
  const suggestion: Suggestion = {
    nome: 'Empurrar e puxar',
    motivo: 'Você subiu de carga no supino.',
    cuidado: '',
    exercicios: [
      { id: 'supino-reto-barra', sets: [{ kg: 62.5, reps: 10, rest: 120 }, { kg: 62.5, reps: 8, rest: 120 }] },
      { id: 'exercicio-inventado', sets: [{ kg: 20, reps: 10, rest: 60 }] },
      { id: 'agachamento-livre', sets: [] },
    ],
  };
  const routine = suggestionToRoutine(suggestion, library);
  const first = routine?.exercises[0];
  expect(routine?.name).toBe('Empurrar e puxar');
  expect(routine?.exercises.map((e) => e.id)).toEqual(['supino-reto-barra']);
  expect(first?.sets[0]?.kg).toBe(62.5);
  expect(first?.rest).toBe(120);
});

it('drops exercises the model invented before showing the suggestion', () => {
  const context = buildSuggestionContext(history, library, [], now);
  const cleaned = keepKnownExercises(
    {
      nome: 'X',
      motivo: '',
      cuidado: '',
      exercicios: [
        { id: 'remada-curvada', sets: [{ kg: 40, reps: 10, rest: 90 }] },
        { id: 'nao-existe', sets: [{ kg: 1, reps: 1, rest: 90 }] },
      ],
    },
    context,
  );
  expect(cleaned.exercicios.map((e) => e.id)).toEqual(['remada-curvada']);
});

it('refuses to build a routine from an empty or unknown suggestion', () => {
  const routine: Routine | null = suggestionToRoutine(
    { nome: 'Vazio', motivo: '', cuidado: '', exercicios: [{ id: 'nao-existe', sets: [{ kg: 1, reps: 1, rest: 90 }] }] },
    library,
  );
  expect(routine).toBeNull();
});
