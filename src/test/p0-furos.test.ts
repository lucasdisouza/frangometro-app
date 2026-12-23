import { describe, expect, it } from 'vitest';
import { normalizeStoredValue, normalizeSyncValue } from '@/components/frangometro/state-normalize';
import { mergeDoc } from '@/components/frangometro/sync-merge';
import { routineProblem } from '@/components/frangometro/routine-rules';
import { countsAsWorkout, doneWorkingSetCount } from '@/components/frangometro/workout-finish-rules';
import { padPress } from '@/components/frangometro/number-pad-rules';
import { restSeconds } from '@/components/frangometro/rest-rules';
import { offToFood } from '@/components/frangometro/packaged-food-rules';
import { mealSchema } from '@/components/frangometro/gemini-device';
import { dailyWeights, isFutureDay } from '@/components/frangometro/weight-rules';
import { latestWeight } from '@/components/frangometro/state';
import { bodySeries } from '@/components/frangometro/body-goal-rules';
import type { Routine } from '@/components/frangometro/complete-data';

const set = (type: '' | 'W', done = true) => ({ kg: 20, reps: 10, done, type, rpe: 0 });
const exercise = (sets = [set('')]) => ({ id: 'ex1', sets, rest: 60, min: 8, max: 12, note: '' });
const routine = (name: string, exercises = [exercise()]): Routine => ({ id: `r-${name}`, name, exercises });

describe('normalizador de formato gravado', () => {
  it('meals={} e records=[null] viram listas seguras, sem crash', () => {
    expect(normalizeStoredValue('meals', {}, [])).toEqual([]);
    expect(normalizeStoredValue('records', [null, 42, 'x'], [])).toEqual([]);
    expect(normalizeSyncValue('meals', {})).toEqual([]);
  });
  it('rotina sem exercises ganha lista vazia; perfil inválido ganha padrão', () => {
    const routines = normalizeStoredValue('routines', [{ id: 'a', name: 'Push' }], []) as Routine[];
    expect(routines[0]!.exercises).toEqual([]);
    const profile = normalizeStoredValue('profile', 'lixo', { name: 'Lucas' }) as { name: string };
    expect(profile.name).toBe('Lucas');
  });
  it('peso fora de 30–300 some na normalização de records', () => {
    const records = normalizeStoredValue('records', [
      { id: '1', kind: 'weight', name: 'Peso', value: 500, unit: 'kg', at: '2026-12-20T10:00:00.000Z' },
      { id: '2', kind: 'weight', name: 'Peso', value: 80, unit: 'kg', at: '2026-12-20T10:00:00.000Z' },
    ], []) as { id: string }[];
    expect(records.map(r => r.id)).toEqual(['2']);
  });
});

describe('tombstone: apagar offline não ressuscita', () => {
  it('merge filtra item apagado dos dois lados', () => {
    const local = [{ id: 'a' }];
    const remote = [{ id: 'a' }, { id: 'b' }];
    const merged = mergeDoc(local, remote, undefined, new Set(['b'])) as { id: string }[];
    expect(merged.map(x => x.id)).toEqual(['a']);
  });
});

describe('rotina válida', () => {
  it('rejeita vazia, sem exercício, só aquecimento, duplicada e reservada', () => {
    expect(routineProblem([], routine('  '))).toMatch(/nome/i);
    expect(routineProblem([], routine('Push', []))).toMatch(/exercício/i);
    expect(routineProblem([], routine('Push', [exercise([set('W')])]))).toMatch(/aquecimento/i);
    expect(routineProblem([routine('Push')], { ...routine(' push '), id: 'outra' })).toMatch(/já existe/i);
    for (const name of ['Folga', 'Descanso', 'rest', ' DESCANSO ']) {
      expect(routineProblem([], routine(name))).toMatch(/descanso/i);
    }
    expect(routineProblem([], routine('Push'))).toBeNull();
  });
});

describe('só aquecimento não é treino', () => {
  it('doneWorkingSetCount e countsAsWorkout', () => {
    expect(doneWorkingSetCount([exercise([set('W')])])).toBe(0);
    expect(countsAsWorkout({ exercises: [exercise([set('W')])] })).toBe(false);
    expect(countsAsWorkout({ exercises: [exercise([set('W'), set('')])] })).toBe(true);
    expect(countsAsWorkout({ exercises: [] })).toBe(true); // treino rápido manual
  });
});

describe('tetos de treino', () => {
  it('teclado ignora dígito que estoura e +/- faz clamp', () => {
    expect(padPress(1000, '1000', { t: 'digit', d: '0' }, 'kg', 2.5).value).toBe(1000);
    expect(padPress(999, null, { t: 'plus' }, 'reps', 5).value).toBe(1000);
    expect(padPress(30, '30', { t: 'digit', d: '0' }, 'kg', 2.5, 86400).value).toBe(300);
  });
  it('descanso 0–3600', () => {
    expect(restSeconds('3600')).toBe(3600);
    expect(restSeconds('3601')).toBeNull();
  });
});

describe('tetos OFF e IA', () => {
  const off = (nutriments: Record<string, number>) => ({
    status: 1,
    product: { product_name: 'Teste', nutriments },
  });
  it('OFF acima do possível é rejeitado, não clampado', () => {
    expect(offToFood(off({ 'energy-kcal_100g': 2000, proteins_100g: 10, carbohydrates_100g: 10, fat_100g: 10 }), '7891000100103')).toBeNull();
    expect(offToFood(off({ 'energy-kcal_100g': 500, proteins_100g: 60, carbohydrates_100g: 60, fat_100g: 10 }), '7891000100103')).toBeNull();
    expect(offToFood(off({ 'energy-kcal_100g': 500, proteins_100g: 10, carbohydrates_100g: 50, fat_100g: 20, fiber_100g: 5 }), '7891000100103')?.kcal).toBe(500);
  });
  it('IA de refeição: kcal/macro proporcionais aos gramas', () => {
    const absurd = { items: [{ name: 'Arroz', grams: 100, calories: 5000, protein: 5, carbs: 30, fat: 2, fiber: 1 }], confidence: 'alta', note: '' };
    expect(mealSchema.safeParse(absurd).success).toBe(false);
    const ok = { items: [{ name: 'Arroz', grams: 200, calories: 260, protein: 5, carbs: 56, fat: 1, fiber: 2 }], confidence: 'alta', note: '' };
    expect(mealSchema.safeParse(ok).success).toBe(true);
  });
});

describe('peso futuro e faixa', () => {
  const now = Date.parse('2026-12-23T12:00:00.000Z');
  it('latestWeight ignora futuro e fora da faixa', () => {
    expect(latestWeight([
      { kind: 'weight', at: '2026-12-22T10:00:00.000Z', value: 80 },
      { kind: 'weight', at: '2026-12-30T10:00:00.000Z', value: 70 },
      { kind: 'weight', at: '2026-12-23T10:00:00.000Z', value: 500 },
    ], now)).toBe(80);
  });
  it('dailyWeights e bodySeries ignoram futuro', () => {
    const daily = dailyWeights([
      { id: '1', at: '2026-12-22T10:00:00.000Z', value: 80 },
      { id: '2', at: '2026-12-30T10:00:00.000Z', value: 70 },
    ], now);
    expect(daily.map(r => r.id)).toEqual(['1']);
    const series = bodySeries([
      { id: '1', kind: 'weight', name: 'Peso', value: 80, unit: 'kg', at: '2026-12-22T10:00:00.000Z' },
      { id: '2', kind: 'weight', name: 'Peso', value: 70, unit: 'kg', at: '2026-12-30T10:00:00.000Z' },
    ] as never, 'weight', now);
    expect(series).toHaveLength(1);
  });
  it('isFutureDay', () => {
    expect(isFutureDay('2026-12-24', new Date('2026-12-23T12:00:00'))).toBe(true);
    expect(isFutureDay('2026-12-23', new Date('2026-12-23T12:00:00'))).toBe(false);
  });
});
