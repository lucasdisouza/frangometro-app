import { describe, expect, it } from 'vitest';
import { streaks, achievements } from '../components/frangometro/streak-rules';
import { mealFoods, shoppingList, amountText } from '../components/frangometro/shopping-rules';
import { nearestValue, compareRows, diffText } from '../components/frangometro/photo-compare-rules';
import type { GoalData } from '../components/frangometro/goal-rules';
import type { JournalRecord } from '../components/frangometro/journal-data';
import type { Workout } from '../components/frangometro/complete-data';

const TODAY = '2026-12-02'; // quarta
const at = (d: string) => new Date(`${d}T10:00:00`).toISOString();
const rec = (kind: JournalRecord['kind'], d: string, value: number, details?: string): JournalRecord => ({ id: `${kind}${d}${value}${details ?? ''}`, at: at(d), kind, name: 'x', value, unit: '', source: 'registro manual', ...(details ? { details } : {}) });
const wk = (d: string): Workout => ({ id: d, name: 'A', start: new Date(`${d}T10:00:00`).getTime(), end: new Date(`${d}T11:00:00`).getTime(), origin: 'App', note: '', exercises: [] } as unknown as Workout);
const meal = (d: string, protein: number, detail = 'x') => ({ name: 'Almoço', detail, calories: 500, time: '12:00', protein, at: at(d) });
const base = (o: Partial<GoalData> = {}): GoalData => ({ records: [], workouts: [], meals: [], profile: { calories: 2000, protein: 150, water: 3000 }, weightNow: null, exerciseNames: new Map(), ...o });

describe('sequências e conquistas', () => {
  it('proteína: hoje ainda aberto não quebra a sequência; recorde guarda a maior', () => {
    const d = base({ meals: [meal('2026-11-20', 160), meal('2026-11-21', 160), meal('2026-11-22', 160), meal('2026-11-30', 160), meal('2026-12-01', 150), meal('2026-12-02', 40)] });
    const p = streaks(d, TODAY).find(s => s.id === 'proteina')!;
    expect(p.current).toBe(2); expect(p.best).toBe(3);
  });
  it('treino: semanas seguidas com 3+ dias; a semana atual entra quando bate', () => {
    const days = ['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30', '2026-12-01'];
    const t = streaks(base({ workouts: days.map(wk) }), TODAY).find(s => s.id === 'treino')!;
    expect(t.current).toBe(2); // semana atual só tem 2
    expect(streaks(base({ workouts: [...days, '2026-12-02'].map(wk) }), TODAY).find(s => s.id === 'treino')!.current).toBe(3);
  });
  it('conquistas saem dos registros e mostram o quanto falta', () => {
    const a = achievements(base({ workouts: ['2026-11-30', '2026-12-01'].map(wk), records: [rec('activity', '2026-11-29', 30, JSON.stringify({ sport: 'Run', distance: 7 }))] }), TODAY, { goalsDone: 0 });
    expect(a.find(x => x.id === 'treino-1')?.done).toBe(true);
    expect(a.find(x => x.id === 'treino-10')).toMatchObject({ done: false, value: 2 });
    expect(a.find(x => x.id === 'km-100')?.value).toBe(7);
    expect(a.find(x => x.id === 'objetivo-1')?.done).toBe(false);
  });
});

describe('lista de compras', () => {
  it('lê alimento com gramas e texto livre', () => {
    expect(mealFoods('Arroz branco cozido · 150 g')).toEqual([{ name: 'Arroz branco cozido', grams: 150 }]);
    expect(mealFoods('Pão, ovos e café').map(x => x.name)).toEqual(['Pão', 'Ovos', 'Café']);
  });
  it('soma a semana, junta iguais e ignora o que é mais antigo', () => {
    const list = shoppingList([meal('2026-12-01', 0, 'Frango grelhado · 200 g'), meal('2026-11-28', 0, 'frango grelhado · 150 g'), meal('2026-11-28', 0, 'Banana · 100 g'), meal('2026-11-10', 0, 'Arroz · 100 g')], TODAY);
    expect(list.map(i => i.name)).toEqual(['Frango grelhado', 'Banana']);
    expect(list[0]).toMatchObject({ grams: 350, times: 2 });
    expect(amountText({ grams: 1250, times: 3 })).toBe('≈1,3 kg na semana');
    expect(amountText({ grams: 0, times: 1 })).toBe('1 vez na semana');
  });
});

describe('fotos lado a lado', () => {
  it('pega o peso mais perto de cada foto, até 10 dias', () => {
    const pts = [{ at: at('2026-10-01'), value: 85 }, { at: at('2026-11-28'), value: 81 }];
    expect(nearestValue(pts, at('2026-10-05'))).toBe(85);
    expect(nearestValue(pts, at('2026-11-01'))).toBeNull();
  });
  it('mostra diferença de peso e das medidas que têm registro nas duas datas', () => {
    const records = [rec('weight', '2026-10-01', 85), rec('weight', '2026-12-01', 81), rec('metric', '2026-10-02', 90, 'cintura'), rec('metric', '2026-11-30', 86, 'cintura'), rec('metric', '2026-12-01', 38, 'braco')];
    const rows = compareRows(records, [{ id: 'cintura', label: 'Cintura', unit: 'cm' }, { id: 'braco', label: 'Braço', unit: 'cm' }], at('2026-10-01'), at('2026-12-01'));
    expect(rows.map(r => [r.label, diffText(r)])).toEqual([['Peso', '−4 kg'], ['Cintura', '−4 cm']]);
  });
});
